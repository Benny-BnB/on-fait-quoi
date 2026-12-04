// Météo des jours à venir : prévision gratuite d'Open-Meteo (open-meteo.com), sans clé ni compte.
// Seules les coordonnées du centre d'une ville sont envoyées (jamais une donnée personnelle ni une date du voyage).
// Une prévision ne va pas au-delà de 16 jours : au-delà, l'app n'affiche rien plutôt que d'inventer.

import type { PointAir, PointVague } from './airmer.ts';
import { airDuCache, vaguesDuCache } from './airmer.ts';
import type { Proposition } from './lieux.ts';
import { normaliserTexte } from './texte.ts';

export const SOURCE_METEO = { libelle: 'Open-Meteo (open-meteo.com)', lien: 'https://open-meteo.com' };
export const JOURS_DE_PREVISION = 16;
// Prévision heure par heure : les 48 prochaines heures seulement (la pluie « dans une heure » n'a de sens que de près)
export const HEURES_DE_PREVISION = 48;

export type JourMeteo = { jour: string; code: number; tMax: number; tMin: number; pluiePct: number | null };
// Une heure de prévision (heure locale de la ville, « 2030-01-10T15:00 »)
export type HeureMeteo = { heure: string; code: number; temp: number; ressenti: number | null; pluiePct: number | null; pluieMm: number | null; uv: number | null; vent: number | null };
// Le niveau de la mer, heure par heure (marées, indicatif)
export type PointMaree = { heure: string; niveau: number };
export type MeteoVille = { chargeLe: number; jours: JourMeteo[]; heures?: HeureMeteo[]; decalageS?: number; marees?: PointMaree[]; air?: PointAir[]; vagues?: PointVague[] };
export type CacheMeteo = Record<string, MeteoVille>;

// Le centre des villes que l'app connaît (coordonnées publiques). Le premier mot reconnu dans le nom de l'étape décide ;
// « railay » est avant « krabi » car Railay est une plage de la province de Krabi.
const VILLES: { cle: string; mots: string[]; lat: number; lng: number }[] = [
  { cle: 'railay', mots: ['railay'], lat: 8.0107, lng: 98.8383 },
  { cle: 'krabi', mots: ['krabi', 'ao nang'], lat: 8.0863, lng: 98.9063 },
  { cle: 'pattaya', mots: ['pattaya', 'jomtien'], lat: 12.9276, lng: 100.8771 },
  { cle: 'bangkok', mots: ['bangkok'], lat: 13.7563, lng: 100.5018 },
  { cle: 'abou-dabi', mots: ['abou dabi', 'abu dhabi', 'abudhabi'], lat: 24.4539, lng: 54.3773 },
  { cle: 'dubai', mots: ['dubai'], lat: 25.2048, lng: 55.2708 },
];

export type PointMeteo = { cle: string; lat: number; lng: number };

// La ville de la météo pour une étape, ou null si l'app ne la connaît pas (alors pas de météo : on ne devine pas)
export function pointMeteoDeLEtape(nomEtape: string): PointMeteo | null {
  const texte = normaliserTexte(nomEtape);
  const v = VILLES.find((x) => x.mots.some((m) => texte.includes(m)));
  return v ? { cle: v.cle, lat: v.lat, lng: v.lng } : null;
}

export function urlMeteo(p: { lat: number; lng: number }): string {
  const q = new URLSearchParams({
    latitude: String(p.lat),
    longitude: String(p.lng),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    hourly: 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,uv_index,wind_speed_10m',
    timezone: 'auto',
    forecast_days: String(JOURS_DE_PREVISION),
    forecast_hours: String(HEURES_DE_PREVISION),
  });
  return `https://api.open-meteo.com/v1/forecast?${q.toString()}`;
}

// Les marées : seulement pour les villes de bord de mer à grande marée (Krabi, Railay). Hauteur de la mer, 3 jours, en mètres.
export const VILLES_A_MAREE = ['railay', 'krabi'];
export const SOURCE_MAREES = { libelle: 'Open-Meteo Marine (open-meteo.com)', lien: 'https://open-meteo.com/en/docs/marine-weather-api' };

