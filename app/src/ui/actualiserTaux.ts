// Mise à jour des taux de change du voyage depuis la source en ligne (voir lib/tauxEnLigne.ts).
// Partagée par l'écran « Outils » (mise à jour discrète à l'ouverture) et par l'écran « Taux de change » (bouton).

import { enregistrerReglages } from '../data/store.ts';
import type { Donnees } from '../data/types.ts';
import { joursEntre } from '../lib/sejour.ts';
import { chargerTauxEnLigne } from '../lib/tauxEnLigne.ts';
import { aujourdhuiIso } from '../lib/temps.ts';

// Devises étrangères du voyage (celles des étapes) et celles déjà saisies, dans l'ordre du voyage
export function devisesDuVoyage(d: Donnees): string[] {
  const etapes = [...d.etapes].sort((a, b) => a.debut.localeCompare(b.debut)).map((e) => e.devise);
  return [...new Set([...etapes, ...d.reglages.tauxChange.map((t) => t.devise)])].filter((x) => /^[A-Z]{3}$/.test(x) && x !== 'EUR');
}

// Vrai s'il manque un taux ou s'il date de plus de deux jours
export function tauxAActualiser(d: Donnees): boolean {
  const aujourdhui = aujourdhuiIso();
  return devisesDuVoyage(d).some((devise) => {
    const t = d.reglages.tauxChange.find((x) => x.devise === devise);
    return !t || joursEntre(t.date, aujourdhui) > 2;
  });
}

export async function actualiserTaux(d: Donnees): Promise<{ ok: true; devises: string[]; date: string; manquantes: string[] } | { ok: false; erreur: string }> {
  const devises = devisesDuVoyage(d);
  const r = await chargerTauxEnLigne(devises);
  if (!r.ok) return r;
  const gardes = d.reglages.tauxChange.filter((t) => !r.taux.some((n) => n.devise === t.devise));
  await enregistrerReglages({ ...d.reglages, tauxChange: [...gardes, ...r.taux].sort((a, b) => a.devise.localeCompare(b.devise)) });
  return { ok: true, devises: r.taux.map((t) => t.devise), date: r.taux[0]?.date ?? '', manquantes: r.manquantes };
}
