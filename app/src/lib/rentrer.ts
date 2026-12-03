// « Rentrer au logement » : le logement où l'on dort, et les liens pour s'y faire conduire.

import type { Donnees, Logement } from '../data/types.ts';

// Le logement du jour : celui où l'on dort ce soir-là ; sinon le prochain ; sinon le dernier. Un logement « à trouver » ne compte pas.
export function logementDuJour(d: Donnees, jour: string): Logement | null {
  const reels = d.logements.filter((l) => l.statut !== 'a-trouver' && l.nom.trim() !== '').sort((a, b) => a.arrivee.date.localeCompare(b.arrivee.date));
  return (
    reels.find((l) => l.arrivee.date <= jour && jour < l.depart.date) ??
    reels.find((l) => l.arrivee.date > jour) ??
    reels[reels.length - 1] ??
    null
  );
}

// Un numéro de téléphone saisi à la main : chiffres, +, espaces, points, tirets et parenthèses, avec au moins 6 chiffres
export function telephoneValide(s: string): boolean {
  const t = s.trim();
  return /^\+?[0-9 ().-]+$/.test(t) && t.replace(/\D/g, '').length >= 6 && t.replace(/\D/g, '').length <= 15;
}

// Le lien « appeler » : le numéro sans espaces ni ponctuation, ou null s'il n'est pas valable
export function lienAppel(s: string | undefined): string | null {
  if (!s || !telephoneValide(s)) return null;
  const t = s.trim();
  return `tel:${t.startsWith('+') ? '+' : ''}${t.replace(/\D/g, '')}`;
}

export type LiensItineraire = { plans: string; google: string };

// Liens vers les applis de cartes : par coordonnées quand on les a, sinon par le nom et l'adresse
export function liensItineraire(l: Pick<Logement, 'nom' | 'adresse' | 'gps'>): LiensItineraire {
  const recherche = encodeURIComponent([l.nom, l.adresse].filter((x) => x.trim() !== '').join(' '));
  if (l.gps) {
    const ll = `${l.gps.lat},${l.gps.lng}`;
    return { plans: `https://maps.apple.com/?daddr=${ll}&dirflg=d&q=${encodeURIComponent(l.nom)}`, google: `https://www.google.com/maps/dir/?api=1&destination=${ll}` };
  }
  return { plans: `https://maps.apple.com/?q=${recherche}`, google: `https://www.google.com/maps/search/?api=1&query=${recherche}` };
}
