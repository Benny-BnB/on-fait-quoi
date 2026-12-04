import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertesDuJour } from './alertesJour.ts';
import type { PointAir } from './airmer.ts';
import type { HeureMeteo, MeteoVille } from './meteo.ts';

const JOUR = '2030-01-10';
const h2 = (h: number): string => `${JOUR}T${String(h).padStart(2, '0')}:00`;
const airPlat = (aqi: number): PointAir[] => Array.from({ length: 24 }, (_, h) => ({ heure: h2(h), usAqi: aqi, pm25: 10 }));
const heureMeteo = (h: number, code: number, uv: number | null): HeureMeteo => ({ heure: h2(h), code, temp: 30, ressenti: 33, pluiePct: 10, pluieMm: 0, uv, vent: 5 });
const ville = (extra: Partial<MeteoVille>): MeteoVille => ({ chargeLe: 1, jours: [{ jour: JOUR, code: 1, tMax: 31, tMin: 24, pluiePct: 10 }], ...extra });

test('aucune alerte sans ville ni donnée', () => {
  assert.deepEqual(alertesDuJour(undefined, JOUR), []);
  assert.deepEqual(alertesDuJour(ville({}), JOUR), []);
});

test("l'air « modéré » (jusqu'à 100) ne déclenche pas d'alerte, « mauvais pour les personnes sensibles » (101) oui", () => {
  assert.deepEqual(alertesDuJour(ville({ air: airPlat(100) }), JOUR), []);
  const a = alertesDuJour(ville({ air: airPlat(101) }), JOUR);
  assert.equal(a.length, 1);
  assert.equal(a[0]!.cle, 'air');
  assert.match(a[0]!.titre, /mauvais pour les personnes sensibles/);
  assert.match(a[0]!.titre, /indice 101/);
  assert.ok(a[0]!.sources.length >= 2);
});

test("l'alerte d'air indique le moment le plus respirable quand il y en a un", () => {
  const air = airPlat(150).map((p) => (p.heure === h2(15) ? { ...p, usAqi: 60 } : p));
  const a = alertesDuJour(ville({ air }), JOUR);
  assert.match(a[0]!.detail, /plus respirable : vers 15 h \(indice 60\)/);
});

test("l'indice UV n'alerte qu'à partir de « très élevé » (8)", () => {
  const avec = (uv: number): HeureMeteo[] => [10, 11, 12, 13].map((h) => heureMeteo(h, 1, uv));
  assert.deepEqual(alertesDuJour(ville({ heures: avec(7) }), JOUR), []);
  const a = alertesDuJour(ville({ heures: avec(9) }), JOUR);
  assert.equal(a.length, 1);
  assert.equal(a[0]!.cle, 'uv');
  assert.match(a[0]!.titre, /très élevé/);
  assert.match(alertesDuJour(ville({ heures: avec(12) }), JOUR)[0]!.titre, /extrême/);
});

test("l'orage est annoncé avec ses heures, la pluie simple ne l'est pas", () => {
  const pluie = [14, 15].map((h) => heureMeteo(h, 63, null));
  assert.deepEqual(alertesDuJour(ville({ heures: pluie }), JOUR), []);
  const orage = [15, 16, 17].map((h) => heureMeteo(h, 95, null));
  const a = alertesDuJour(ville({ heures: orage }), JOUR);
  assert.equal(a.length, 1);
  assert.equal(a[0]!.titre, 'Orage annoncé entre 15 h et 17 h');
  assert.equal(alertesDuJour(ville({ heures: [heureMeteo(16, 95, null)] }), JOUR)[0]!.titre, 'Orage annoncé vers 16 h');
});

test("les alertes d'un autre jour ne sont pas montrées", () => {
  assert.deepEqual(alertesDuJour(ville({ air: airPlat(200) }), '2030-01-11'), []);
});
