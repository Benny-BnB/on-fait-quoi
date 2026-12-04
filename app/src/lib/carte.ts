// « Carte du jour » : une petite carte OpenStreetMap avec les lieux du jour, numérotés dans l'ordre.
// Tout le calcul (projection, zoom, tuiles) est fait ici, sans bibliothèque de cartes. Les tuiles viennent de tile.openstreetmap.org,
// seulement quand la personne ouvre la carte ; la liste des lieux reste lisible sans connexion.

import type { Coordonnees } from '../data/types.ts';

export const TAILLE_TUILE = 256;
export const ZOOM_MIN = 3;
export const ZOOM_MAX = 17;
export const SOURCE_CARTE = { libelle: "© les contributeurs d'OpenStreetMap", lien: 'https://www.openstreetmap.org/copyright' };

export type PointPixel = { x: number; y: number };

// Les coordonnées d'un point sur la carte du monde au zoom donné, en pixels (projection Web Mercator, comme OpenStreetMap)
export function versPixels(p: Coordonnees, zoom: number): PointPixel {
  const taille = TAILLE_TUILE * 2 ** zoom;
  const lat = Math.max(-85.0511, Math.min(85.0511, p.lat));
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((p.lng + 180) / 360) * taille,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * taille,
  };
}

export type Cadre = { zoom: number; centre: PointPixel; largeur: number; hauteur: number };

// Le zoom le plus fort où tous les points tiennent dans le cadre (avec une marge), et le centre de la zone
export function cadrer(points: Coordonnees[], largeur: number, hauteur: number, marge = 44): Cadre | null {
  if (points.length === 0) return null;
  for (let zoom = ZOOM_MAX; zoom >= ZOOM_MIN; zoom--) {
    const px = points.map((p) => versPixels(p, zoom));
    const xs = px.map((p) => p.x);
    const ys = px.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    if (maxX - minX + 2 * marge <= largeur && maxY - minY + 2 * marge <= hauteur) {
      return { zoom, centre: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, largeur, hauteur };
    }
  }
  const px = points.map((p) => versPixels(p, ZOOM_MIN));
  return { zoom: ZOOM_MIN, centre: { x: px.reduce((s, p) => s + p.x, 0) / px.length, y: px.reduce((s, p) => s + p.y, 0) / px.length }, largeur, hauteur };
}

// Où tombe un point dans le cadre (en pixels depuis son coin en haut à gauche)
export function positionDansCadre(p: Coordonnees, c: Cadre): PointPixel {
  const px = versPixels(p, c.zoom);
  return { x: Math.round((px.x - c.centre.x + c.largeur / 2) * 10) / 10, y: Math.round((px.y - c.centre.y + c.hauteur / 2) * 10) / 10 };
}

export type Tuile = { x: number; y: number; z: number; gauche: number; haut: number; url: string };

export const urlTuile = (z: number, x: number, y: number): string => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

// Les tuiles qui recouvrent le cadre, avec leur position (en pixels depuis le coin en haut à gauche du cadre)
export function tuilesDuCadre(c: Cadre): Tuile[] {
  const n = 2 ** c.zoom;
  const coinX = c.centre.x - c.largeur / 2;
  const coinY = c.centre.y - c.hauteur / 2;
  const t0x = Math.floor(coinX / TAILLE_TUILE);
  const t1x = Math.floor((coinX + c.largeur - 1e-6) / TAILLE_TUILE);
  const t0y = Math.floor(coinY / TAILLE_TUILE);
  const t1y = Math.floor((coinY + c.hauteur - 1e-6) / TAILLE_TUILE);
  const res: Tuile[] = [];
  for (let ty = t0y; ty <= t1y; ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = t0x; tx <= t1x; tx++) {
      const x = ((tx % n) + n) % n;
      res.push({ x, y: ty, z: c.zoom, gauche: Math.round((tx * TAILLE_TUILE - coinX) * 10) / 10, haut: Math.round((ty * TAILLE_TUILE - coinY) * 10) / 10, url: urlTuile(c.zoom, x, ty) });
    }
  }
  return res;
}

export type Repere = { numero: number | null; nom: string; point: Coordonnees; logement: boolean };

// Les repères d'une journée : le logement (s'il a une position), puis chaque lieu numéroté dans l'ordre. Rien si aucun lieu n'a de position.
export function reperesDeLaCarte(it: { depart: { nom: string; point: Coordonnees } | null; arrets: { nom: string; point: Coordonnees }[] }): Repere[] {
  if (it.arrets.length === 0) return [];
  const res: Repere[] = [];
  if (it.depart) res.push({ numero: null, nom: it.depart.nom, point: it.depart.point, logement: true });
  it.arrets.forEach((a, i) => res.push({ numero: i + 1, nom: a.nom, point: a.point, logement: false }));
  return res;
}
