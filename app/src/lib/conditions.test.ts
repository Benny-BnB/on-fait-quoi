// Tests des conditions météo pour s'habiller. Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionsDepuisMeteo, conditionsManuelles } from './conditions.ts';
import type { HeureMeteo, MeteoVille } from './meteo.ts';

const heure = (h: number, temp: number, extra: Partial<HeureMeteo> = {}): HeureMeteo => ({
  heure: `2027-03-03T${String(h).padStart(2, '0')}:00`, code: 1, temp, ressenti: temp + 2, pluiePct: 0, pluieMm: 0, uv: null, vent: null, ...extra,
});
const jourBeau = { jour: '2027-03-03', code: 1, tMax: 31, tMin: 24, pluiePct: 10 };

test('conditions : la prévision heure par heure donne le matin, la journée et le soir (ressentis)', () => {
  const heures: HeureMeteo[] = [];
  for (let h = 6; h <= 23; h++) heures.push(heure(h, h < 10 ? 24 : h < 18 ? 30 : 26, { uv: h >= 10 && h <= 16 ? 8 : 0 }));
  const ville: MeteoVille = { chargeLe: 0, jours: [jourBeau], heures };
  const c = conditionsDepuisMeteo(ville, '2027-03-03');
  assert.ok(c);
  assert.equal(c.source, 'horaire');
  assert.equal(c.matin, 26);
  assert.equal(c.journee, 32);
  assert.equal(c.soir, 28);
  assert.equal(c.uvMax, 8);
  assert.equal(c.pluie, 'non');
  assert.match(c.resume, /24° à 30°, pas de pluie annoncée/);
});

test('conditions : une averse annoncée dans la journée donne « pluie probable »', () => {
  const heures: HeureMeteo[] = [];
  for (let h = 6; h <= 23; h++) heures.push(heure(h, 27, { pluiePct: h === 15 ? 80 : 5, code: h === 15 ? 80 : 1 }));
  const c = conditionsDepuisMeteo({ chargeLe: 0, jours: [jourBeau], heures }, '2027-03-03');
  assert.equal(c?.pluie, 'probable');
});

test('conditions : sans prévision horaire, on prend le minimum et le maximum du jour', () => {
  const c = conditionsDepuisMeteo({ chargeLe: 0, jours: [{ jour: '2027-03-09', code: 61, tMax: 22, tMin: 16, pluiePct: 70 }] }, '2027-03-09');
  assert.ok(c);
  assert.equal(c.source, 'jour');
  assert.equal(c.journee, 22);
  assert.equal(c.matin, 16);
  assert.equal(c.soir, 16);
  assert.equal(c.pluie, 'probable');
  assert.equal(c.uvMax, null);
});

test('conditions : 30 à 59 % de risque = pluie possible ; jour inconnu ou ville inconnue = pas de conditions', () => {
  const c = conditionsDepuisMeteo({ chargeLe: 0, jours: [{ jour: '2027-03-09', code: 2, tMax: 30, tMin: 25, pluiePct: 40 }] }, '2027-03-09');
  assert.equal(c?.pluie, 'possible');
  assert.equal(conditionsDepuisMeteo({ chargeLe: 0, jours: [jourBeau] }, '2027-04-01'), null);
  assert.equal(conditionsDepuisMeteo(undefined, '2027-03-03'), null);
});

test('conditions : un choix à la main fabrique des conditions, marquées comme telles', () => {
  const c = conditionsManuelles('2027-05-01', 'tres-chaud', 'possible');
  assert.equal(c.source, 'manuel');
  assert.equal(c.journee, 32);
  assert.equal(c.soir, 29);
  assert.equal(c.pluie, 'possible');
  assert.match(c.resume, /choisi à la main/);
  assert.ok(conditionsManuelles('2027-05-01', 'frais', 'non').journee < 17);
});
