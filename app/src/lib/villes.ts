import type { Etape } from '../data/types.ts';
import { normaliserTexte } from './texte.ts';

// L'allure de l'app suit la ville où l'on est : une couleur, un code de « billet » et un paysage par ville.
// Tout vient du NOM de l'étape (comme pour les lieux de la base) : une étape nommée « Bangkok (centre) » est reconnue comme Bangkok.
// Une ville inconnue garde l'allure de départ (teal) et un code tiré de son nom.

export const CLES_VILLE = ['voyage', 'bangkok', 'pattaya', 'krabi', 'railay', 'dubai'] as const;
export type CleVille = (typeof CLES_VILLE)[number];

export type Ville = {
  cle: CleVille; // le paysage à dessiner
  nom: string;
  code: string; // 3 lettres, comme sur un billet
  couleur: string; // la couleur de la ville : boutons, onglet actif (texte blanc dessus, contraste vérifié par les tests)
  texteClair: string; // la même couleur pour du TEXTE sur fond clair
  texteSombre: string; // … et sur fond sombre
};

type Reference = Ville & { mots: string[] };

// L'ordre compte : « Railay » avant « Krabi » (Railay est une plage de la province de Krabi)
const REFERENCES: Reference[] = [
  { cle: 'railay', nom: 'Railay', code: 'RLY', couleur: '#b45a06', texteClair: '#8f4604', texteSombre: '#ffb45a', mots: ['railay'] },
  { cle: 'krabi', nom: 'Krabi', code: 'KBV', couleur: '#117a5a', texteClair: '#0c6248', texteSombre: '#5fd9ae', mots: ['krabi'] },
  { cle: 'pattaya', nom: 'Pattaya', code: 'PYX', couleur: '#1b6cb5', texteClair: '#14589a', texteSombre: '#7cbcff', mots: ['pattaya'] },
  { cle: 'bangkok', nom: 'Bangkok', code: 'BKK', couleur: '#c2336a', texteClair: '#a8285a', texteSombre: '#ff8db5', mots: ['bangkok'] },
  { cle: 'dubai', nom: 'Dubaï', code: 'DXB', couleur: '#6a45c2', texteClair: '#5a36ad', texteSombre: '#b9a2ff', mots: ['dubai'] },
];

// L'allure de départ : celle de l'app sans ville
export const VILLE_PAR_DEFAUT: Ville = { cle: 'voyage', nom: 'Voyage', code: 'GO', couleur: '#0e7c86', texteClair: '#0b6169', texteSombre: '#5ad2da' };

const sansMots = (r: Reference): Ville => ({ cle: r.cle, nom: r.nom, code: r.code, couleur: r.couleur, texteClair: r.texteClair, texteSombre: r.texteSombre });

export const TOUTES_LES_VILLES: Ville[] = [VILLE_PAR_DEFAUT, ...REFERENCES.map(sansMots)];

// Trois lettres tirées d'un nom, pour une ville que l'on ne connaît pas (« Phuket » → « PHU »)
function codeDuNom(nom: string): string {
  const lettres = normaliserTexte(nom).replace(/[^a-z]/g, '').toUpperCase();
  return lettres.length >= 3 ? lettres.slice(0, 3) : (lettres + 'GO').slice(0, 3);
}

// La ville d'une étape d'après son nom. Inconnue : l'allure de départ, avec le nom de l'étape et un code tiré de ce nom.
export function villeDeNom(nomEtape: string): Ville {
  const texte = normaliserTexte(nomEtape);
  const connue = REFERENCES.find((r) => r.mots.some((m) => texte.includes(m)));
  if (connue) return sansMots(connue);
  const propre = nomEtape.trim();
  return { ...VILLE_PAR_DEFAUT, nom: propre === '' ? VILLE_PAR_DEFAUT.nom : propre, code: propre === '' ? VILLE_PAR_DEFAUT.code : codeDuNom(propre) };
}

// L'étape d'un jour : celle où l'on dort ce soir-là ; le dernier jour du voyage, celle que l'on quitte
export function etapeDuJour(jour: string, etapes: Etape[]): Etape | undefined {
  return etapes.find((e) => e.debut <= jour && jour < e.fin) ?? etapes.find((e) => e.debut <= jour && jour <= e.fin);
}

export function villeDuJour(jour: string, etapes: Etape[]): Ville | null {
  const e = etapeDuJour(jour, etapes);
  return e ? villeDeNom(e.nom) : null;
}

// La ville à montrer « en ce moment » : celle d'aujourd'hui pendant le voyage, sinon la prochaine étape, sinon la dernière
export function villeDuMoment(etapes: Etape[], aujourdhui: string): Ville | null {
  const ici = villeDuJour(aujourdhui, etapes);
  if (ici) return ici;
  const triees = [...etapes].sort((a, b) => (a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : 0));
  const prochaine = triees.find((e) => e.debut > aujourdhui) ?? triees[triees.length - 1];
  return prochaine ? villeDeNom(prochaine.nom) : null;
}

// ---------- Moment de la journée (pour la lumière du paysage) ----------

export const MOMENTS = ['matin', 'jour', 'soir', 'nuit'] as const;
export type Moment = (typeof MOMENTS)[number];

export const LIBELLES_MOMENT: Record<Moment, string> = { matin: 'le matin', jour: 'en plein jour', soir: 'au coucher du soleil', nuit: 'la nuit' };

// L'heure est celle du téléphone (donc celle du pays où l'on se trouve) : 6 h–11 h matin, 11 h–17 h jour, 17 h–19 h 30 soir, le reste nuit
export function momentDeLaJournee(date: Date): Moment {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h >= 6 && h < 11) return 'matin';
  if (h >= 11 && h < 17) return 'jour';
  if (h >= 17 && h < 19.5) return 'soir';
  return 'nuit';
}

// « Jour 3 » : la place d'un jour dans le programme (1 pour le premier), 0 s'il n'y est pas
export function numeroDeJour(jour: string, jours: string[]): number {
  const i = jours.indexOf(jour);
  return i < 0 ? 0 : i + 1;
}
