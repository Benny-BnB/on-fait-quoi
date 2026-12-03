// L'apparence de l'app, façon écran d'accueil d'iPhone : un STYLE (la matière des cartes et des icônes) et un FOND d'écran.
// Le choix est propre à chaque téléphone : il reste dans la mémoire du navigateur, pas dans les données du voyage.

export const STYLES = ['graphite', 'clair', 'couleurs'] as const;
export type Style = (typeof STYLES)[number];

export const FONDS = ['lune', 'ville', 'uni'] as const;
export type Fond = (typeof FONDS)[number];

// La taille du texte : un coefficient appliqué à toutes les tailles de police (voir --ta dans la feuille de style)
export const TAILLES = ['normale', 'grande', 'tres-grande'] as const;
export type Taille = (typeof TAILLES)[number];
export const COEFFICIENT_TAILLE: Record<Taille, number> = { normale: 1, grande: 1.15, 'tres-grande': 1.3 };
export const LIBELLES_TAILLE: Record<Taille, { titre: string; detail: string }> = {
  normale: { titre: 'Normale', detail: 'La taille de départ' },
  grande: { titre: 'Grande', detail: 'Un peu plus grand partout' },
  'tres-grande': { titre: 'Très grande', detail: 'Pour lire sans lunettes ou au soleil' },
};

export type Apparence = { style: Style; fond: Fond; taille: Taille };

// Transparent sombre graphite : le style d'un écran d'accueil d'iPhone en mode sombre
export const APPARENCE_PAR_DEFAUT: Apparence = { style: 'graphite', fond: 'lune', taille: 'normale' };

export const LIBELLES_STYLE: Record<Style, { titre: string; detail: string }> = {
  graphite: { titre: 'Transparent sombre', detail: 'Verre graphite, icônes grises' },
  clair: { titre: 'Transparent clair', detail: 'Verre blanc, icônes claires' },
  couleurs: { titre: 'Couleurs', detail: 'Icônes en couleurs, teinte de la ville' },
};

export const LIBELLES_FOND: Record<Fond, { titre: string; detail: string }> = {
  lune: { titre: 'Lune', detail: 'Une grande lune' },
  ville: { titre: 'Ville du moment', detail: "Le paysage et la lumière de l'heure" },
  uni: { titre: 'Uni', detail: 'Un fond sobre' },
};

export const CLE_STOCKAGE = 'on-fait-quoi:apparence';

const estStyle = (x: unknown): x is Style => typeof x === 'string' && (STYLES as readonly string[]).includes(x);
const estTaille = (x: unknown): x is Taille => typeof x === 'string' && (TAILLES as readonly string[]).includes(x);
const estFond = (x: unknown): x is Fond => typeof x === 'string' && (FONDS as readonly string[]).includes(x);

// Tout ce qui n'est pas reconnu retombe sur la valeur de départ (un vieux réglage, un texte abîmé…)
export function normaliserApparence(brut: unknown): Apparence {
  const o = typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>) : {};
  return {
    style: estStyle(o.style) ? o.style : APPARENCE_PAR_DEFAUT.style,
    fond: estFond(o.fond) ? o.fond : APPARENCE_PAR_DEFAUT.fond,
    taille: estTaille(o.taille) ? o.taille : APPARENCE_PAR_DEFAUT.taille,
  };
}

export type Stockage = Pick<Storage, 'getItem' | 'setItem'>;

// La mémoire du navigateur peut être absente ou refusée (navigation privée) : on ne plante jamais
export function lireApparence(stockage: Stockage | null): Apparence {
  if (!stockage) return APPARENCE_PAR_DEFAUT;
  try {
    const texte = stockage.getItem(CLE_STOCKAGE);
    return texte === null ? APPARENCE_PAR_DEFAUT : normaliserApparence(JSON.parse(texte));
  } catch {
    return APPARENCE_PAR_DEFAUT;
  }
}

export function ecrireApparence(stockage: Stockage | null, apparence: Apparence): boolean {
  if (!stockage) return false;
  try {
    stockage.setItem(CLE_STOCKAGE, JSON.stringify(apparence));
    return true;
  } catch {
    return false;
  }
}

// La « teinte » du verre : sombre ou clair. « Couleurs » suit le réglage de l'iPhone.
export type Teinte = 'sombre' | 'clair';
export function teinteDe(style: Style, iphoneEnSombre: boolean): Teinte {
  if (style === 'graphite') return 'sombre';
  if (style === 'clair') return 'clair';
  return iphoneEnSombre ? 'sombre' : 'clair';
}

// La couleur de la barre du haut de l'iPhone (meta theme-color) : celle du verre, pour qu'elle se fonde dans l'écran
export const COULEUR_BARRE: Record<Teinte, string> = { sombre: '#0b0c0e', clair: '#eceef2' };
