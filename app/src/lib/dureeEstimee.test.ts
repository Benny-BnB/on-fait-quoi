// Tests de la durée estimée. Données FICTIVES.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Categorie, Lieu } from '../data/types.ts';
import { CATEGORIES } from '../data/types.ts';
import { DUREE_HABITUELLE, dureeEstimee, libelleDureeEstimee } from './dureeEstimee.ts';

const lieu = (categories: Categorie[], duree: Lieu['duree'] = null): Lieu => ({
  id: 'x', nom: 'Lieu X', zone: 'Ville C', fuseau: 'Asia/Bangkok', quartier: '', adresse: '', gps: null, categories, etiquettes: [], incontournable: null, description: '', duree, prix: null,
  horaires: null, reservation: null, tenue: null, interieur: '', public: null, attention: [], acces: [], lienOfficiel: '', verifieLe: '', notes: '',
});

test('chaque catégorie a une durée habituelle cohérente', () => {
  for (const c of CATEGORIES) {
    const d = DUREE_HABITUELLE[c];
    assert.ok(d.minMin > 0 && d.maxMin >= d.minMin, c);
  }
});

test("une durée publiée n'est jamais remplacée par une estimation", () => {
  const publiee = { minMin: 45, maxMin: 45, estimee: false, base: '', source: { lien: 'https://exemple.test', libelle: 'Site', consulteLe: '2027-01-01', officielle: true } };
  assert.equal(dureeEstimee(lieu(['culture'], publiee)), null);
});

test("sans durée publiée : une estimation fondée sur la première catégorie, toujours dite « estimée »", () => {
  const d = dureeEstimee(lieu(['nourriture', 'culture']));
  assert.ok(d);
  assert.equal(d.minMin, DUREE_HABITUELLE.nourriture.minMin);
  assert.match(d.base, /estimée par l'app/);
  assert.match(d.base, /pas une durée publiée/);
  assert.match(libelleDureeEstimee(d), /^≈ 1 h à 2 h$/);
});

test('sans catégorie, pas d\'estimation inventée', () => {
  assert.equal(dureeEstimee(lieu([])), null);
});
