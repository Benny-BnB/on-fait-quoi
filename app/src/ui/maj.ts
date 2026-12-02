// Enregistrement du "module hors ligne" (service worker) et annonce des mises à jour.
import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { automatiqueAutorise, lireWifiSeulement, reseauActuel } from '../lib/reseau.ts';

let installer: (() => void) | null = null;
const abonnes = new Set<() => void>();

export function useMiseAJour(): (() => void) | null {
  const [, rafraichir] = useState(0);
  useEffect(() => {
    const notifier = () => rafraichir((n) => n + 1);
    abonnes.add(notifier);
    return () => {
      abonnes.delete(notifier);
    };
  }, []);
  return installer;
}

// Événement envoyé quand l'app vient d'être enregistrée pour le mode avion
export const EVENEMENT_HORS_LIGNE_PRET = 'on-fait-quoi:hors-ligne-pret';

export function demarrerModuleHorsLigne(): void {
  let enregistrement: ServiceWorkerRegistration | undefined;

  const majSW: (rechargerPage?: boolean) => Promise<void> = registerSW({
    onOfflineReady() {
      window.dispatchEvent(new Event(EVENEMENT_HORS_LIGNE_PRET));
    },
    // Une nouvelle version est prête : on propose, on ne recharge jamais toute seule
    onNeedRefresh() {
      installer = () => {
        void majSW(true);
      };
      abonnes.forEach((notifier) => notifier());
    },
    onRegisteredSW(_url, reg) {
      enregistrement = reg;
    },
  });

  // Quand on revient sur l'app, on cherche s'il existe une version plus récente : seulement si le Wi-Fi est certain
  // (ou si la restriction au Wi-Fi est levée). Sur iPhone le réseau n'est pas connu : la recherche se fait alors à la demande.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && automatiqueAutorise(reseauActuel(), lireWifiSeulement())) {
      enregistrement?.update().catch(() => undefined);
    }
  });

  rechercher = async () => {
    if (!enregistrement) return 'indisponible';
    try {
      await enregistrement.update();
    } catch {
      return 'indisponible';
    }
    // La nouvelle version se télécharge puis attend : on lui laisse quelques secondes
    for (let i = 0; i < 16; i++) {
      if (installer || enregistrement.waiting) return 'prete';
      await new Promise((r) => setTimeout(r, 500));
    }
    return 'a-jour';
  };
}

export type ResultatRecherche = 'prete' | 'a-jour' | 'indisponible';
let rechercher: (() => Promise<ResultatRecherche>) | null = null;

// Cherche une nouvelle version maintenant (action de la personne, après qu'elle a vérifié qu'elle est en Wi-Fi)
export function chercherMiseAJour(): Promise<ResultatRecherche> {
  return rechercher ? rechercher() : Promise.resolve('indisponible');
}
