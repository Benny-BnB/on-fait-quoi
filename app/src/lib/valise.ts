// Ce que contient la valise, reconnu à partir des mots de la liste « À emporter » (« T-shirts », « Short », « Crème solaire »…).
// L'app ne devine rien : une affaire est reconnue seulement si son titre contient un mot de la table ci-dessous.
// Une affaire peut avoir plusieurs rôles (« Pull » = haut chaud et couche en plus). Les outils « Tenue » et « Que prendre » s'en servent.

import type { Donnees } from '../data/types.ts';
import { normaliserTexte } from './texte.ts';

export const ROLES = [
  'haut',
  'bas',
  'robe',
  'chaussures',
  'couche',
  'pluie',
  'tete',
  'lunettes',
  'creme',
  'maillot',
  'serviette',
  'couvrant',
  'repulsif',
  'batterie',
  'gourde',
  'passeport',
] as const;
export type Role = (typeof ROLES)[number];

export const LIBELLES_ROLE: Record<Role, string> = {
  haut: 'un haut',
  bas: 'un bas',
  robe: 'une robe',
  chaussures: 'des chaussures',
  couche: 'une couche chaude (veste, pull, gilet)',
  pluie: 'de quoi se protéger de la pluie',
  tete: 'un chapeau ou une casquette',
  lunettes: 'des lunettes de soleil',
  creme: 'de la crème solaire',
  maillot: 'un maillot de bain',
  serviette: 'une serviette',
  couvrant: 'un foulard ou un paréo (pour couvrir épaules et genoux)',
  repulsif: 'un anti-moustiques',
  batterie: 'une batterie externe',
  gourde: 'une gourde',
  passeport: 'le passeport',
};

// Un mot (ou une famille de mots) reconnu : son rôle et sa « chaleur » (0 très léger, 1 léger, 2 mi-saison, 3 chaud ou couvrant)
type Mot = { role: Role; chaleur: number; motif: RegExp };

