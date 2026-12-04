// Tests de la carte du jour. Coordonnées publiques de lieux connus, aucune donnée personnelle.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cadrer, positionDansCadre, reperesDeLaCarte, tuilesDuCadre, urlTuile, versPixels } from './carte.ts';

test('la projection place le centre du monde au milieu de la carte', () => {
  const p = versPixels({ lat: 0, lng: 0 }, 1);
  assert.equal(p.x, 256);
  assert.equal(p.y, 256);
  const o = versPixels({ lat: 0, lng: -180 }, 3);
  assert.equal(o.x, 0);
});

test('une tuile connue : Greenwich au zoom 1 est dans la tuile 1/0 (est) et 0 (ouest)', () => {
  // le point (0, 0) est à l'angle des 4 tuiles du zoom 1 : x = 256 = début de la tuile 1
  assert.equal(Math.floor(versPixels({ lat: 10, lng: 10 }, 1).x / 256), 1);
  assert.equal(Math.floor(versPixels({ lat: 10, lng: -10 }, 1).x / 256), 0);
  assert.equal(urlTuile(5, 10, 12), 'https://tile.openstreetmap.org/5/10/12.png');
});

test('le cadrage prend le zoom le plus fort où tout tient avec la marge', () => {
  // deux points à environ 1 km l\'un de l\'autre (Bangkok, centre)
  const a = { lat: 13.7563, lng: 100.5018 };
  const b = { lat: 13.7653, lng: 100.5018 };
  const c = cadrer([a, b], 480, 320)!;
  assert.ok(c.zoom >= 14 && c.zoom <= 17, `zoom ${c.zoom}`);
  const pa = positionDansCadre(a, c);
  const pb = positionDansCadre(b, c);
  for (const p of [pa, pb]) {
    assert.ok(p.x >= 44 - 1 && p.x <= 480 - 44 + 1 && p.y >= 44 - 1 && p.y <= 320 - 44 + 1, JSON.stringify(p));
  }
  // un zoom de plus ne tiendrait plus
  const suivant = cadrer([a, b], 480, 320, 44)!.zoom + 1;
  const ya = versPixels(a, suivant).y;
  const yb = versPixels(b, suivant).y;
  assert.ok(Math.abs(ya - yb) + 88 > 320 || suivant > 17);
});

test('un seul point : zoom maximal, centré', () => {
  const c = cadrer([{ lat: 25.2, lng: 55.27 }], 480, 320)!;
  assert.equal(c.zoom, 17);
  const p = positionDansCadre({ lat: 25.2, lng: 55.27 }, c);
  assert.ok(Math.abs(p.x - 240) < 0.2 && Math.abs(p.y - 160) < 0.2);
  assert.equal(cadrer([], 480, 320), null);
});

test('des points très éloignés : le zoom baisse mais reste dans les limites', () => {
  const c = cadrer([{ lat: 13.75, lng: 100.5 }, { lat: 25.2, lng: 55.27 }], 480, 320)!;
  assert.ok(c.zoom >= 3 && c.zoom <= 5, `zoom ${c.zoom}`);
});

test('les tuiles recouvrent tout le cadre, sans doublon, avec des positions cohérentes', () => {
  const c = cadrer([{ lat: 13.7563, lng: 100.5018 }, { lat: 13.7653, lng: 100.5118 }], 480, 320)!;
  const t = tuilesDuCadre(c);
  assert.ok(t.length >= 4 && t.length <= 12, `${t.length} tuiles`);
  assert.equal(new Set(t.map((x) => `${x.x}/${x.y}`)).size, t.length);
  const gauche = Math.min(...t.map((x) => x.gauche));
  const haut = Math.min(...t.map((x) => x.haut));
  const droite = Math.max(...t.map((x) => x.gauche + 256));
  const bas = Math.max(...t.map((x) => x.haut + 256));
  assert.ok(gauche <= 0 && haut <= 0 && droite >= 480 && bas >= 320);
  assert.ok(t.every((x) => x.url === `https://tile.openstreetmap.org/${x.z}/${x.x}/${x.y}.png`));
});

test('les repères : le logement d\'abord (s\'il a une position), puis les lieux numérotés ; rien sans lieu', () => {
  const p = (lat: number) => ({ lat, lng: 100 });
  const r = reperesDeLaCarte({ depart: { nom: 'Chez moi', point: p(1) }, arrets: [{ nom: 'A', point: p(2) }, { nom: 'B', point: p(3) }] });
  assert.deepEqual(r.map((x) => [x.numero, x.logement]), [[null, true], [1, false], [2, false]]);
  assert.deepEqual(reperesDeLaCarte({ depart: null, arrets: [{ nom: 'A', point: p(2) }] }).map((x) => x.numero), [1]);
  assert.deepEqual(reperesDeLaCarte({ depart: { nom: 'Chez moi', point: p(1) }, arrets: [] }), []);
});
