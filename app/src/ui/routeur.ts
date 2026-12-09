import { useEffect, useState } from 'preact/hooks';

// Navigation simple par l'adresse (#/vols, #/vols/abc...). Marche sans serveur.
export type Route =
  | { nom: 'accueil' }
  | { nom: 'accueil-dossier'; id: string }
  | { nom: 'accueil-modifier' }
  | { nom: 'accueil-dossier-modifier'; id: string }
  | { nom: 'vols' }
  | { nom: 'vol'; id: string }
  | { nom: 'compteurs' }
  | { nom: 'compteur'; id: string; cle?: string }
  | { nom: 'jour'; jour: string }
  | { nom: 'creneau'; id: string; mode?: 'jour' | 'planb' | 'copie'; ref?: string; periode?: string }
  | { nom: 'personnes' }
  | { nom: 'taches' }
  | { nom: 'emporter' }
  | { nom: 'tache'; id: string; liste?: string }
  | { nom: 'planning'; jour?: string }
  | { nom: 'trajets' }
  | { nom: 'trajet'; id: string; volId?: string }
  | { nom: 'sejour' }
  | { nom: 'etape'; id: string }
  | { nom: 'logement'; id: string; etapeId?: string }
  | { nom: 'quoi-faire'; jour?: string; periode?: string; planbDe?: string }
  | { nom: 'lieu'; id: string }
  | { nom: 'lieu-form'; id: string }
  | { nom: 'a-completer' }
  | { nom: 'pratique'; etapeId?: string }
  | { nom: 'pratique-fiche'; id: string }
  | { nom: 'pratique-form'; id: string }
  | { nom: 'groupes' }
  | { nom: 'taux' }
  | { nom: 'budget' }
  | { nom: 'rythme' }
  | { nom: 'partage' }
  | { nom: 'recu'; code: string }
  | { nom: 'controle' }
  | { nom: 'outils' }
  | { nom: 'depenses' }
  | { nom: 'rentrer' }
  | { nom: 'besoin' }
  | { nom: 'position' }
  | { nom: 'tenue'; jour?: string }
  | { nom: 'sac'; jour?: string }
  | { nom: 'boite' }
  | { nom: 'chat' }
  | { nom: 'reglages' }
  | { nom: 'reglage'; id: string };

function decoder(morceau: string): string {
  try {
    return decodeURIComponent(morceau);
  } catch {
    return morceau;
  }
}

export function lireRoute(hash: string): Route {
  const morceaux = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decoder);
  const [a, b, c, d, e] = morceaux;
  if (a === 'accueil') {
    if (b === 'dossier' && c) return { nom: 'accueil-dossier', id: c };
    if (b === 'modifier') return c === 'dossier' && d ? { nom: 'accueil-dossier-modifier', id: d } : { nom: 'accueil-modifier' };
    return { nom: 'accueil' };
  }
  if (a === 'sejour') {
    if (b === 'etape' && c) return { nom: 'etape', id: c };
    if (b === 'logement' && c) return { nom: 'logement', id: c, etapeId: d };
    return { nom: 'sejour' };
  }
  if (a === 'taches') return b === 'emporter' ? { nom: 'emporter' } : { nom: 'taches' };
  if (a === 'tache' && b) return { nom: 'tache', id: b, liste: c };
  if (a === 'planning') return { nom: 'planning', jour: b };
  if (a === 'trajets') return b ? { nom: 'trajet', id: b, volId: c } : { nom: 'trajets' };
  if (a === 'vols') return b ? { nom: 'vol', id: b } : { nom: 'vols' };
  if (a === 'compteurs') return b ? { nom: 'compteur', id: b, cle: c } : { nom: 'compteurs' };
  if (a === 'jour' && b) return { nom: 'jour', jour: b };
  if (a === 'personnes') return { nom: 'personnes' };
  if (a === 'creneau' && b) {
    if (b !== 'nouveau') return { nom: 'creneau', id: b };
    if (c === 'planb' || c === 'copie') return { nom: 'creneau', id: b, mode: c, ref: d };
    return { nom: 'creneau', id: b, mode: 'jour', ref: c, periode: d };
  }
  if (a === 'quoi-faire') return { nom: 'quoi-faire', jour: b, periode: c && c !== '-' ? c : undefined, planbDe: d === 'planb' ? e : undefined };
  if (a === 'lieu' && b) return { nom: 'lieu', id: b };
  if (a === 'lieux') {
    if (b === 'nouveau') return { nom: 'lieu-form', id: 'nouveau' };
    if (b === 'modifier' && c) return { nom: 'lieu-form', id: c };
  }
  if (a === 'a-completer') return { nom: 'a-completer' };
  if (a === 'pratique') {
    if (b === 'fiche' && c) return { nom: 'pratique-fiche', id: c };
    if (b === 'nouveau') return { nom: 'pratique-form', id: 'nouveau' };
    if (b === 'modifier' && c) return { nom: 'pratique-form', id: c };
    return { nom: 'pratique', etapeId: b };
  }
  if (a === 'groupes') return { nom: 'groupes' };
  if (a === 'taux') return { nom: 'taux' };
  if (a === 'budget') return { nom: 'budget' };
  if (a === 'rythme') return { nom: 'rythme' };
  if (a === 'partage') return { nom: 'partage' };
  if (a === 'recu') return b ? { nom: 'recu', code: b } : { nom: 'partage' };
  if (a === 'controle') return { nom: 'controle' };
  if (a === 'outils') return { nom: 'outils' };
  if (a === 'depenses') return { nom: 'depenses' };
  if (a === 'rentrer') return { nom: 'rentrer' };
  if (a === 'besoin') return { nom: 'besoin' };
  if (a === 'ou-suis-je') return { nom: 'position' };
  if (a === 'tenue') return { nom: 'tenue', jour: b };
  if (a === 'que-prendre') return { nom: 'sac', jour: b };
  if (a === 'boite') return { nom: 'boite' };
  if (a === 'chat') return { nom: 'chat' };
  if (a === 'reglages') return b ? { nom: 'reglage', id: b } : { nom: 'reglages' };
  return { nom: 'accueil' };
}

