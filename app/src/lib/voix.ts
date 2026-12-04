// Lire une phrase à voix haute avec la voix du téléphone (synthèse vocale intégrée au navigateur : rien n'est envoyé sur Internet par l'app).
// L'app ne prononce que ce qui est écrit dans la phrase ; la qualité dépend des voix installées sur le téléphone.

import type { LanguePhrases, Phrase } from './phrases.ts';

// Le code de langue demandé à la synthèse vocale
export const CODE_VOIX: Record<LanguePhrases, string> = { th: 'th-TH', ar: 'ar-SA' };

// Ce que l'app a besoin de savoir d'une voix du téléphone
export type VoixSimple = { lang: string; name: string };

const norme = (lang: string): string => lang.replace('_', '-').toLowerCase();

// La voix du téléphone pour une langue : celle du pays demandé en priorité, sinon une autre voix de la même langue (arabe des Émirats, par exemple)
export function choisirVoix<T extends VoixSimple>(voix: T[], langue: LanguePhrases): T | null {
  const exacte = norme(CODE_VOIX[langue]);
  return voix.find((v) => norme(v.lang) === exacte) ?? voix.find((v) => norme(v.lang).split('-')[0] === langue) ?? null;
}

// ok : une voix existe ; absente : le téléphone liste ses voix et aucune ne convient ; inconnue : la liste est vide (certains téléphones la remplissent tard)
export type EtatVoix = 'ok' | 'absente' | 'inconnue';

export function etatVoix(voix: VoixSimple[], langue: LanguePhrases): EtatVoix {
  if (voix.length === 0) return 'inconnue';
  return choisirVoix(voix, langue) ? 'ok' : 'absente';
}

// Le texte lu : l'écriture locale, sans les points de suspension qui marquent « à compléter » (« ขอ…หน่อย » devient « ขอ หน่อย »)
export function texteAPrononcer(p: Phrase, langue: LanguePhrases): string {
  return p[langue].local.replace(/[…]|\.{3}/g, ' ').replace(/\s+/g, ' ').trim();
}

export const VITESSE_NORMALE = 0.9;
export const VITESSE_LENTE = 0.6;
