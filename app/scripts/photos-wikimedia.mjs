// Choisit, pour quelques lieux célèbres, la photo principale de leur article Wikipédia, à condition qu'elle ait une licence libre
// (CC0, domaine public, CC BY, CC BY-SA) sur Wikimedia Commons, et écrit src/data/photos.json avec l'auteur et la licence.
// Utilisation (à la main, quand on veut ajouter ou rafraîchir des photos) : node scripts/photos-wikimedia.mjs
// Le résultat doit être regardé à l'œil avant d'être gardé : une photo peut être libre mais ne pas montrer le bon endroit.

import { writeFileSync } from 'node:fs';
import { adressePhotoValide, licenceLibre, nettoyerAuteur } from '../src/lib/photos.ts';

// identifiant du lieu dans l'app → titre de l'article Wikipédia (anglais)
const ARTICLES = {
  'bkk-grand-palace': 'Grand Palace',
  'bkk-wat-pho': 'Wat Pho',
  'bkk-wat-arun': 'Wat Arun',
  'bkk-chatuchak': 'Chatuchak Weekend Market',
  'bkk-jim-thompson-house': 'Jim Thompson House',
  'bkk-wat-saket': 'Wat Saket',
  'bkk-erawan-shrine': 'Erawan Shrine',
  'bkk-wat-benchamabophit': 'Wat Benchamabophit',
  'bkk-wat-traimit': 'Wat Traimit',
  'bkk-lumpini-park': 'Lumphini Park',
  'bkk-khaosan': 'Khaosan Road',
  'bkk-yaowarat': 'Yaowarat Road',
  'bkk-iconsiam': 'Iconsiam',
  'bkk-mahanakhon-skywalk': 'King Power Mahanakhon',
  'bkk-wat-suthat-balancoire-geante': 'Wat Suthat',
  'bkk-loha-prasat': 'Loha Prasat',
  'bkk-museum-siam': 'Museum Siam',
  'bkk-asiatique': 'Asiatique The Riverfront',
  'bkk-safari-world': 'Safari World',
  'pat-sanctuary-of-truth': 'Sanctuary of Truth',
  'pat-big-buddha': 'Wat Phra Yai',
  'pat-nong-nooch': 'Nong Nooch Tropical Garden',
  'pat-koh-larn': 'Ko Lan',
  'pat-mini-siam': 'Mini Siam',
  'pat-walking-street': 'Walking Street, Pattaya',
  'krb-railay-beach': 'Railay Beach',
  'krb-phra-nang-beach': 'Phra Nang Cave Beach',
  'krb-tiger-cave-temple': 'Tiger Cave Temple',
  'krb-hong-islands': 'Hong Islands',
  'krb-ao-nang-beach': 'Ao Nang',
  'dxb-burj-khalifa': 'Burj Khalifa',
  'dxb-dubai-frame': 'Dubai Frame',
  'dxb-fountain': 'The Dubai Fountain',
  'dxb-miracle-garden': 'Dubai Miracle Garden',
  'dxb-museum-future': 'Museum of the Future',
  'dxb-gold-souk': 'Gold Souk',
  'dxb-spice-souk': 'Spice Souk',
  'dxb-al-fahidi': 'Al Fahidi Historical Neighbourhood',
  'dxb-mosquee-de-jumeirah': 'Jumeirah Mosque',
  'dxb-global-village': 'Global Village (Dubai)',
  'dxb-ski-dubai': 'Ski Dubai',
  'dxb-etihad-museum': 'Etihad Museum',
  'dxb-ras-al-khor-flamants': 'Ras Al Khor Wildlife Sanctuary',
  'auh-grande-mosquee-sheikh-zayed': 'Sheikh Zayed Grand Mosque',
  'auh-qasr-al-watan': 'Qasr Al Watan',
  'auh-ferrari-world': 'Ferrari World',
  'auh-warner-bros-world': 'Warner Bros. World Abu Dhabi',
  'auh-yas-waterworld': 'Yas Waterworld',
  'auh-seaworld-abu-dhabi': 'SeaWorld Abu Dhabi',
};

// Écartées après avoir regardé les images : libres, mais qui ne montrent pas bien l'endroit (logo, photo floue, intérieur d'une salle de spectacle…)
const ECARTEES = new Set(['bkk-mahanakhon-skywalk', 'bkk-safari-world', 'dxb-ski-dubai', 'bkk-iconsiam']);

