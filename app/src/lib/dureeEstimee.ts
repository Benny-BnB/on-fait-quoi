// Durée estimée d'une sortie quand aucune source ne donne la durée du lieu.
// Règle du cahier des charges (section 7) : « sinon durée estimée, marquée « estimée », avec la base du calcul ».
// Ce n'est JAMAIS une durée publiée : on dit toujours que c'est une estimation, et sur quoi elle repose (le type de lieu).
// Elle n'entre ni dans le planning, ni dans les filtres : elle sert seulement à se faire une idée sur la carte.

import type { Categorie, Lieu } from '../data/types.ts';
import { LIBELLES_CATEGORIE } from '../data/types.ts';
import { formatDureeMin } from './temps.ts';

export type DureeEstimee = { minMin: number; maxMin: number; base: string };

// Durées habituelles d'une sortie de chaque type, en minutes (fourchette large, volontairement prudente)
export const DUREE_HABITUELLE: Record<Categorie, { minMin: number; maxMin: number }> = {
  incontournables: { minMin: 60, maxMin: 180 },
  culture: { minMin: 60, maxMin: 150 },
  nature: { minMin: 90, maxMin: 240 },
  plages: { minMin: 120, maxMin: 300 },
  promenades: { minMin: 60, maxMin: 180 },
  sport: { minMin: 120, maxMin: 240 },
  nourriture: { minMin: 60, maxMin: 120 },
  nocturne: { minMin: 90, maxMin: 180 },
  marches: { minMin: 60, maxMin: 120 },
  'bien-etre': { minMin: 60, maxMin: 120 },
  spots: { minMin: 20, maxMin: 60 },
  famille: { minMin: 120, maxMin: 300 },
  cannabis: { minMin: 15, maxMin: 60 },
};

// null quand une durée publiée existe (on la montre telle quelle) ou quand la fiche n'a aucune catégorie
export function dureeEstimee(l: Lieu): DureeEstimee | null {
  if (l.duree !== null) return null;
  const categorie = l.categories[0];
  if (categorie === undefined) return null;
  const { minMin, maxMin } = DUREE_HABITUELLE[categorie];
  return { minMin, maxMin, base: `durée habituelle d'une sortie de type « ${LIBELLES_CATEGORIE[categorie]} », estimée par l'app : ce n'est pas une durée publiée par le lieu` };
}

export const libelleDureeEstimee = (d: DureeEstimee): string => `≈ ${formatDureeMin(d.minMin)} à ${formatDureeMin(d.maxMin)}`;