export function urlMarees(p: { lat: number; lng: number }): string {
  const q = new URLSearchParams({
    latitude: String(p.lat),
    longitude: String(p.lng),
    hourly: 'sea_level_height_msl',
    timezone: 'auto',
    forecast_days: '3',
  });
  return `https://marine-api.open-meteo.com/v1/marine?${q.toString()}`;
}

const nombre = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);

// La réponse d'Open-Meteo : des tableaux parallèles (un élément par jour). Un jour incomplet est écarté, jamais complété.
export function lireMeteo(brut: unknown): JourMeteo[] | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const daily = (brut as Record<string, unknown>).daily;
  if (typeof daily !== 'object' || daily === null) return null;
  const d = daily as Record<string, unknown>;
  const jours = d.time;
  if (!Array.isArray(jours)) return null;
  const tab = (cle: string): unknown[] => (Array.isArray(d[cle]) ? (d[cle] as unknown[]) : []);
  const codes = tab('weather_code');
  const maxs = tab('temperature_2m_max');
  const mins = tab('temperature_2m_min');
  const pluies = tab('precipitation_probability_max');
  const res: JourMeteo[] = [];
  jours.forEach((j, i) => {
    const code = nombre(codes[i]);
    const tMax = nombre(maxs[i]);
    const tMin = nombre(mins[i]);
    if (typeof j !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(j) || code === null || tMax === null || tMin === null) return;
    res.push({ jour: j, code, tMax, tMin, pluiePct: nombre(pluies[i]) });
  });
  return res.length > 0 ? res : null;
}

const HEURE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Les heures de la réponse : une heure sans temps ni température est écartée, jamais complétée
export function lireHeures(brut: unknown): HeureMeteo[] {
  if (typeof brut !== 'object' || brut === null) return [];
  const hourly = (brut as Record<string, unknown>).hourly;
  if (typeof hourly !== 'object' || hourly === null) return [];
  const h = hourly as Record<string, unknown>;
  if (!Array.isArray(h.time)) return [];
  const tab = (cle: string): unknown[] => (Array.isArray(h[cle]) ? (h[cle] as unknown[]) : []);
  const codes = tab('weather_code');
  const temps = tab('temperature_2m');
  const ressentis = tab('apparent_temperature');
  const pcts = tab('precipitation_probability');
  const mms = tab('precipitation');
  const uvs = tab('uv_index');
  const vents = tab('wind_speed_10m');
  const res: HeureMeteo[] = [];
  h.time.forEach((t, i) => {
    const code = nombre(codes[i]);
    const temp = nombre(temps[i]);
    if (typeof t !== 'string' || !HEURE_ISO.test(t) || code === null || temp === null) return;
    res.push({ heure: t, code, temp, ressenti: nombre(ressentis[i]), pluiePct: nombre(pcts[i]), pluieMm: nombre(mms[i]), uv: nombre(uvs[i]), vent: nombre(vents[i]) });
  });
  return res;
}

// L'écart entre l'heure de la ville et l'heure universelle, en secondes (donné par la source)
export function lireDecalage(brut: unknown): number | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const d = nombre((brut as Record<string, unknown>).utc_offset_seconds);
  return d !== null && Math.abs(d) <= 18 * 3600 ? d : null;
}

export function lireMarees(brut: unknown): PointMaree[] {
  if (typeof brut !== 'object' || brut === null) return [];
  const hourly = (brut as Record<string, unknown>).hourly;
  if (typeof hourly !== 'object' || hourly === null) return [];
  const h = hourly as Record<string, unknown>;
  if (!Array.isArray(h.time) || !Array.isArray(h.sea_level_height_msl)) return [];
  const res: PointMaree[] = [];
  h.time.forEach((t, i) => {
    const niveau = nombre((h.sea_level_height_msl as unknown[])[i]);
    if (typeof t === 'string' && HEURE_ISO.test(t) && niveau !== null) res.push({ heure: t, niveau });
  });
  return res;
}

// Toute la réponse de la prévision : les jours, et si la source les donne les heures et le décalage horaire de la ville
export function lireReponseMeteo(brut: unknown): { jours: JourMeteo[]; heures: HeureMeteo[]; decalageS: number | null } | null {
  const jours = lireMeteo(brut);
  if (!jours) return null;
  return { jours, heures: lireHeures(brut), decalageS: lireDecalage(brut) };
}

