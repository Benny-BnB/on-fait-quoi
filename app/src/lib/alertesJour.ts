// « Alertes du jour » : ce que la prévision d'une ville annonce de sérieux pour un jour, rassemblé en quelques lignes.
// Trois sources, chacune avec son échelle publiée : la qualité de l'air (échelle AQI de l'EPA), l'indice UV (échelle de l'OMS déjà utilisée par l'app)
// et les orages (code météo de la prévision). L'app ne fixe aucun seuil de chaleur ni de vagues : elle n'en a pas de source fiable.

import { RANG_ALERTE_AIR, SOURCE_AIR, SOURCE_AQI, airDuJour } from './airmer.ts';
import type { MeteoVille } from './meteo.ts';
import { heuresDuJour, libelleHeure, niveauUV, SOURCE_METEO, tempsDuCode, uvMaxDuJour } from './meteo.ts';

export type Source = { libelle: string; lien: string };
export type AlerteJour = { cle: 'air' | 'uv' | 'orage'; titre: string; detail: string; sources: Source[] };

const heureDe = (heure: string): number => Number(heure.slice(11, 13));

export function alertesDuJour(ville: MeteoVille | undefined, jour: string): AlerteJour[] {
  if (!ville) return [];
  const res: AlerteJour[] = [];

  const air = airDuJour(ville.air ?? [], jour);
  if (air && air.categorie.rang >= RANG_ALERTE_AIR) {
    res.push({
      cle: 'air',
      titre: `Qualité de l'air : ${air.categorie.libelle.toLowerCase()} (indice ${air.max} vers ${libelleHeure(air.heureMax)})`,
      detail: `${air.categorie.description}${air.meilleur < air.max ? ` Le moment le plus respirable : vers ${libelleHeure(air.heureMeilleur)} (indice ${air.meilleur}).` : ''}`,
      sources: [SOURCE_AIR, SOURCE_AQI],
    });
  }

  const uv = uvMaxDuJour(ville.heures ?? [], jour);
  if (uv !== null) {
    const n = niveauUV(uv);
    if (n.niveau === 'très élevé' || n.niveau === 'extrême') {
      res.push({ cle: 'uv', titre: `Indice UV ${n.niveau} (jusqu'à ${Math.round(uv)})`, detail: n.conseil, sources: [SOURCE_METEO] });
    }
  }

  const orageux = heuresDuJour(ville.heures ?? [], jour).filter((h) => heureDe(h.heure) >= 7 && heureDe(h.heure) <= 22 && tempsDuCode(h.code).temps === 'orage');
  if (orageux.length > 0) {
    const premiere = libelleHeure(orageux[0]!.heure);
    const derniere = libelleHeure(orageux[orageux.length - 1]!.heure);
    res.push({
      cle: 'orage',
      titre: `Orage annoncé ${premiere === derniere ? `vers ${premiere}` : `entre ${premiere} et ${derniere}`}`,
      detail: 'Prévois un abri proche et évite les activités en plein air ou sur l\'eau à ce moment-là.',
      sources: [SOURCE_METEO],
    });
  }
  return res;
}
