// Relit la date de mise à jour des pages « conseils aux voyageurs » du SPF Affaires étrangères et l'écrit dans un fichier JSON.
// Utilisation : node scripts/veille-spf.mjs dist/veille.json
// Ne fait jamais échouer la fabrication du site : une page injoignable donne simplement « misAJourLe: null ».

import { writeFileSync } from 'node:fs';
import { PAGES_VEILLE, extraireDateMiseAJour } from '../src/lib/veille.ts';

const sortie = process.argv[2] ?? 'dist/veille.json';

async function lire(url) {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 25_000);
  try {
    const reponse = await fetch(url, { signal: controle.signal, headers: { 'user-agent': 'veille-conseils-voyageurs (GitHub Actions)', 'accept-language': 'fr' } });
    if (!reponse.ok) return { ok: false, date: null };
    return { ok: true, date: extraireDateMiseAJour(await reponse.text()) };
  } catch {
    return { ok: false, date: null };
  } finally {
    clearTimeout(minuteur);
  }
}

const pages = [];
for (const page of PAGES_VEILLE) {
  const r = await lire(page.url);
  console.log(`${page.id} : ${r.date ?? (r.ok ? 'page lue, date introuvable' : 'page injoignable')}`);
  pages.push({ id: page.id, misAJourLe: r.date });
}

writeFileSync(sortie, `${JSON.stringify({ version: 1, genereLe: new Date().toISOString(), pages }, null, 1)}\n`);
console.log(`Écrit : ${sortie}`);