// L'heure qu'il est dans la ville de la météo (« 2030-01-10T15:42 »), d'après l'horloge du téléphone et l'écart donné par la source
export function heureDeLaVille(maintenantMs: number, decalageS: number): string {
  return new Date(maintenantMs + decalageS * 1000).toISOString().slice(0, 16);
}

export const jourDeLHeure = (heure: string): string => heure.slice(0, 10);
export const libelleHeure = (heure: string): string => `${Number(heure.slice(11, 13))} h`;

// Une heure de pluie : de la pluie mesurable (0,5 mm et plus), ou un temps d'averses ou d'orage, ou une forte probabilité avec un peu d'eau
export function heurePluvieuse(h: HeureMeteo): boolean {
  const mm = h.pluieMm ?? 0;
  if (mm >= 0.5) return true;
  const t = tempsDuCode(h.code).temps;
  if ((t === 'orage' || (t === 'pluie' && h.code >= 61)) && mm > 0) return true;
  return (h.pluiePct ?? 0) >= 70 && mm >= 0.1;
}

export type PluieProche = { dansH: number; heure: string; enCours: boolean; orage: boolean };

// Le nombre d'heures entre l'heure courante de la ville et une heure de prévision (les deux sans fuseau, comparées entre elles)
function ecartHeures(depuis: string, jusqua: string): number {
  return Math.round((Date.parse(`${jusqua.slice(0, 13)}:00:00Z`) - Date.parse(`${depuis.slice(0, 13)}:00:00Z`)) / 3_600_000);
}

// La prochaine pluie dans les prochaines heures (6 par défaut), ou null. « enCours » : il pleut déjà à l'heure courante.
export function prochainePluie(heures: HeureMeteo[], maintenantVille: string, horizonH = 6): PluieProche | null {
  for (const h of heures) {
    const dansH = ecartHeures(maintenantVille, h.heure);
    if (dansH < 0 || dansH > horizonH || !heurePluvieuse(h)) continue;
    return { dansH, heure: h.heure, enCours: dansH === 0, orage: tempsDuCode(h.code).temps === 'orage' };
  }
  return null;
}

// Une phrase : « Pluie prévue en ce moment », « Pluie annoncée vers 15 h (dans 2 h) » (une prévision, pas une mesure)
export function phrasePluieProche(p: PluieProche): string {
  const quoi = p.orage ? 'Orage' : 'Pluie';
  if (p.enCours) return p.orage ? 'Orage prévu en ce moment' : 'Pluie prévue en ce moment';
  return `${quoi} annoncé${p.orage ? '' : 'e'} vers ${libelleHeure(p.heure)} (dans ${p.dansH} h)`;
}

export function heureCourante(heures: HeureMeteo[], maintenantVille: string): HeureMeteo | null {
  const courante = maintenantVille.slice(0, 13);
  return heures.find((h) => h.heure.slice(0, 13) === courante) ?? null;
}

export function heuresDuJour(heures: HeureMeteo[], jour: string): HeureMeteo[] {
  return heures.filter((h) => jourDeLHeure(h.heure) === jour);
}

// Quelques repères dans la journée plutôt que 24 lignes : 8 h, 11 h, 14 h, 17 h, 20 h (seulement ceux que la prévision connaît)
export function reperesDuJour(heures: HeureMeteo[], jour: string): HeureMeteo[] {
  const voulues = new Set(['08', '11', '14', '17', '20']);
  return heuresDuJour(heures, jour).filter((h) => voulues.has(h.heure.slice(11, 13)));
}

export type NiveauUV = { niveau: 'faible' | 'modéré' | 'élevé' | 'très élevé' | 'extrême'; conseil: string };

