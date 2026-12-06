// Le picto de chaque catégorie de lieux (cartes d'idées, filtres)
import type { Categorie } from '../data/types.ts';
import type { NomPicto } from './Pictos.tsx';

export const PICTO_CATEGORIE: Record<Categorie, NomPicto> = {
  incontournables: 'cat-incontournables',
  culture: 'cat-culture',
  nature: 'cat-nature',
  plages: 'cat-plages',
  promenades: 'cat-promenades',
  sport: 'cat-sport',
  nourriture: 'cat-nourriture',
  nocturne: 'cat-nocturne',
  marches: 'cat-marches',
  'bien-etre': 'cat-bien-etre',
  spots: 'cat-spots',
  famille: 'cat-famille',
  cannabis: 'cat-cannabis',
};
