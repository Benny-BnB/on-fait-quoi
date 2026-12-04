// Tests des photos de lieux : licences libres, auteur, adresses. Le fichier photos.json est contrôlé en entier.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { adressePhotoValide, licenceLibre, lirePhotos, nettoyerAuteur } from './photos.ts';

const DOSSIER_LIEUX = new URL('../data/lieux/', import.meta.url);
const brut: unknown = JSON.parse(readFileSync(new URL('../data/photos.json', import.meta.url), 'utf8'));

test('seules les licences libres sont acceptées : CC0, domaine public, CC BY, CC BY-SA', () => {
  for (const ok of ['CC BY-SA 4.0', 'CC BY-SA 3.0', 'CC BY 2.0', 'CC BY 4.0', 'CC BY 2.5', 'CC0', 'CC0 1.0', 'Public domain', 'CC BY-SA 2.0 de', 'CC-BY-SA-3.0']) {
    assert.equal(licenceLibre(ok), true, ok);
  }
  for (const non of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'CC BY-NC-SA 3.0', 'GFDL', 'Copyrighted free use', 'Fair use', 'All rights reserved', '', 'CC BY-SA 4.0 (non commercial)']) {
    assert.equal(licenceLibre(non), false, non);
  }
});

test('l\'auteur donné par Commons est nettoyé du HTML ; un texte interminable est refusé', () => {
  assert.equal(nettoyerAuteur('<a href="//commons.wikimedia.org/wiki/User:X" title="User:X">Jean Test</a>'), 'Jean Test');
  assert.equal(nettoyerAuteur('Marie &amp; Paul'), 'Marie & Paul');
  assert.equal(nettoyerAuteur('This Photo was taken by Jean Test . Feel free to use any of my images, please mention me.'), 'Jean Test');
  assert.equal(nettoyerAuteur('x'.repeat(200)), '');
  assert.equal(nettoyerAuteur(''), '');
});

test('seules les adresses d\'images de Wikimedia sont acceptées', () => {
  assert.equal(adressePhotoValide('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/X.jpg/960px-X.jpg'), true);
  assert.equal(adressePhotoValide('https://upload.wikimedia.org/wikipedia/commons/a/a1/X.jpg'), true);
  assert.equal(adressePhotoValide('https://exemple.org/x.jpg'), false);
  assert.equal(adressePhotoValide('http://upload.wikimedia.org/x.jpg'), false);
});

test('une entrée incomplète, d\'un autre site ou sous une licence non libre est écartée à la lecture', () => {
  const bonne = { url: 'https://thumb.wikimedia.org/a.jpg', largeur: 960, hauteur: 640, fichier: 'File:A.jpg', pageUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg', auteur: 'Jean Test', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0', article: 'A' };
  const lu = lirePhotos({ photos: { ok: bonne, sansAuteur: { ...bonne, auteur: '' }, ailleurs: { ...bonne, url: 'https://exemple.org/a.jpg' }, nc: { ...bonne, licence: 'CC BY-NC 4.0' }, nul: null } });
  assert.deepEqual(Object.keys(lu), ['ok']);
  assert.deepEqual(lirePhotos(null), {});
  assert.deepEqual(lirePhotos({ photos: 3 }), {});
});

test('photos.json : chaque photo est lisible, a un auteur et une licence libre, et concerne un lieu qui existe', () => {
  const lieux = new Set<string>();
  for (const nom of readdirSync(DOSSIER_LIEUX).filter((n) => n.endsWith('.json'))) {
    const f = JSON.parse(readFileSync(new URL(nom, DOSSIER_LIEUX), 'utf8')) as { lieux: { id: string }[] };
    for (const l of f.lieux) lieux.add(l.id);
  }
  const fichier = brut as { photos: Record<string, unknown> };
  const lues = lirePhotos(brut);
  const ids = Object.keys(fichier.photos);
  assert.ok(ids.length >= 20, 'au moins une vingtaine de photos');
  assert.deepEqual(Object.keys(lues).sort(), ids.sort(), 'aucune entrée du fichier n\'est écartée à la lecture');
  for (const id of ids) {
    assert.ok(lieux.has(id), `${id} : ce lieu n'existe pas`);
    const p = lues[id]!;
    assert.ok(p.auteur.length > 0 && p.auteur.length <= 70, `${id} : auteur`);
    assert.ok(p.largeur > 0 && p.hauteur > 0, `${id} : dimensions`);
    assert.ok(!p.url.includes('?'), `${id} : adresse sans paramètres de suivi`);
    assert.match(p.pageUrl, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, id);
  }
});
