// Météo des jours à venir : prévision gratuite d'Open-Meteo (open-meteo.com), sans clé ni compte.
// Seules les coordonnées du centre d'une ville sont envoyées (jamais une donnée personnelle ni une date du voyage).
// Une prévision ne va pas au-delà de 16 jours : au-delà, l'app n'affiche rien plutôt que d'inventer.

import type { Proposition } from './lieux.ts';
import { normaliserTexte } from './texte.ts';

export const SOURCE_METEO = { libelle: 'Open-Meteo (open-meteo.com)', lien: 'https://open-meteo.com' };
export const JOURS_DE_PREVISION = 16;

export type JourMeteo = { jour: string; code: number; tMax: number; tMin: number; pluiePct: number | null };
export type MeteoVille = { chargeLe: number; jours: JourMeteo[] };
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
    timezone: 'auto',
    forecast_days: String(JOURS_DE_PREVISION),
  });
  return `https://api.open-meteo.com/v1/forecast?${q.toString()}`;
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

export const ageMaxMeteoMs = 3 * 3_600_000;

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
      if (jours && chargeLe !== null) res[cle] = { chargeLe, jours };
    }
    return res;
  } catch {
    return {};
  }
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
