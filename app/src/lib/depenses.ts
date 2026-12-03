// Dépenses saisies sur place : un montant, une devise, un jour. Le total du jour est donné dans chaque devise
// et en euros avec les taux saisis (jamais deviné : une devise sans taux n'entre pas dans le total en euros, et c'est dit).

import type { Depense, TauxChange } from '../data/types.ts';
import { enEuros } from './budget.ts';

// « 12,5 » ou « 1 234.5 » → 12.5 ; null si ce n'est pas un montant strictement positif
export function lireMontantDepense(texte: string): number | null {
  const t = texte.replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 && n <= 100_000_000 ? Math.round(n * 100) / 100 : null;
}

export const MOTS_DEPENSE = ['Repas', 'Transport', 'Courses', 'Sortie', 'Cadeaux'] as const;

export type TotalDepenses = {
  parDevise: { devise: string; montant: number }[]; // dans l'ordre de première apparition
  euros: number | null; // null s'il n'y a aucune dépense convertible
  sansTaux: string[]; // devises absentes du total en euros faute de taux
};

export function totalDepenses(depenses: Depense[], taux: TauxChange[]): TotalDepenses {
  const parDevise: { devise: string; montant: number }[] = [];
  for (const d of depenses) {
    const ligne = parDevise.find((x) => x.devise === d.devise);
    if (ligne) ligne.montant = Math.round((ligne.montant + d.montant) * 100) / 100;
    else parDevise.push({ devise: d.devise, montant: d.montant });
  }
  let euros: number | null = null;
  const sansTaux: string[] = [];
  for (const l of parDevise) {
    const e = enEuros(l.montant, l.devise, taux);
    if (e === null) sansTaux.push(l.devise);
    else euros = (euros ?? 0) + e;
  }
  return { parDevise, euros: euros === null ? null : Math.round(euros * 100) / 100, sansTaux };
}

// Les dépenses d'un jour, la plus récente en premier (l'ordre de saisie est celui de la liste)
export function depensesDuJour(depenses: Depense[], jour: string): Depense[] {
  return depenses.filter((d) => d.jour === jour).reverse();
}

// Les jours où l'on a dépensé, du plus récent au plus ancien
export function joursAvecDepenses(depenses: Depense[]): string[] {
  return [...new Set(depenses.map((d) => d.jour))].sort((a, b) => b.localeCompare(a));
}
