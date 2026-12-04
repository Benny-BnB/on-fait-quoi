// Air et mer du jour : qualité de l'air (Open-Meteo Air Quality, indice « US AQI » de l'agence américaine de l'environnement, l'EPA)
// et hauteur des vagues (Open-Meteo Marine). Seules les coordonnées du centre d'une ville sont envoyées, comme pour la météo.
// Ce sont des prévisions de modèle, indicatives. L'app ne fixe aucun seuil de baignade : pour la mer, les drapeaux de la plage
// et les consignes du sauveteur ou du batelier priment toujours. Rien n'est inventé : sans donnée, rien ne s'affiche.

export const SOURCE_AIR = { libelle: 'Open-Meteo Air Quality (open-meteo.com)', lien: 'https://open-meteo.com/en/docs/air-quality-api' };
export const SOURCE_AQI = { libelle: 'Échelle AQI de l\'EPA (airnow.gov)', lien: 'https://www.airnow.gov/aqi/aqi-basics/' };
export const SOURCE_VAGUES = { libelle: 'Open-Meteo Marine (open-meteo.com)', lien: 'https://open-meteo.com/en/docs/marine-weather-api' };

// Les villes au bord de la mer pour lesquelles la source donne des vagues (Bangkok : aucune donnée, donc rien)
export const VILLES_A_VAGUES = ['railay', 'krabi', 'pattaya', 'abou-dabi', 'dubai'];

// Un point de qualité de l'air (heure locale de la ville) : indice US AQI et particules fines PM2,5 (µg/m³)
export type PointAir = { heure: string; usAqi: number | null; pm25: number | null };
// La hauteur des vagues à une heure, en mètres
export type PointVague = { heure: string; hauteur: number };

const nombre = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const HEURE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function urlAir(p: { lat: number; lng: number }): string {
  const q = new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lng), hourly: 'pm2_5,us_aqi', timezone: 'auto', forecast_days: '3' });
  return `https://air-quality-api.open-meteo.com/v1/air-quality?${q.toString()}`;
}

export function urlVagues(p: { lat: number; lng: number }): string {
  const q = new URLSearchParams({ latitude: String(p.lat), longitude: String(p.lng), hourly: 'wave_height', timezone: 'auto', forecast_days: '3' });
  return `https://marine-api.open-meteo.com/v1/marine?${q.toString()}`;
}

function serieHoraire(brut: unknown): Record<string, unknown> | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const hourly = (brut as Record<string, unknown>).hourly;
  if (typeof hourly !== 'object' || hourly === null) return null;
  const h = hourly as Record<string, unknown>;
  return Array.isArray(h.time) ? h : null;
}

// La réponse de la source : une heure sans aucun indice est écartée, jamais complétée
export function lireAir(brut: unknown): PointAir[] {
  const h = serieHoraire(brut);
  if (!h) return [];
  const aqi = Array.isArray(h.us_aqi) ? (h.us_aqi as unknown[]) : [];
  const pm = Array.isArray(h.pm2_5) ? (h.pm2_5 as unknown[]) : [];
  const res: PointAir[] = [];
  (h.time as unknown[]).forEach((t, i) => {
    const usAqi = nombre(aqi[i]);
    const pm25 = nombre(pm[i]);
    if (typeof t === 'string' && HEURE_ISO.test(t) && (usAqi !== null || pm25 !== null)) res.push({ heure: t, usAqi, pm25 });
  });
  return res;
}

export function lireVagues(brut: unknown): PointVague[] {
  const h = serieHoraire(brut);
  if (!h || !Array.isArray(h.wave_height)) return [];
  const res: PointVague[] = [];
  (h.time as unknown[]).forEach((t, i) => {
    const hauteur = nombre((h.wave_height as unknown[])[i]);
    if (typeof t === 'string' && HEURE_ISO.test(t) && hauteur !== null && hauteur >= 0) res.push({ heure: t, hauteur });
  });
  return res;
}

// Ce qui est gardé dans le téléphone est relu avec prudence (mêmes règles que la lecture de la source)
export function airDuCache(brut: unknown): PointAir[] {
  if (!Array.isArray(brut)) return [];
  const res: PointAir[] = [];
  for (const x of brut) {
    if (typeof x !== 'object' || x === null) continue;
    const o = x as Record<string, unknown>;
    const usAqi = nombre(o.usAqi);
    const pm25 = nombre(o.pm25);
    if (typeof o.heure === 'string' && HEURE_ISO.test(o.heure) && (usAqi !== null || pm25 !== null)) res.push({ heure: o.heure, usAqi, pm25 });
  }
  return res;
}

