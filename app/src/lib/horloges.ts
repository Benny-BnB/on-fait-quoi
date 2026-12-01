// Horloges du voyage : l'heure qu'il est maintenant chez soi et à chaque endroit du voyage,
// avec l'écart par rapport à la maison. Tout se calcule d'après les étapes et les vols (rien n'est écrit en dur,
// sauf « d'où l'on part » : Bruxelles).

import type { Donnees } from '../data/types.ts';
import { nomNormalise } from './retouches.ts';
import { etapesTriees } from './sejour.ts';
import { decalageMs, formatHeureDansFuseau, fuseauValide } from './temps.ts';

export const FUSEAU_MAISON = 'Europe/Brussels';

export type Horloge = { cle: string; libelle: string; detail: string; fuseau: string };

// Une horloge par fuseau horaire : les villes qui ont la même heure sont réunies dans une seule.
export function horlogesDuVoyage(d: Donnees): Horloge[] {
  const horloges: Horloge[] = [{ cle: FUSEAU_MAISON, libelle: 'Bruxelles', detail: '', fuseau: FUSEAU_MAISON }];
  const groupes = new Map<string, { villes: string[]; pays: Set<string> }>();
  const ajouter = (fuseau: string, ville: string, pays = '') => {
    if (!fuseauValide(fuseau) || fuseau === FUSEAU_MAISON) return;
    const g = groupes.get(fuseau) ?? { villes: [], pays: new Set<string>() };
    // Une ville déjà citée (« Ville A » pour « Ville A (quartier) » ou « Ville A, près de l'aéroport ») n'est pas répétée
    const n = nomNormalise(ville);
    if (n !== '' && !g.villes.some((v) => nomNormalise(v).includes(n) || n.includes(nomNormalise(v)))) g.villes.push(ville);
    if (pays !== '') g.pays.add(pays);
    groupes.set(fuseau, g);
  };
  for (const e of etapesTriees(d.etapes)) ajouter(e.fuseau, e.nom, e.pays);
  // Les aéroports d'un fuseau où l'on ne dort pas (escale) comptent aussi
  for (const v of [...d.vols].sort((a, b) => `${a.depart.date}${a.depart.heure}`.localeCompare(`${b.depart.date}${b.depart.heure}`))) {
    ajouter(v.depart.fuseau, v.depart.ville);
    ajouter(v.arrivee.fuseau, v.arrivee.ville);
  }
  for (const [fuseau, g] of groupes) {
    const unSeulPays = g.pays.size === 1 ? [...g.pays][0] : undefined;
    const libelle = g.villes.length <= 1 ? (g.villes[0] ?? fuseau) : (unSeulPays ?? g.villes[0] ?? fuseau);
    const detail = g.villes.length > 1 ? g.villes.join(' · ') : '';
    horloges.push({ cle: fuseau, libelle, detail, fuseau });
  }
  return horloges;
}

export const heureChez = (maintenantMs: number, fuseau: string): string => formatHeureDansFuseau(maintenantMs, fuseau);

// Écart en heures avec la maison (+6 : il est 6 heures plus tard là-bas). NaN si le fuseau est invalide.
export function ecartHeures(maintenantMs: number, fuseau: string, reference = FUSEAU_MAISON): number {
  return (decalageMs(maintenantMs, fuseau) - decalageMs(maintenantMs, reference)) / 3_600_000;
}

// « +6 h », « −3 h », « +5 h 30 », « même heure »
export function libelleEcart(heures: number): string {
  if (!Number.isFinite(heures)) return '';
  if (heures === 0) return 'même heure';
  const signe = heures > 0 ? '+' : '−';
  const abs = Math.abs(heures);
  const h = Math.floor(abs);
  const min = Math.round((abs - h) * 60);
  return `${signe}${h} h${min > 0 ? ` ${String(min).padStart(2, '0')}` : ''}`;
}