// L'échelle de l'Organisation mondiale de la santé
export function niveauUV(uv: number): NiveauUV {
  if (uv < 3) return { niveau: 'faible', conseil: 'Pas de protection particulière.' };
  if (uv < 6) return { niveau: 'modéré', conseil: 'Crème solaire, lunettes, chapeau aux heures du milieu de journée.' };
  if (uv < 8) return { niveau: 'élevé', conseil: 'Crème solaire, chapeau et ombre entre 11 h et 15 h.' };
  if (uv < 11) return { niveau: 'très élevé', conseil: 'Crème solaire indice 50, chapeau, éviter le plein soleil entre 11 h et 15 h.' };
  return { niveau: 'extrême', conseil: 'Éviter le soleil en milieu de journée ; crème solaire indice 50, chapeau, vêtements couvrants.' };
}

export function uvMaxDuJour(heures: HeureMeteo[], jour: string): number | null {
  const uvs = heuresDuJour(heures, jour).map((h) => h.uv).filter((x): x is number => x !== null);
  return uvs.length > 0 ? Math.max(...uvs) : null;
}

export type ExtremeMaree = { genre: 'haute' | 'basse'; heure: string; niveau: number };

// Les pleines et basses mers d'un jour : les sommets et creux de la courbe horaire (précision d'environ une heure)
export function extremesMaree(points: PointMaree[], jour: string): ExtremeMaree[] {
  const res: ExtremeMaree[] = [];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!;
    if (jourDeLHeure(p.heure) !== jour) continue;
    const avant = points[i - 1]!.niveau;
    const apres = points[i + 1]!.niveau;
    if (p.niveau > avant && p.niveau >= apres) res.push({ genre: 'haute', heure: p.heure, niveau: p.niveau });
    else if (p.niveau < avant && p.niveau <= apres) res.push({ genre: 'basse', heure: p.heure, niveau: p.niveau });
  }
  return res;
}

export type Temps = 'soleil' | 'nuageux' | 'brouillard' | 'pluie' | 'orage' | 'neige';

// Les codes météo internationaux (WMO) utilisés par la source
export function tempsDuCode(code: number): { temps: Temps; libelle: string } {
  if (code === 0) return { temps: 'soleil', libelle: 'Ensoleillé' };
  if (code === 1) return { temps: 'soleil', libelle: 'Plutôt ensoleillé' };
  if (code === 2) return { temps: 'nuageux', libelle: 'Nuageux par moments' };
  if (code === 3) return { temps: 'nuageux', libelle: 'Couvert' };
  if (code === 45 || code === 48) return { temps: 'brouillard', libelle: 'Brouillard' };
  if (code >= 51 && code <= 57) return { temps: 'pluie', libelle: 'Bruine' };
  if (code >= 61 && code <= 67) return { temps: 'pluie', libelle: 'Pluie' };
  if (code >= 71 && code <= 77) return { temps: 'neige', libelle: 'Neige' };
  if (code >= 80 && code <= 82) return { temps: 'pluie', libelle: 'Averses' };
  if (code === 85 || code === 86) return { temps: 'neige', libelle: 'Averses de neige' };
  if (code >= 95 && code <= 99) return { temps: 'orage', libelle: 'Orage' };
  return { temps: 'nuageux', libelle: 'Temps variable' };
}

// De la pluie est annoncée : un temps de pluie, d'averses ou d'orage, ou au moins 60 % de risque de pluie
export function pluieAnnoncee(j: JourMeteo): boolean {
  const t = tempsDuCode(j.code).temps;
  return t === 'pluie' || t === 'orage' || (j.pluiePct !== null && j.pluiePct >= 60);
}

// La prévision se rafraîchit à chaque ouverture si elle a plus de 30 minutes (5G illimitée : la requête ne pèse que quelques Ko)
export const ageMaxMeteoMs = 30 * 60_000;

// La prévision d'un jour pour une étape, si le cache en a une
export function meteoDuJour(cache: CacheMeteo, nomEtape: string | undefined, jour: string): JourMeteo | null {
  if (!nomEtape) return null;
  const p = pointMeteoDeLEtape(nomEtape);
  if (!p) return null;
  return cache[p.cle]?.jours.find((j) => j.jour === jour) ?? null;
}

