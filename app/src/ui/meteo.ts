// La météo des prochains jours (et des 48 prochaines heures), gardée dans ce téléphone (pas dans les données du voyage) pour être lisible
// sans Internet. Mise à jour discrète à l'ouverture et au retour dans l'app, quand elle a plus de 30 minutes, par ville ; la requête est
// minuscule (quelques Ko), donc permise même sans Wi-Fi (voir legerAutorise). Pour Krabi et Railay, les marées sont chargées en même temps.

import { useEffect, useState } from 'preact/hooks';
import type { Donnees } from '../data/types.ts';
import { VILLES_A_VAGUES, lireAir, lireVagues, urlAir, urlVagues } from '../lib/airmer.ts';
import { VILLES_A_MAREE, ageMaxMeteoMs, lireCache, lireMarees, lireReponseMeteo, pointMeteoDeLEtape, urlMarees, urlMeteo } from '../lib/meteo.ts';
import type { CacheMeteo } from '../lib/meteo.ts';
import { legerAutorise, reseauActuel } from '../lib/reseau.ts';
import { ajouterJours } from '../lib/sejour.ts';
import { aujourdhuiIso } from '../lib/temps.ts';

const CLE = 'on-fait-quoi:meteo';

function lireStockage(): CacheMeteo {
  try {
    return lireCache(window.localStorage.getItem(CLE));
  } catch {
    return {};
  }
}

let cache: CacheMeteo = lireStockage();
const ecouteurs = new Set<() => void>();
const dernierEssai = new Map<string, number>();

function enregistrer(): void {
  try {
    window.localStorage.setItem(CLE, JSON.stringify(cache));
  } catch {
    // sans importance : la météo sera simplement rechargée
  }
  ecouteurs.forEach((f) => f());
}

export function useMeteo(): CacheMeteo {
  const [, maj] = useState(0);
  useEffect(() => {
    const f = () => maj((n) => n + 1);
    ecouteurs.add(f);
    return () => {
      ecouteurs.delete(f);
    };
  }, []);
  return cache;
}

// Une petite requête JSON, avec un délai maximum ; null si elle échoue (pas de connexion, erreur de la source)
async function chargerJson(url: string): Promise<unknown> {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 10000);
  try {
    const reponse = await fetch(url, { signal: controle.signal });
    return reponse.ok ? ((await reponse.json()) as unknown) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(minuteur);
  }
}

async function charger(cle: string, lat: number, lng: number): Promise<void> {
  const point = { lat, lng };
  const [prevision, maree, air, vagues] = await Promise.all([
    chargerJson(urlMeteo(point)),
    VILLES_A_MAREE.includes(cle) ? chargerJson(urlMarees(point)) : Promise.resolve(null),
    chargerJson(urlAir(point)),
    VILLES_A_VAGUES.includes(cle) ? chargerJson(urlVagues(point)) : Promise.resolve(null),
  ]);
  const tout = prevision ? lireReponseMeteo(prevision) : null;
  if (!tout) return; // pas de connexion : on garde la dernière météo connue
  const marees = maree ? lireMarees(maree) : [];
  const pointsAir = air ? lireAir(air) : [];
  const pointsVagues = vagues ? lireVagues(vagues) : [];
  const avant = cache[cle];
  cache = {
    ...cache,
    [cle]: {
      chargeLe: Date.now(),
      jours: tout.jours,
      ...(tout.heures.length > 0 ? { heures: tout.heures } : {}),
      ...(tout.decalageS !== null ? { decalageS: tout.decalageS } : {}),
      // Une source qui ne répond pas ne fait pas perdre ce qui était déjà connu
      ...(marees.length > 0 ? { marees } : avant?.marees ? { marees: avant.marees } : {}),
      ...(pointsAir.length > 0 ? { air: pointsAir } : avant?.air ? { air: avant.air } : {}),
      ...(pointsVagues.length > 0 ? { vagues: pointsVagues } : avant?.vagues ? { vagues: avant.vagues } : {}),
    },
  };
  enregistrer();
}

// Les villes du voyage dont un jour tombe dans les 16 prochains jours, et dont la météo manque ou date de plus de 30 minutes
export async function actualiserMeteoSiBesoin(d: Donnees): Promise<void> {
  if (!legerAutorise(reseauActuel())) return;
  const aujourdhui = aujourdhuiIso();
  const limite = ajouterJours(aujourdhui, 15);
  const maintenant = Date.now();
  const aFaire = new Map<string, { lat: number; lng: number }>();
  for (const e of d.etapes) {
    if (e.fin < aujourdhui || e.debut > limite) continue;
    const p = pointMeteoDeLEtape(e.nom);
    if (!p) continue;
    const recent = cache[p.cle] && maintenant - cache[p.cle]!.chargeLe < ageMaxMeteoMs;
    const essaye = maintenant - (dernierEssai.get(p.cle) ?? 0) < 300_000;
    if (!recent && !essaye) aFaire.set(p.cle, p);
  }
  for (const [cle] of aFaire) dernierEssai.set(cle, maintenant);
  await Promise.all([...aFaire].map(([cle, p]) => charger(cle, p.lat, p.lng)));
}