export function vaguesDuCache(brut: unknown): PointVague[] {
  if (!Array.isArray(brut)) return [];
  const res: PointVague[] = [];
  for (const x of brut) {
    if (typeof x !== 'object' || x === null) continue;
    const o = x as Record<string, unknown>;
    const hauteur = nombre(o.hauteur);
    if (typeof o.heure === 'string' && HEURE_ISO.test(o.heure) && hauteur !== null && hauteur >= 0) res.push({ heure: o.heure, hauteur });
  }
  return res;
}

// ---------- L'échelle de l'EPA (airnow.gov/aqi/aqi-basics) ----------

export type CategorieAir = { rang: 0 | 1 | 2 | 3 | 4 | 5; libelle: string; description: string };

export function categorieAir(aqi: number): CategorieAir {
  if (aqi <= 50) return { rang: 0, libelle: 'Bon', description: "L'air est satisfaisant : peu ou pas de risque." };
  if (aqi <= 100) return { rang: 1, libelle: 'Modéré', description: "Air acceptable. Un risque est possible pour les personnes particulièrement sensibles à la pollution." };
  if (aqi <= 150) return { rang: 2, libelle: 'Mauvais pour les personnes sensibles', description: 'Les personnes sensibles peuvent ressentir des effets sur la santé ; le grand public est moins touché.' };
  if (aqi <= 200) return { rang: 3, libelle: 'Mauvais', description: 'Une partie du grand public peut ressentir des effets ; les personnes sensibles, des effets plus sérieux.' };
  if (aqi <= 300) return { rang: 4, libelle: 'Très mauvais', description: 'Alerte santé : le risque augmente pour tout le monde.' };
  return { rang: 5, libelle: 'Dangereux', description: "Alerte sanitaire, situation d'urgence : tout le monde est plus susceptible d'être touché." };
}

// À partir de ce rang (« mauvais pour les personnes sensibles », 101 et plus), l'air est signalé comme alerte
export const RANG_ALERTE_AIR = 2;

const heureDuJour = (heure: string): number => Number(heure.slice(11, 13));
const duJour = <T extends { heure: string }>(points: T[], jour: string, de: number, a: number): T[] =>
  points.filter((p) => p.heure.slice(0, 10) === jour && heureDuJour(p.heure) >= de && heureDuJour(p.heure) <= a);

export type AirDuJour = { max: number; heureMax: string; meilleur: number; heureMeilleur: string; categorie: CategorieAir; pm25Max: number | null };

// La qualité de l'air dans la journée (de 7 h à 22 h, heure de la ville) : le pire moment et le meilleur
export function airDuJour(points: PointAir[], jour: string): AirDuJour | null {
  const heures = duJour(points, jour, 7, 22).filter((p): p is PointAir & { usAqi: number } => p.usAqi !== null);
  if (heures.length < 4) return null;
  const pire = heures.reduce((a, b) => (b.usAqi > a.usAqi ? b : a));
  const meilleur = heures.reduce((a, b) => (b.usAqi < a.usAqi ? b : a));
  const pms = duJour(points, jour, 7, 22).map((p) => p.pm25).filter((x): x is number => x !== null);
  return {
    max: Math.round(pire.usAqi),
    heureMax: pire.heure,
    meilleur: Math.round(meilleur.usAqi),
    heureMeilleur: meilleur.heure,
    categorie: categorieAir(pire.usAqi),
    pm25Max: pms.length > 0 ? Math.round(Math.max(...pms)) : null,
  };
}

export type VaguesDuJour = { min: number; max: number; heureMax: string };

// La hauteur des vagues dans la journée (de 7 h à 19 h, heure de la ville), en mètres
export function vaguesDuJour(points: PointVague[], jour: string): VaguesDuJour | null {
  const heures = duJour(points, jour, 7, 19);
  if (heures.length < 4) return null;
  const haut = heures.reduce((a, b) => (b.hauteur > a.hauteur ? b : a));
  return { min: Math.min(...heures.map((p) => p.hauteur)), max: haut.hauteur, heureMax: haut.heure };
}

// « 0,6 m » (virgule des décimales, un chiffre après la virgule)
export const formaterMetres = (m: number): string => `${(Math.round(m * 10) / 10).toFixed(1).replace('.', ',')} m`;

export const phraseVagues = (v: VaguesDuJour): string => {
  const a = formaterMetres(v.min);
  const b = formaterMetres(v.max);
  if (b === '0,0 m') return 'Vagues de moins de 0,1 m';
  if (a === b) return `Vagues d'environ ${b}`;
  // Une plage qui commencerait à « 0,0 m » se lit mal : on donne seulement le haut
  if (a === '0,0 m') return `Vagues de ${b} au plus`;
  return `Vagues de ${a} à ${b}`;
};
