// Enregistrement du "module hors ligne" (service worker) et annonce des mises à jour.
import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import { peutInstallerSeul } from '../lib/majAuto.ts';
import { automatiqueAutorise, lireWifiSeulement, reseauActuel } from '../lib/reseau.ts';
import { lireRoute } from './routeur.ts';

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

// Installe la nouvelle version toute seule, mais seulement quand ça ne dérange pas (voir lib/majAuto.ts)
let installationLancee = false;
function essayerInstallerSeul(): void {
  if (!installer || installationLancee) return;
  const actif = document.activeElement;
  const enSaisie = actif instanceof HTMLElement && (actif.matches('input, textarea, select') || actif.isContentEditable);
  const situation = { ecran: lireRoute(window.location.hash).nom, enSaisie, visible: document.visibilityState === 'visible' };
  if (!peutInstallerSeul(situation)) return;
  installationLancee = true;
  installer();
}

export function demarrerModuleHorsLigne(): void {
  let enregistrement: ServiceWorkerRegistration | undefined;

  const majSW: (rechargerPage?: boolean) => Promise<void> = registerSW({
    onOfflineReady() {
      window.dispatchEvent(new Event(EVENEMENT_HORS_LIGNE_PRET));
    },
    // Une nouvelle version est prête : elle s'installe toute seule sur l'accueil (sans saisie en cours) ; ailleurs on propose la bannière
    onNeedRefresh() {
      installer = () => {
        void majSW(true);
      };
      abonnes.forEach((notifier) => notifier());
      essayerInstallerSeul();
    },
    onRegisteredSW(_url, reg) {
      enregistrement = reg;
    },
  });

  // Quand on revient sur l'app, on cherche s'il existe une version plus récente : partout où il y a du réseau, sauf si la personne
  // a choisi de se limiter au Wi-Fi (sur iPhone le réseau n'est pas connu : la recherche se fait alors à la demande).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && automatiqueAutorise(reseauActuel(), lireWifiSeulement())) {
      enregistrement?.update().catch(() => undefined);
    }
    essayerInstallerSeul();
  });
  // Revenir sur l'accueil est le bon moment pour installer une version qui attendait
  window.addEventListener('hashchange', essayerInstallerSeul);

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
