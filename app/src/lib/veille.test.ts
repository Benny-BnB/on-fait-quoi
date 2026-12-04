// Tests de la veille des avis officiels. Pages et dates fictives ou publiques ; aucune donnée personnelle.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES_VEILLE, extraireDateMiseAJour, lireFichierVeille, nouveautes } from './veille.ts';
import type { FichierVeille } from './veille.ts';

test('la date de mise à jour est celle du premier élément <time> de la page', () => {
  const html = '<html><body><p>x</p><time datetime="2030-05-17T12:00:00Z" class="datetime">17 mai 2030</time><time datetime="2020-01-01T00:00:00Z">1</time></body></html>';
  assert.equal(extraireDateMiseAJour(html), '2030-05-17');
  assert.equal(extraireDateMiseAJour('<time class="d" datetime="2030-05-17">x</time>'), '2030-05-17');
  assert.equal(extraireDateMiseAJour('<p>pas de date</p>'), null);
  assert.equal(extraireDateMiseAJour('<time datetime="pas une date">x</time>'), null);
  assert.equal(extraireDateMiseAJour('<time datetime="2030-13-45T00:00:00Z">x</time>'), null);
  assert.equal(extraireDateMiseAJour(''), null);
});

test('chaque page surveillée a un identifiant unique, une adresse du SPF et une date connue valable', () => {
  assert.equal(new Set(PAGES_VEILLE.map((p) => p.id)).size, PAGES_VEILLE.length);
  for (const p of PAGES_VEILLE) {
    assert.ok(p.url.startsWith('https://diplomatie.belgium.be/fr/pays/'), p.id);
    assert.match(p.connuLe, /^\d{4}-\d{2}-\d{2}$/, p.id);
  }
  assert.ok(PAGES_VEILLE.some((p) => p.pays === 'thailande') && PAGES_VEILLE.some((p) => p.pays === 'emirats'));
});

test('le fichier se relit avec prudence : un contenu inattendu (ou la page d\'accueil) donne null', () => {
  assert.equal(lireFichierVeille(null), null);
  assert.equal(lireFichierVeille('<html>'), null);
  assert.equal(lireFichierVeille({ version: 2, genereLe: 'x', pages: [] }), null);
  const f = lireFichierVeille({ version: 1, genereLe: '2030-01-01T00:00:00Z', pages: [{ id: 'a', misAJourLe: '2030-01-01' }, { id: 'b', misAJourLe: 'oups' }, 4, { misAJourLe: '2030-01-01' }] });
  assert.deepEqual(f?.pages, [{ id: 'a', misAJourLe: '2030-01-01' }, { id: 'b', misAJourLe: null }]);
});

const fichier = (datePage: string | null): FichierVeille => ({ version: 1, genereLe: '2030-01-01T00:00:00Z', pages: PAGES_VEILLE.map((p) => ({ id: p.id, misAJourLe: datePage })) });

test('avis seulement quand une page est plus récente que celle sur laquelle les fiches ont été relues', () => {
  assert.deepEqual(nouveautes(null), []);
  assert.deepEqual(nouveautes(fichier(null)), [], 'page illisible : pas d\'alerte');
  const identiques = fichier('2000-01-01');
  assert.deepEqual(nouveautes(identiques), []);
  const th = PAGES_VEILLE.find((p) => p.pays === 'thailande')!;
  const f: FichierVeille = { ...fichier('2000-01-01'), pages: PAGES_VEILLE.map((p) => ({ id: p.id, misAJourLe: p.id === th.id ? '2999-12-31' : p.connuLe })) };
  const n = nouveautes(f);
  assert.equal(n.length, 1);
  assert.equal(n[0]?.page.id, th.id);
  assert.equal(n[0]?.misAJourLe, '2999-12-31');
  // même date que celle des fiches : rien
  assert.deepEqual(nouveautes({ ...f, pages: PAGES_VEILLE.map((p) => ({ id: p.id, misAJourLe: p.connuLe })) }), []);
});

test('une page déjà relue sur ce téléphone ne ré-alerte pas, sauf nouvelle mise à jour', () => {
  const th = PAGES_VEILLE.find((p) => p.pays === 'thailande')!;
  const f: FichierVeille = { version: 1, genereLe: 'x', pages: [{ id: th.id, misAJourLe: '2999-06-01' }] };
  assert.equal(nouveautes(f).length, 1);
  assert.equal(nouveautes(f, { [th.id]: '2999-06-01' }).length, 0);
  assert.equal(nouveautes(f, { [th.id]: '2999-05-01' }).length, 1);
  assert.equal(nouveautes({ ...f, pages: [{ id: th.id, misAJourLe: '2999-07-01' }] }, { [th.id]: '2999-06-01' }).length, 1);
});
