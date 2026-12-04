// Le temps qu'il fera un jour donné, résumé pour choisir une tenue : température au départ, dans la journée et le soir, pluie, soleil.
// Trois sources, de la plus fine à la plus grossière : la prévision heure par heure (48 h), la prévision du jour (16 jours),
// ou un choix à la main quand l'app n'a pas de prévision pour ce jour. Rien n'est inventé : sans prévision ni choix, il n'y a pas de conditions.

import type { HeureMeteo, JourMeteo, MeteoVille } from './meteo.ts';
import { heuresDuJour, pluieAnnoncee, tempsDuCode } from './meteo.ts';

export type RisquePluie = 'non' | 'possible' | 'probable';
export type SourceConditions = 'horaire' | 'jour' | 'manuel';

export type Conditions = {
  jour: string;
  source: SourceConditions;
  matin: number | null; // température ressentie au départ, en °C
  journee: number; // température ressentie dans la journée (le plus chaud de l'après-midi)
  soir: number | null; // température ressentie en soirée
  pluie: RisquePluie;
  uvMax: number | null;
  resume: string; // « 24° à 31°, pluie probable »
};

const arrondi = (n: number): number => Math.round(n);

function risqueDePluie(pct: number | null, code: number): RisquePluie {
  const t = tempsDuCode(code).temps;
  if (t === 'pluie' || t === 'orage' || (pct !== null && pct >= 60)) return 'probable';
  if (pct !== null && pct >= 30) return 'possible';
  return 'non';
}

const ordre: Record<RisquePluie, number> = { non: 0, possible: 1, probable: 2 };
const pire = (a: RisquePluie, b: RisquePluie): RisquePluie => (ordre[a] >= ordre[b] ? a : b);

const phrasePluie = (r: RisquePluie): string => (r === 'probable' ? 'pluie probable' : r === 'possible' ? 'pluie possible' : 'pas de pluie annoncée');

function resumeDe(min: number, max: number, pluie: RisquePluie): string {
  const bas = arrondi(min);
  const haut = arrondi(max);
  return `${bas === haut ? `${haut}°` : `${bas}° à ${haut}°`}, ${phrasePluie(pluie)}`;
}

const ressentiOuTemp = (h: HeureMeteo): number => h.ressenti ?? h.temp;
const heureDe = (h: HeureMeteo): number => Number(h.heure.slice(11, 13));

// Les conditions d'un jour d'après la prévision d'une ville (null si le cache n'a rien pour ce jour)
export function conditionsDepuisMeteo(ville: MeteoVille | undefined, jour: string): Conditions | null {
  if (!ville) return null;
  const heures = heuresDuJour(ville.heures ?? [], jour);
  // Assez d'heures pour parler du matin, de l'après-midi et du soir : on s'en sert
  const plage = (de: number, a: number) => heures.filter((h) => heureDe(h) >= de && heureDe(h) <= a);
  const journeeH = plage(10, 17);
  if (journeeH.length >= 4) {
    const matinH = plage(7, 9);
    const soirH = plage(19, 22);
    const tous = plage(7, 22);
    const pluie = tous.reduce<RisquePluie>((r, h) => pire(r, risqueDePluie(h.pluiePct, h.code)), 'non');
    const uvs = plage(10, 16).map((h) => h.uv).filter((x): x is number => x !== null);
    const temps = tous.map((h) => h.temp);
    return {
      jour,
      source: 'horaire',
      matin: matinH.length > 0 ? arrondi(Math.min(...matinH.map(ressentiOuTemp))) : null,
      journee: arrondi(Math.max(...journeeH.map(ressentiOuTemp))),
      soir: soirH.length > 0 ? arrondi(Math.min(...soirH.map(ressentiOuTemp))) : null,
      pluie,
      uvMax: uvs.length > 0 ? Math.max(...uvs) : null,
      resume: resumeDe(Math.min(...temps), Math.max(...temps), pluie),
    };
  }
  const j: JourMeteo | undefined = ville.jours.find((x) => x.jour === jour);
  if (!j) return null;
  const pluie = pluieAnnoncee(j) ? 'probable' : risqueDePluie(j.pluiePct, j.code);
  return { jour, source: 'jour', matin: arrondi(j.tMin), journee: arrondi(j.tMax), soir: arrondi(j.tMin), pluie, uvMax: null, resume: resumeDe(j.tMin, j.tMax, pluie) };
}

// ---------- Choix à la main, quand il n'y a pas de prévision ----------

export const CHALEURS = ['tres-chaud', 'chaud', 'doux', 'frais'] as const;
export type Chaleur = (typeof CHALEURS)[number];

export const LIBELLES_CHALEUR: Record<Chaleur, string> = {
  'tres-chaud': 'Très chaud (30° et plus)',
  chaud: 'Chaud (25° à 30°)',
  doux: 'Doux (18° à 25°)',
  frais: 'Frais (moins de 18°)',
};

// Une température représentative pour chaque choix, au milieu de sa plage (le soir, 3° de moins)
const TEMPERATURE_DE: Record<Chaleur, number> = { 'tres-chaud': 32, chaud: 27, doux: 21, frais: 14 };

export function conditionsManuelles(jour: string, chaleur: Chaleur, pluie: RisquePluie): Conditions {
  const t = TEMPERATURE_DE[chaleur];
  return { jour, source: 'manuel', matin: t - 3, journee: t, soir: t - 3, pluie, uvMax: null, resume: `${LIBELLES_CHALEUR[chaleur].split(' (')[0]}, ${phrasePluie(pluie)} (choisi à la main)` };
}
