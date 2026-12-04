// Le fichier veille.json du site (voir lib/veille.ts), gardé dans ce téléphone pour s'afficher aussi sans connexion,
// et les mises à jour déjà relues sur ce téléphone (pour ne pas ré-alerter pour rien).

import { useEffect, useState } from 'preact/hooks';
import { legerAutorise, reseauActuel } from '../lib/reseau.ts';
import { lireFichierVeille, nouveautes } from '../lib/veille.ts';
import type { FichierVeille, Nouveaute } from '../lib/veille.ts';

const CLE = 'on-fait-quoi:veille';

type Etat = { fichier: FichierVeille | null; vues: Record<string, string> };

function lireStockage(): Etat {
  try {
    const brut = JSON.parse(window.localStorage.getItem(CLE) ?? 'null') as unknown;
    if (typeof brut !== 'object' || brut === null) return { fichier: null, vues: {} };
    const o = brut as Record<string, unknown>;
    const vues: Record<string, string> = {};
    if (typeof o.vues === 'object' && o.vues !== null) {
      for (const [k, v] of Object.entries(o.vues as Record<string, unknown>)) if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) vues[k] = v;
    }
    return { fichier: lireFichierVeille(o.fichier), vues };
  } catch {
    return { fichier: null, vues: {} };
  }
}

let etat: Etat = lireStockage();
const ecouteurs = new Set<() => void>();
let dernierEssaiMs = 0;

function enregistrer(): void {
  try {
    window.localStorage.setItem(CLE, JSON.stringify(etat));
  } catch {
    // sans importance : l'avis reviendra simplement
  }
  ecouteurs.forEach((f) => f());
}

export function useVeille(): { avis: Nouveaute[]; fichier: FichierVeille | null; relu: () => void } {
  const [, maj] = useState(0);
  useEffect(() => {
    const f = () => maj((n) => n + 1);
    ecouteurs.add(f);
    return () => {
      ecouteurs.delete(f);
    };
  }, []);
  const avis = nouveautes(etat.fichier, etat.vues);
  const relu = () => {
    const vues = { ...etat.vues };
    for (const a of avis) vues[a.page.id] = a.misAJourLe;
    etat = { ...etat, vues };
    enregistrer();
  };
  return { avis, fichier: etat.fichier, relu };
}

// À l'ouverture : on relit veille.json (un tout petit fichier du site lui-même), au plus une fois par heure. Hors connexion, le dernier fichier reste.
export async function actualiserVeilleSiBesoin(): Promise<void> {
  if (Date.now() - dernierEssaiMs < 3_600_000 || !legerAutorise(reseauActuel())) return;
  dernierEssaiMs = Date.now();
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 10000);
  try {
    const reponse = await fetch(new URL('veille.json', document.baseURI).href, { signal: controle.signal, cache: 'no-store' });
    if (!reponse.ok) return;
    const fichier = lireFichierVeille((await reponse.json()) as unknown);
    if (!fichier) return;
    etat = { ...etat, fichier };
    enregistrer();
  } catch {
    // pas de connexion, ou pas de fichier (version de développement) : on garde le dernier connu
  } finally {
    clearTimeout(minuteur);
  }
}
