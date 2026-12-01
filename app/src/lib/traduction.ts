// Bouton « Traduire » : ouvre un service de traduction avec la langue du pays où l'on se trouve.
// L'app Traduire d'Apple n'a pas de lien officiel pour l'ouvrir depuis une page web (vérifié le 01/12/2026) :
// on passe par le lien de Google Traduction, qui ouvre son app si elle est installée, sinon le site.

import type { Donnees } from '../data/types.ts';
import { etapesDuJour } from './planning.ts';
import { etapesTriees } from './sejour.ts';

export type LangueTraduction = { code: string; nom: string };

export const LANGUES: LangueTraduction[] = [
  { code: 'th', nom: 'Thaï' },
  { code: 'ar', nom: 'Arabe' },
  { code: 'en', nom: 'Anglais' },
];

// Mots du nom de pays (sans accents ni majuscules) qui désignent une langue
const PAYS_VERS_LANGUE: [RegExp, string][] = [
  [/thai/, 'th'],
  [/emirats|arabie|qatar|oman|koweit|bahrein|egypte|maroc|jordanie/, 'ar'],
];

const sansAccents = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// La langue la plus utile ce jour-là : celle du pays de l'étape du jour (ou de la prochaine étape, un jour de voyage
// sans étape), sinon l'anglais
export function langueDuJour(d: Donnees, jour: string): LangueTraduction {
  const etape = etapesDuJour(jour, d.etapes)[0] ?? etapesTriees(d.etapes).find((e) => e.fin >= jour);
  const pays = etape?.pays ?? '';
  const code = PAYS_VERS_LANGUE.find(([re]) => re.test(sansAccents(pays)))?.[1] ?? 'en';
  return LANGUES.find((l) => l.code === code) ?? { code: 'en', nom: 'Anglais' };
}

export const urlTraduction = (vers: string): string => `https://translate.google.com/?sl=fr&tl=${encodeURIComponent(vers)}&op=translate`;
