import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  RANG_ALERTE_AIR,
  VILLES_A_VAGUES,
  airDuCache,
  airDuJour,
  categorieAir,
  formaterMetres,
  lireAir,
  lireVagues,
  phraseVagues,
  urlAir,
  urlVagues,
  vaguesDuCache,
  vaguesDuJour,
} from './airmer.ts';
import type { PointAir, PointVague } from './airmer.ts';
import { lireCache } from './meteo.ts';

const heures = (jour: string): string[] => Array.from({ length: 24 }, (_, h) => `${jour}T${String(h).padStart(2, '0')}:00`);

test("l'échelle de l'EPA : les limites des six catégories", () => {
  assert.equal(categorieAir(0).rang, 0);
  assert.equal(categorieAir(50).libelle, 'Bon');
  assert.equal(categorieAir(51).libelle, 'Modéré');
  assert.equal(categorieAir(100).libelle, 'Modéré');
  assert.equal(categorieAir(101).libelle, 'Mauvais pour les personnes sensibles');
  assert.equal(categorieAir(150).rang, 2);
  assert.equal(categorieAir(151).libelle, 'Mauvais');
  assert.equal(categorieAir(200).rang, 3);
  assert.equal(categorieAir(201).libelle, 'Très mauvais');
  assert.equal(categorieAir(300).rang, 4);
  assert.equal(categorieAir(301).libelle, 'Dangereux');
  assert.equal(RANG_ALERTE_AIR, 2);
});

test('les adresses envoient seulement des coordonnées', () => {
  const a = urlAir({ lat: 1.5, lng: 2.5 });
  assert.match(a, /^https:\/\/air-quality-api\.open-meteo\.com\/v1\/air-quality\?/);
  assert.match(a, /latitude=1\.5/);
  assert.match(a, /hourly=pm2_5%2Cus_aqi/);
  const v = urlVagues({ lat: 1.5, lng: 2.5 });
  assert.match(v, /^https:\/\/marine-api\.open-meteo\.com\/v1\/marine\?/);
  assert.match(v, /hourly=wave_height/);
  assert.doesNotMatch(a + v, /date|nom|email/i);
});

test("lecture de l'air : les heures sans aucun indice sont écartées", () => {
  const brut = { hourly: { time: ['2030-01-10T08:00', '2030-01-10T09:00', 'pas une heure', '2030-01-10T10:00'], us_aqi: [40, null, 50, 60], pm2_5: [10, null, 12, null] } };
  const air = lireAir(brut);
  assert.deepEqual(air, [
    { heure: '2030-01-10T08:00', usAqi: 40, pm25: 10 },
    { heure: '2030-01-10T10:00', usAqi: 60, pm25: null },
  ]);
  assert.deepEqual(lireAir(null), []);
  assert.deepEqual(lireAir({ hourly: {} }), []);
  assert.deepEqual(lireAir({ hourly: { time: ['2030-01-10T08:00'] } }), []);
});

test('lecture des vagues : les valeurs vides ou négatives sont écartées (ville sans donnée de mer)', () => {
  const brut = { hourly: { time: ['2030-01-10T08:00', '2030-01-10T09:00', '2030-01-10T10:00'], wave_height: [0.4, null, -1] } };
  assert.deepEqual(lireVagues(brut), [{ heure: '2030-01-10T08:00', hauteur: 0.4 }]);
  assert.deepEqual(lireVagues({ hourly: { time: ['2030-01-10T08:00'], wave_height: [null] } }), []);
  assert.deepEqual(lireVagues('x'), []);
});

test("l'air du jour : pire et meilleur moments entre 7 h et 22 h, sans les heures de nuit", () => {
  const pts: PointAir[] = heures('2030-01-10').map((h, i) => ({ heure: h, usAqi: i === 3 ? 400 : i === 14 ? 160 : 90 + (i === 20 ? -50 : 0), pm25: i === 14 ? 70.4 : 20 }));
  const a = airDuJour(pts, '2030-01-10');
  assert.ok(a);
  assert.equal(a.max, 160);
  assert.equal(a.heureMax, '2030-01-10T14:00');
  assert.equal(a.meilleur, 40);
  assert.equal(a.heureMeilleur, '2030-01-10T20:00');
  assert.equal(a.categorie.libelle, 'Mauvais');
  assert.equal(a.pm25Max, 70);
});

