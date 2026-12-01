// Le plan d'une journée en texte brut, à envoyer à la famille : des puces claires, des faits, pas de phrases.

import type { Donnees, Lieu } from '../data/types.ts';
import { detailDuJour } from './detail.ts';
import { etapesDuJour, type CreneauImpose } from './planning.ts';
import { jourSemaine } from './sejour.ts';
import { formatDateIso } from './temps.ts';

const TYPES_PARTAGES = new Set(['moment', 'repas', 'trajet', 'retour']);

export function planDuJourTexte(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[], jours: string[], fuseauDefaut = ''): string {
  const etapes = etapesDuJour(jour, d.etapes).map((e) => e.nom).join(' → ');
  const lignes = detailDuJour(d, jour, imposes, lieux, jours, fuseauDefaut).filter((l) => (TYPES_PARTAGES.has(l.type) || (l.type === 'reveil' && l.minutes < 7 * 60 && l.minutes >= 0)) && Number.isFinite(l.instant) && l.minutes < 1440);
  const puces = lignes.map((l) => {
    const titre = l.type === 'reveil' ? 'Réveil' : l.type === 'repas' && l.detail === 'Rien de prévu' ? `${l.titre} : à décider` : l.titre;
    return `• ${l.heure} ${titre}`;
  });
  const entete = `PLAN ${jourSemaine(jour).toUpperCase()} ${formatDateIso(jour)}${etapes !== '' ? ` | ${etapes}` : ''}`;
  return [entete, ...(puces.length > 0 ? puces : ['• Rien de prévu']), 'FIN'].join('\n');
}
