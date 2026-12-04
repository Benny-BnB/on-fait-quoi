// Photos à licence libre de quelques lieux célèbres (fichier photos.json, voir lib/photos.ts et scripts/photos-wikimedia.mjs).
// Aucune donnée personnelle : les photos s'affichent depuis Wikimedia, avec leur auteur et leur licence.

import { lirePhotos } from '../lib/photos.ts';
import type { PhotoLieu } from '../lib/photos.ts';

const fichiers = import.meta.glob<unknown>('./photos.json', { eager: true, import: 'default' });

export const PHOTOS_LIEUX: Record<string, PhotoLieu> = lirePhotos(Object.values(fichiers)[0]);

export const photoDuLieu = (id: string): PhotoLieu | null => PHOTOS_LIEUX[id] ?? null;
