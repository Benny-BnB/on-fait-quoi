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

export type AppliVtc = { id: 'uber' | 'grab'; libelle: string; href: string; avecDestination: boolean; aide: string };

// L'appli de VTC du pays : Grab en Thaïlande (Uber n'y opère plus depuis 2018), Uber aux Émirats. Selon la monnaie du jour ; rien si le pays n'est pas connu.
// Uber s'ouvre avec le logement comme destination (le départ est la position du téléphone) ; Grab s'ouvre sans destination : son lien
// pour préremplir l'arrivée n'est pas documenté, alors on ne le devine pas.
export function appliVtcDuPays(devise: string, l: Pick<Logement, 'nom' | 'adresse' | 'gps'>): AppliVtc[] {
  if (devise === 'THB') {
    return [{ id: 'grab', libelle: 'Ouvrir Grab', href: 'grab://open', avecDestination: false, aide: "Grab s'ouvre sans destination : copie l'adresse avec le bouton ci-dessous, puis colle-la dans Grab." }];
  }
  if (devise === 'AED') {
    return [{ id: 'uber', libelle: 'Commander avec Uber', href: lienUber(l), avecDestination: true, aide: "Uber s'ouvre avec le logement comme destination : vérifie l'adresse avant de valider." }];
  }
  return [];
}

// Lien officiel d'Uber (https://developer.uber.com/docs/riders/ride-requests/tutorials/deep-links/introduction) : départ = position du téléphone,
// arrivée = le logement (coordonnées si on les a, sinon l'adresse). Rien n'est envoyé par l'app : c'est un simple lien.
export function lienUber(l: Pick<Logement, 'nom' | 'adresse' | 'gps'>): string {
  const q = new URLSearchParams({ action: 'setPickup', pickup: 'my_location' });
  if (l.gps) {
    q.set('dropoff[latitude]', String(l.gps.lat));
    q.set('dropoff[longitude]', String(l.gps.lng));
  } else if (l.adresse.trim() !== '') {
    q.set('dropoff[formatted_address]', l.adresse.trim());
  }
  if (l.nom.trim() !== '') q.set('dropoff[nickname]', l.nom.trim());
  return `https://m.uber.com/ul/?${q.toString()}`;
}
