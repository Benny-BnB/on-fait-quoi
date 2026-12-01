// Estimer la durée d'un trajet quand aucune durée n'est connue, pour savoir quand partir.
// C'est une ESTIMATION (toujours marquée « estimé », toujours une fourchette) : distance à vol d'oiseau, détour moyen,
// vitesse moyenne du mode, marge pour la circulation. Elle ne voit ni les embouteillages ni les horaires réels :
// pour la vraie durée, ouvrir Plans ou l'appli de VTC.

import type { Donnees, ModeTrajet, Trajet } from '../data/types.ts';
import { AEROPORTS_GPS } from '../data/aeroports.ts';
import type { Point } from './lieux.ts';
import { distanceKm } from './lieux.ts';
import { formatDureeMin } from './temps.ts';

export type Estimation = { minMin: number; maxMin: number; km: number };

const DETOUR = 1.35; // la route est plus longue que la ligne droite

// Vitesse moyenne (km/h) selon la distance par la route : la ville est lente, la route rapide
function vitesseRoute(kmRoute: number): number {
  if (kmRoute <= 5) return 18;
  if (kmRoute <= 20) return 25;
  if (kmRoute <= 60) return 40;
  return 60;
}

const arrondi5 = (n: number, haut: boolean): number => (haut ? Math.ceil(n / 5) * 5 : Math.max(5, Math.floor(n / 5) * 5));

export function estimerDuree(de: Point, a: Point, mode: ModeTrajet | ''): Estimation | null {
  const km = distanceKm(de, a);
  if (!Number.isFinite(km)) return null;
  const kmRoute = km * DETOUR;
  let base: number; // minutes
  let attente = 0; // attente ou accès avant le départ
  switch (mode) {
    case 'a-pied':
      return { km, minMin: arrondi5((km * 1.2 * 60) / 4.5 * 0.9, false), maxMin: arrondi5((km * 1.2 * 60) / 4.5 * 1.2, true) };
    case 'bateau':
      base = (kmRoute * 60) / 18;
      attente = 15;
      break;
    case 'bus':
      base = (kmRoute * 60) / (vitesseRoute(kmRoute) * 0.75);
      attente = 15;
      break;
    case 'metro':
      base = (kmRoute * 60) / 30;
      attente = 15;
      break;
    case 'train':
      base = (kmRoute * 60) / 90;
      attente = 20;
      break;
    case 'scooter':
      base = (kmRoute * 60) / Math.min(vitesseRoute(kmRoute) * 1.1, 45);
      break;
    case 'taxi':
    case 'vtc':
      base = (kmRoute * 60) / vitesseRoute(kmRoute);
      attente = 5;
      break;
    default: // voiture, ou mode pas encore choisi : on suppose la voiture
      base = (kmRoute * 60) / vitesseRoute(kmRoute);
  }
  return { km, minMin: arrondi5(base * 0.85 + attente, false), maxMin: arrondi5(base * 1.5 + attente, true) };
}

export const libelleEstimation = (e: Estimation): string => `≈ ${formatDureeMin(e.minMin)} à ${formatDureeMin(e.maxMin)} (estimé)`;

// Les deux bouts d'un trajet : l'aéroport du vol lié, le logement (par son identifiant, ou celui qui arrive ou part ce jour-là dans le même fuseau)
export function pointsDuTrajet(t: Trajet, d: Donnees): { de: Point | null; a: Point | null } {
  let de: Point | null = null;
  let a: Point | null = null;
  const vol = t.volId !== '' ? d.vols.find((v) => v.id === t.volId) : undefined;
  if (vol) {
    const aero = AEROPORTS_GPS[(t.lienVol === 'vers' ? vol.depart.code : vol.arrivee.code).toUpperCase()] ?? null;
    if (t.lienVol === 'vers') a = aero;
    else de = aero;
  }
  const fuseauDe = (l: { etapeId: string }) => d.etapes.find((e) => e.id === l.etapeId)?.fuseau ?? '';
  const arrivant = d.logements.find((l) => l.gps !== null && l.arrivee.date === t.date && fuseauDe(l) === t.fuseau);
  const partant = d.logements.find((l) => l.gps !== null && l.depart.date === t.date && fuseauDe(l) === t.fuseau);
  const lie = t.logementId !== '' ? d.logements.find((l) => l.id === t.logementId) : undefined;
  if (lie?.gps) {
    if (lie.arrivee.date === t.date && lie.depart.date !== t.date) a = a ?? lie.gps;
    else if (lie.depart.date === t.date && lie.arrivee.date !== t.date) de = de ?? lie.gps;
    else if (vol) {
      if (t.lienVol === 'vers') de = de ?? lie.gps;
      else a = a ?? lie.gps;
    }
  }
  // Un trajet d'un logement à un autre (sans vol) : le logement qu'on quitte et celui où l'on arrive ce jour-là
  if (!vol) {
    if (de === null && partant?.gps) de = partant.gps;
    if (a === null && arrivant?.gps) a = arrivant.gps;
  }
  return { de, a };
}

// L'estimation d'un trajet sans durée connue ; null si la durée est connue ou si un bout manque
export function estimationDuTrajet(t: Trajet, d: Donnees): Estimation | null {
  if (t.dureeMin !== null) return null;
  const { de, a } = pointsDuTrajet(t, d);
  return de && a ? estimerDuree(de, a, t.mode) : null;
}