test("l'air du jour : pas assez de données, ou un autre jour = rien", () => {
  const pts: PointAir[] = ['2030-01-10T08:00', '2030-01-10T09:00', '2030-01-10T10:00'].map((h) => ({ heure: h, usAqi: 80, pm25: null }));
  assert.equal(airDuJour(pts, '2030-01-10'), null);
  assert.equal(airDuJour(pts, '2030-01-11'), null);
  assert.equal(airDuJour([], '2030-01-10'), null);
});

test('les vagues du jour : plage de hauteurs entre 7 h et 19 h', () => {
  const pts: PointVague[] = heures('2030-01-10').map((h, i) => ({ heure: h, hauteur: i === 2 ? 3 : 0.2 + (i === 12 ? 0.5 : 0) }));
  const v = vaguesDuJour(pts, '2030-01-10');
  assert.ok(v);
  assert.equal(v.min, 0.2);
  assert.equal(v.max, 0.7);
  assert.equal(v.heureMax, '2030-01-10T12:00');
  assert.equal(phraseVagues(v), 'Vagues de 0,2 m à 0,7 m');
  assert.equal(vaguesDuJour(pts, '2030-01-12'), null);
});

test('phrase des vagues : hauteur unique et formatage avec virgule', () => {
  assert.equal(formaterMetres(1), '1,0 m');
  assert.equal(formaterMetres(0.64), '0,6 m');
  assert.equal(phraseVagues({ min: 0.5, max: 0.52, heureMax: '2030-01-10T10:00' }), "Vagues d'environ 0,5 m");
});

test('phrase des vagues : très petites vagues, sans « 0,0 m »', () => {
  assert.equal(phraseVagues({ min: 0.02, max: 0.1, heureMax: '2030-01-10T10:00' }), 'Vagues de 0,1 m au plus');
  assert.equal(phraseVagues({ min: 0, max: 0.04, heureMax: '2030-01-10T10:00' }), 'Vagues de moins de 0,1 m');
});

test('les villes à vagues sont au bord de la mer (pas Bangkok)', () => {
  assert.ok(VILLES_A_VAGUES.includes('dubai'));
  assert.ok(!VILLES_A_VAGUES.includes('bangkok'));
});

test('le cache relit air et vagues avec prudence', () => {
  assert.deepEqual(airDuCache([{ heure: '2030-01-10T08:00', usAqi: 55, pm25: null }, { heure: 'x', usAqi: 1 }, 3, null]), [{ heure: '2030-01-10T08:00', usAqi: 55, pm25: null }]);
  assert.deepEqual(vaguesDuCache([{ heure: '2030-01-10T08:00', hauteur: 0.3 }, { heure: '2030-01-10T09:00', hauteur: 'haute' }]), [{ heure: '2030-01-10T08:00', hauteur: 0.3 }]);
  assert.deepEqual(airDuCache('abîmé'), []);
  const jours = [{ jour: '2030-01-10', code: 1, tMax: 30, tMin: 24, pluiePct: 10 }];
  const cache = lireCache(JSON.stringify({ dubai: { chargeLe: 5, jours, air: [{ heure: '2030-01-10T08:00', usAqi: 55, pm25: 12 }], vagues: [{ heure: '2030-01-10T08:00', hauteur: 0.3 }] }, bangkok: { chargeLe: 5, jours, air: 'abîmé' } }));
  assert.equal(cache.dubai?.air?.length, 1);
  assert.equal(cache.dubai?.vagues?.[0]?.hauteur, 0.3);
  assert.equal(cache.bangkok?.air, undefined);
});
