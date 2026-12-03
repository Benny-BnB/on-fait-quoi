// « Avant le départ » : tant que le premier décollage du voyage n'est pas passé, l'accueil aide à finir les préparatifs
// (valise, tâches, sauvegarde) plutôt qu'à chercher une idée de sortie.

import type { Donnees } from '../data/types.ts';
import { instantDepart } from './vols.ts';

// L'instant du premier décollage du voyage : le vol qui me concerne, non annulé, le plus tôt. null s'il n'y en a pas.
export function premierDecollageMs(d: Donnees): number | null {
  let meilleur: number | null = null;
  for (const v of d.vols) {
    if (!v.pourMoi || v.statut === 'annule') continue;
    const t = instantDepart(v);
    if (Number.isNaN(t)) continue;
    if (meilleur === null || t < meilleur) meilleur = t;
  }
  return meilleur;
}

// Vrai tant que le premier décollage est à venir
export function avantLeDepart(d: Donnees, maintenant: number): boolean {
  const t = premierDecollageMs(d);
  return t !== null && maintenant < t;
}

// L'anneau du décompte se remplit pendant les 30 derniers jours avant le décollage : 0 = plus de 30 jours, 1 = décollé
export const JOURS_ANNEAU = 30;
export function avancementAnneau(resteMs: number): number {
  const fenetre = JOURS_ANNEAU * 86_400_000;
  return Math.max(0, Math.min(1, 1 - resteMs / fenetre));
}

// « 1 jour 17 h », « 5 h 20 », « 12 min » : le temps qui reste avant le décollage, pour la carte de l'accueil
export function libelleReste(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const jours = Math.floor(minutes / 1440);
  const heures = Math.floor((minutes % 1440) / 60);
  const reste = minutes % 60;
  if (jours > 0) return `${jours} jour${jours > 1 ? 's' : ''}${heures > 0 ? ` ${heures} h` : ''}`;
  if (heures > 0) return reste > 0 ? `${heures} h ${String(reste).padStart(2, '0')}` : `${heures} h`;
  return `${reste} min`;
}
