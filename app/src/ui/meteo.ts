// La météo des prochains jours, gardée dans ce téléphone (pas dans les données du voyage) pour être lisible sans Internet.
// Mise à jour discrète à l'ouverture et au retour dans l'app, au plus toutes les 3 heures et par ville ; la requête est minuscule
// (quelques Ko), donc permise même sans Wi-Fi (voir legerAutorise).

import { useEffect, useState } from 'preact/hooks';
import type { Donnees } from '../data/types.ts';
import { ageMaxMeteoMs, lireCache, lireMeteo, pointMeteoDeLEtape, urlMeteo } from '../lib/meteo.ts';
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

async function charger(cle: string, lat: number, lng: number): Promise<void> {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 10000);
  try {
    const reponse = await fetch(urlMeteo({ lat, lng }), { signal: controle.signal });
    if (!reponse.ok) return;
    const jours = lireMeteo(await reponse.json());
    if (!jours) return;
    cache = { ...cache, [cle]: { chargeLe: Date.now(), jours } };
    enregistrer();
  } catch {
    // pas de connexion : on garde la dernière météo connue
  } finally {
    clearTimeout(minuteur);
  }
}

// Les villes du voyage dont un jour tombe dans les 16 prochains jours, et dont la météo manque ou date de plus de 3 heures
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
    const essaye = maintenant - (dernierEssai.get(p.cle) ?? 0) < 600_000;
    if (!recent && !essaye) aFaire.set(p.cle, p);
  }
  for (const [cle] of aFaire) dernierEssai.set(cle, maintenant);
  await Promise.all([...aFaire].map(([cle, p]) => charger(cle, p.lat, p.lng)));
}
