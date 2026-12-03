// L'apparence de l'app, façon écran d'accueil d'iPhone : un STYLE (la matière des cartes et des icônes) et un FOND d'écran.
// Le choix est propre à chaque téléphone : il reste dans la mémoire du navigateur, pas dans les données du voyage.

export const STYLES = ['graphite', 'clair', 'couleurs'] as const;
export type Style = (typeof STYLES)[number];

export const FONDS = ['lune', 'ville', 'uni'] as const;
export type Fond = (typeof FONDS)[number];

export type Apparence = { style: Style; fond: Fond };

// Transparent sombre graphite : le style d'un écran d'accueil d'iPhone en mode sombre
export const APPARENCE_PAR_DEFAUT: Apparence = { style: 'graphite', fond: 'lune' };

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
const estFond = (x: unknown): x is Fond => typeof x === 'string' && (FONDS as readonly string[]).includes(x);

// Tout ce qui n'est pas reconnu retombe sur la valeur de départ (un vieux réglage, un texte abîmé…)
export function normaliserApparence(brut: unknown): Apparence {
  const o = typeof brut === 'object' && brut !== null ? (brut as Record<string, unknown>) : {};
  return {
    style: estStyle(o.style) ? o.style : APPARENCE_PAR_DEFAUT.style,
    fond: estFond(o.fond) ? o.fond : APPARENCE_PAR_DEFAUT.fond,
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