// Le cache est gardé tel quel dans le téléphone : on le relit avec prudence (un contenu abîmé donne un cache vide)
export function lireCache(texte: string | null): CacheMeteo {
  if (!texte) return {};
  try {
    const brut = JSON.parse(texte) as unknown;
    if (typeof brut !== 'object' || brut === null) return {};
    const res: CacheMeteo = {};
    for (const [cle, v] of Object.entries(brut as Record<string, unknown>)) {
      if (typeof v !== 'object' || v === null) continue;
      const o = v as Record<string, unknown>;
      const jours = lireMeteo({ daily: reconstruire(o.jours) });
      const chargeLe = nombre(o.chargeLe);
      if (!jours || chargeLe === null) continue;
      const ville: MeteoVille = { chargeLe, jours };
      const heures = heuresDuCache(o.heures);
      if (heures.length > 0) ville.heures = heures;
      const decalage = nombre(o.decalageS);
      if (decalage !== null) ville.decalageS = decalage;
      const marees = mareesDuCache(o.marees);
      if (marees.length > 0) ville.marees = marees;
      const air = airDuCache(o.air);
      if (air.length > 0) ville.air = air;
      const vagues = vaguesDuCache(o.vagues);
      if (vagues.length > 0) ville.vagues = vagues;
      res[cle] = ville;
    }
    return res;
  } catch {
    return {};
  }
}

// Les heures et les marées gardées dans le téléphone : on ne garde que ce qui a la bonne forme
function heuresDuCache(brut: unknown): HeureMeteo[] {
  if (!Array.isArray(brut)) return [];
  const res: HeureMeteo[] = [];
  for (const x of brut) {
    if (typeof x !== 'object' || x === null) continue;
    const o = x as Record<string, unknown>;
    const code = nombre(o.code);
    const temp = nombre(o.temp);
    if (typeof o.heure !== 'string' || !HEURE_ISO.test(o.heure) || code === null || temp === null) continue;
    res.push({ heure: o.heure, code, temp, ressenti: nombre(o.ressenti), pluiePct: nombre(o.pluiePct), pluieMm: nombre(o.pluieMm), uv: nombre(o.uv), vent: nombre(o.vent) });
  }
  return res;
}

function mareesDuCache(brut: unknown): PointMaree[] {
  if (!Array.isArray(brut)) return [];
  const res: PointMaree[] = [];
  for (const x of brut) {
    if (typeof x !== 'object' || x === null) continue;
    const o = x as Record<string, unknown>;
    const niveau = nombre(o.niveau);
    if (typeof o.heure === 'string' && HEURE_ISO.test(o.heure) && niveau !== null) res.push({ heure: o.heure, niveau });
  }
  return res;
}

function reconstruire(jours: unknown): Record<string, unknown[]> {
  const l = Array.isArray(jours) ? (jours as Partial<JourMeteo>[]) : [];
  return {
    time: l.map((j) => j.jour),
    weather_code: l.map((j) => j.code),
    temperature_2m_max: l.map((j) => j.tMax),
    temperature_2m_min: l.map((j) => j.tMin),
    precipitation_probability_max: l.map((j) => j.pluiePct ?? null),
  };
}

// Le temps qu'il fait, en une ligne : « Averses · 24° à 31° · pluie 70 % »
export function resumeMeteo(j: JourMeteo): string {
  const t = tempsDuCode(j.code).libelle;
  const pluie = j.pluiePct !== null ? ` · risque de pluie ${Math.round(j.pluiePct)} %` : '';
  return `${t} · ${Math.round(j.tMin)}° à ${Math.round(j.tMax)}°${pluie}`;
}

// Quand de la pluie est annoncée : les lieux à l'abri passent d'abord, puis ceux en partie à l'abri, puis ceux dont la fiche ne dit rien,
// et en dernier les lieux en plein air. Rien n'est masqué ; l'ordre d'origine est gardé à l'intérieur de chaque groupe.
export function abritesDAbord(propositions: Proposition[]): Proposition[] {
  const rang = (p: Proposition): number => (p.lieu.interieur === 'interieur' ? 0 : p.lieu.interieur === 'mixte' ? 1 : p.lieu.interieur === '' ? 2 : 3);
  return propositions.map((p, i) => ({ p, i })).sort((a, b) => rang(a.p) - rang(b.p) || a.i - b.i).map(({ p }) => p);
}