// Les titres sont comparés sans accents ni majuscules. « \b » = début de mot, pour ne pas confondre « chaussettes » et « chaussures ».
const MOTS: readonly Mot[] = [
  // hauts
  { role: 'haut', chaleur: 0, motif: /\b(debardeur|brassiere|crop)/ },
  { role: 'haut', chaleur: 1, motif: /\b(t-?shirt|tee-?shirt|tshirt|polo|chemisette|blouse)/ },
  { role: 'haut', chaleur: 2, motif: /\b(chemise|manches longues|tunique)/ },
  { role: 'haut', chaleur: 3, motif: /\b(pull|sweat|hoodie|polaire|col roule)/ },
  // bas
  { role: 'bas', chaleur: 0, motif: /\b(short|bermuda|jupe)/ },
  { role: 'bas', chaleur: 2, motif: /\b(pantalon|pantacourt|legging|sarouel)/ },
  { role: 'bas', chaleur: 3, motif: /\b(jean|jogging)/ },
  // robes, combinaisons
  { role: 'robe', chaleur: 1, motif: /\b(robe|combinaison|salopette)/ },
  // chaussures
  { role: 'chaussures', chaleur: 0, motif: /\b(tong|claquette|mule)/ },
  { role: 'chaussures', chaleur: 1, motif: /\b(sandale|espadrille|crocs|chaussures? d'eau)/ },
  { role: 'chaussures', chaleur: 2, motif: /\b(basket|sneaker|tennis|chaussures?|mocassin)/ },
  { role: 'chaussures', chaleur: 3, motif: /\b(botte|bottine)/ },
  // couche chaude
  { role: 'couche', chaleur: 1, motif: /\b(veste|blouson|cardigan|surchemise|kimono|gilet|coupe-?vent)/ },
  { role: 'couche', chaleur: 3, motif: /\b(pull|sweat|hoodie|polaire|doudoune)/ },
  // pluie
  { role: 'pluie', chaleur: 1, motif: /\b(impermeable|k-?way|kway|poncho|parapluie|coupe-?vent|cire)/ },
  // soleil
  { role: 'tete', chaleur: 1, motif: /\b(casquette|chapeau|bob|visiere)/ },
  { role: 'lunettes', chaleur: 1, motif: /\blunettes/ },
  { role: 'creme', chaleur: 1, motif: /(creme|lait|stick|ecran|protection)s? (solaires?|total|soleil)|\bspf|apres-soleil/ },
  // plage
  { role: 'maillot', chaleur: 1, motif: /\b(maillot|bikini|boardshort|short de bain|slip de bain)/ },
  { role: 'serviette', chaleur: 1, motif: /\b(serviette|pareo)/ },
  // couvrir épaules et genoux (temples, mosquées)
  { role: 'couvrant', chaleur: 1, motif: /\b(foulard|echarpe|chale|etole|pareo)/ },
  // divers
  { role: 'repulsif', chaleur: 1, motif: /\b(anti-?moustiques?|repulsif|moustique)/ },
  { role: 'batterie', chaleur: 1, motif: /\b(batterie|power ?bank)/ },
  { role: 'gourde', chaleur: 1, motif: /\b(gourde|bouteille reutilisable)/ },
  { role: 'passeport', chaleur: 1, motif: /\bpasseport/ },
];

// Une affaire de la valise : son titre tel qu'écrit, ses rôles reconnus et la chaleur de chacun
export type Affaire = { id: string; titre: string; rubrique: string; fait: boolean; roles: Partial<Record<Role, number>> };

export function rolesDe(titre: string): Partial<Record<Role, number>> {
  const t = normaliserTexte(titre);
  const roles: Partial<Record<Role, number>> = {};
  // « Short de bain », « maillot » : un vêtement de plage, pas un vêtement de la journée
  const deBain = /\b(de bain|maillot|bikini|boardshort)/.test(t);
  for (const m of MOTS) {
    if (!m.motif.test(t)) continue;
    if (deBain && (m.role === 'haut' || m.role === 'bas' || m.role === 'robe')) continue;
    // Plusieurs mots du même rôle dans un titre (« T-shirts, chemises ») : on garde le plus léger, qui sert à l'été
    const deja = roles[m.role];
    if (deja === undefined || m.chaleur < deja) roles[m.role] = m.chaleur;
  }
  return roles;
}

// Les affaires de la liste « À emporter », avec leurs rôles. Les affaires cochées (déjà dans la valise) comme les autres.
export function affairesDeLaValise(d: Donnees): Affaire[] {
  return d.taches
    .filter((t) => t.liste === 'a-emporter')
    .map((t) => ({ id: t.id, titre: t.titre.trim(), rubrique: t.categorie ?? '', fait: t.fait, roles: rolesDe(t.titre) }))
    .filter((a) => a.titre !== '');
}

export const aLeRole = (a: Affaire, role: Role): boolean => a.roles[role] !== undefined;

export function affairesPourRole(affaires: Affaire[], role: Role): Affaire[] {
  return affaires.filter((a) => aLeRole(a, role));
}

// L'affaire dont la chaleur est la plus proche de celle voulue (à égalité : la première de la liste). null si aucune n'a ce rôle.
export function meilleureAffaire(affaires: Affaire[], role: Role, chaleurVoulue: number, ecarter?: (a: Affaire) => boolean): Affaire | null {
  let choisie: Affaire | null = null;
  let ecartChoisi = Infinity;
  for (const a of affaires) {
    const c = a.roles[role];
    if (c === undefined || (ecarter && ecarter(a))) continue;
    const ecart = Math.abs(c - chaleurVoulue);
    if (ecart < ecartChoisi) {
      choisie = a;
      ecartChoisi = ecart;
    }
  }
  return choisie;
}

// Y a-t-il quelque chose de reconnu dans la valise ? (sinon on ne peut rien dire de ce qu'elle contient)
export const valiseReconnue = (affaires: Affaire[]): boolean => affaires.some((a) => Object.keys(a.roles).length > 0);