export function useRoute(): Route {
  const [route, definirRoute] = useState<Route>(() => lireRoute(window.location.hash));
  useEffect(() => {
    const surChangement = () => {
      definirRoute(lireRoute(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', surChangement);
    return () => window.removeEventListener('hashchange', surChangement);
  }, []);
  return route;
}

export function aller(chemin: string): void {
  window.location.hash = chemin;
}

export const lienDossierAccueil = (id: string): string => `#/accueil/dossier/${encodeURIComponent(id)}`;
export const lienModifierAccueil = (): string => '#/accueil/modifier';
export const lienModifierDossier = (id: string): string => `#/accueil/modifier/dossier/${encodeURIComponent(id)}`;
export const lienVol = (id: string): string => `#/vols/${encodeURIComponent(id)}`;
export const lienCompteur = (id: string): string => `#/compteurs/${encodeURIComponent(id)}`;
export const lienTache = (id: string): string => `#/tache/${encodeURIComponent(id)}`;
export const lienNouvelleTache = (liste: 'reste-a-faire' | 'a-emporter'): string => `#/tache/nouveau/${liste}`;
export const lienListe = (liste: 'reste-a-faire' | 'a-emporter'): string => (liste === 'a-emporter' ? '#/taches/emporter' : '#/taches');
export const lienTrajet =(id: string): string => `#/trajets/${encodeURIComponent(id)}`;
// Nouveau trajet, éventuellement déjà rattaché à un vol (pour aller à l'aéroport)
export const lienNouveauTrajet = (volId?: string): string => `#/trajets/nouveau${volId ? `/${encodeURIComponent(volId)}` : ''}`;
// Ouvre l'élément (vol, trajet ou logement) à l'origine d'un créneau ou d'une alerte
export const lienSource = (genre: 'vol' | 'trajet' | 'logement' | 'creneau', id: string): string =>
  genre === 'vol' ? lienVol(id) : genre === 'trajet' ? lienTrajet(id) : genre === 'creneau' ? lienCreneau(id) : lienLogement(id);
export const lienJour = (jour: string): string => `#/jour/${jour}`;
// Le Programme ouvert sur un jour précis (le bouton « retour » d'un jour y ramène)
export const lienProgramme = (jour?: string): string => `#/planning${jour ? `/${jour}` : ''}`;
export const lienCreneau = (id: string): string => `#/creneau/${encodeURIComponent(id)}`;
export const lienNouveauCreneau = (jour: string, periode?: string): string => `#/creneau/nouveau/${jour}${periode ? `/${periode}` : ''}`;
export const lienPlanB = (id: string): string => `#/creneau/nouveau/planb/${encodeURIComponent(id)}`;
export const lienCopie = (id: string): string => `#/creneau/nouveau/copie/${encodeURIComponent(id)}`;
export const lienEtape =(id: string): string => `#/sejour/etape/${encodeURIComponent(id)}`;
export const lienLogement = (id: string): string => `#/sejour/logement/${encodeURIComponent(id)}`;
export const lienNouveauLogement = (etapeId: string): string => `#/sejour/logement/nouveau/${encodeURIComponent(etapeId)}`;

// Quoi faire, quand ? (avec éventuellement le jour et le moment déjà choisis)
export const lienQuoiFaire = (jour?: string, periode?: string): string => `#/quoi-faire${jour ? `/${jour}${periode ? `/${periode}` : ''}` : ''}`;
// « Autre idée » pour un créneau : le choix devient son plan B
export const lienAutreIdee = (jour: string, periode: string, creneauId: string): string => `#/quoi-faire/${jour}/${periode || '-'}/planb/${encodeURIComponent(creneauId)}`;
export const lienLieu = (id: string): string => `#/lieu/${encodeURIComponent(id)}`;
export const lienNouveauLieu = (): string => '#/lieux/nouveau';
export const lienModifierLieu = (id: string): string => `#/lieux/modifier/${encodeURIComponent(id)}`;
export const lienACompleter = (): string => '#/a-completer';

// Rubrique Pratique : toutes les étapes, ou celle dont on donne l'identifiant
export const lienPratique = (etapeId?: string): string => `#/pratique${etapeId ? `/${encodeURIComponent(etapeId)}` : ''}`;
export const lienFichePratique = (id: string): string => `#/pratique/fiche/${encodeURIComponent(id)}`;
export const lienNouvelleFichePratique = (): string => '#/pratique/nouveau';
export const lienModifierFichePratique = (id: string): string => `#/pratique/modifier/${encodeURIComponent(id)}`;

// Partage et agenda (.ics), planning reçu par un lien, contrôle avant le départ
export const lienPartage = (): string => '#/partage';
export const lienControle = (): string => '#/controle';

export const lienReglage = (id: string): string => `#/reglages/${id}`;
