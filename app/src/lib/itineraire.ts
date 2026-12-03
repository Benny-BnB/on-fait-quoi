// L'itinéraire d'une journée en une touche : les lieux du programme, dans l'ordre, ouverts dans Plans ou Google Maps.
// Départ depuis le logement quand on en connaît la position ; sinon l'appli de cartes part de la position du téléphone.

import type { Coordonnees, Lieu } from '../data/types.ts';
import type { ElementJour } from './creneaux.ts';

export type Arret = { nom: string; point: Coordonnees };
export type ItineraireJour = { depart: Arret | null; arrets: Arret[]; coupes: number };

// Google Maps accepte au plus 9 étapes intermédiaires en plus de la destination
export const ARRETS_MAX = 10;

// Les lieux du jour qui ont une position, dans l'ordre de la journée ; ce qui est déjà fait ou annulé est laissé de côté
export function arretsDuJour(elements: ElementJour[], lieux: Lieu[], logement: { nom: string; gps: Coordonnees | null } | null): ItineraireJour {
  const parId = new Map(lieux.map((l) => [l.id, l]));
  const tous: Arret[] = [];
  for (const e of elements) {
    if (!('libre' in e)) continue;
    const c = e.libre;
    if (c.lieuId === '' || c.statut === 'fait' || c.statut === 'annule') continue;
    const l = parId.get(c.lieuId);
    if (!l?.gps) continue;
    const dernier = tous[tous.length - 1];
    if (dernier && dernier.point.lat === l.gps.lat && dernier.point.lng === l.gps.lng) continue; // le même endroit deux fois de suite
    tous.push({ nom: l.nom, point: { lat: l.gps.lat, lng: l.gps.lng } });
  }
  const arrets = tous.slice(0, ARRETS_MAX);
  return { depart: logement?.gps ? { nom: logement.nom, point: logement.gps } : null, arrets, coupes: tous.length - arrets.length };
}

const ll = (p: Coordonnees): string => `${p.lat},${p.lng}`;

export type LiensJour = { plans: string; google: string };

// Les liens, ou null s'il n'y a aucun lieu à rejoindre
export function liensItineraireJour(it: ItineraireJour): LiensJour | null {
  const derniere = it.arrets[it.arrets.length - 1];
  if (!derniere) return null;
  const intermediaires = it.arrets.slice(0, -1);
  const google = new URLSearchParams({ api: '1', destination: ll(derniere.point) });
  if (it.depart) google.set('origin', ll(it.depart.point));
  if (intermediaires.length > 0) google.set('waypoints', intermediaires.map((a) => ll(a.point)).join('|'));
  // Plans : une adresse de départ, puis une adresse « daddr » par arrêt, dans l'ordre
  const plans = [it.depart ? `saddr=${ll(it.depart.point)}` : '', ...it.arrets.map((a) => `daddr=${ll(a.point)}`)].filter((x) => x !== '').join('&');
  return { plans: `https://maps.apple.com/?${plans}`, google: `https://www.google.com/maps/dir/?${google.toString()}` };
}