const UA = 'photo-licence-check/1.0 (personal script, a handful of requests)';

// Une requête à l'API de Wikimedia, avec une seule tentative de plus si le serveur demande d'attendre
async function api(base, params, essai = 0) {
  const url = `${base}?${new URLSearchParams({ format: 'json', formatversion: '2', origin: '*', ...params })}`;
  const r = await fetch(url, { headers: { 'user-agent': UA } });
  if (r.status === 429 && essai < 3) {
    const attente = Number(r.headers.get('retry-after')) || 30;
    console.log(`  (Wikimedia demande d'attendre ${attente} s)`);
    await new Promise((res) => setTimeout(res, attente * 1000));
    return api(base, params, essai + 1);
  }
  if (!r.ok) throw new Error(`${r.status} ${base}`);
  return r.json();
}

// Toutes les pages d'un coup (50 titres au plus par requête) : peu de requêtes, comme le demande Wikimedia.
// Les titres peuvent être renommés ou redirigés : on suit « normalized » puis « redirects » pour retrouver la page de chaque titre demandé.
function pagesParTitre(reponse, demandes) {
  const suivre = (t, liste) => liste?.find((x) => x.from === t)?.to ?? t;
  const parTitre = new Map((reponse.query?.pages ?? []).map((p) => [p.title, p]));
  return new Map(demandes.map((t) => [t, parTitre.get(suivre(suivre(t, reponse.query?.normalized), reponse.query?.redirects))]));
}

const ids = Object.keys(ARTICLES);
const wiki = await api('https://en.wikipedia.org/w/api.php', { action: 'query', titles: Object.values(ARTICLES).join('|'), prop: 'pageimages', piprop: 'name', redirects: '1' });
const pagesWiki = pagesParTitre(wiki, Object.values(ARTICLES));

const fichiers = ids.map((id) => pagesWiki.get(ARTICLES[id])?.pageimage).filter(Boolean);
await new Promise((r) => setTimeout(r, 3000));
const commons = await api('https://commons.wikimedia.org/w/api.php', {
  action: 'query', titles: fichiers.map((f) => `File:${f}`).join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '960',
});
const pagesCommons = pagesParTitre(commons, fichiers.map((f) => `File:${f}`));

const resultats = {};
const refus = [];
for (const id of ids) {
  if (ECARTEES.has(id)) continue;
  const titre = ARTICLES[id];
  const fichier = pagesWiki.get(titre)?.pageimage;
  if (!fichier) { refus.push(`${id} : pas d'image principale`); continue; }
  const info = pagesCommons.get(`File:${fichier}`)?.imageinfo?.[0];
  if (!info) { refus.push(`${id} : fichier introuvable sur Commons (${fichier})`); continue; }
  const meta = info.extmetadata ?? {};
  const licence = meta.LicenseShortName?.value ?? '';
  const auteur = nettoyerAuteur(meta.Artist?.value ?? '');
  if (!licenceLibre(licence)) { refus.push(`${id} : licence non retenue « ${licence} » (${fichier})`); continue; }
  if (!auteur) { refus.push(`${id} : auteur inconnu (${fichier})`); continue; }
  if (!/^image\/(jpeg|png|webp)$/.test(info.mime ?? '')) { refus.push(`${id} : format ${info.mime} (${fichier})`); continue; }
  // Une image plus petite que 960 px n'a pas de miniature : on prend l'originale
  const url = (info.thumburl ?? info.url ?? '').split('?')[0];
  if (!adressePhotoValide(url)) { refus.push(`${id} : adresse inattendue (${fichier})`); continue; }
  resultats[id] = {
    url,
    largeur: info.thumbwidth ?? info.width,
    hauteur: info.thumbheight ?? info.height,
    fichier: `File:${fichier}`,
    pageUrl: info.descriptionurl,
    auteur,
    licence,
    licenceUrl: meta.LicenseUrl?.value ?? '',
    article: titre,
  };
  console.log(`OK  ${id} : ${licence} — ${auteur}`);
}

const sortie = { format: 'photos-lieux', version: 1, photos: resultats };
writeFileSync(new URL('../src/data/photos.json', import.meta.url), `${JSON.stringify(sortie, null, 2)}\n`);
console.log(`\n${Object.keys(resultats).length} photos gardées, ${refus.length} refusées :`);
for (const r of refus) console.log(`  - ${r}`);
