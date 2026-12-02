import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COULEURS_CONFETTIS, tirerConfettis } from './confettis.ts';

// Une suite déterministe (même principe que mulberry32) pour que le test donne toujours le même résultat
function alea(graine: number): () => number {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('on tire le nombre demandé de morceaux, tous dans des bornes raisonnables', () => {
  const morceaux = tirerConfettis(40, alea(7));
  assert.equal(morceaux.length, 40);
  for (const m of morceaux) {
    assert.ok(m.gauche >= 2 && m.gauche <= 98);
    assert.ok(Math.abs(m.derive) <= 70);
    assert.ok(m.duree >= 1.9 && m.duree <= 3.1);
    assert.ok(m.delai >= 0 && m.delai <= 0.5);
    assert.ok(COULEURS_CONFETTIS.includes(m.couleur));
    assert.ok(Math.abs(m.tour) >= 240 && Math.abs(m.tour) <= 900);
  }
});

test('le tirage est reproductible avec la même suite, et il varie avec une autre', () => {
  assert.deepEqual(tirerConfettis(10, alea(3)), tirerConfettis(10, alea(3)));
  assert.notDeepEqual(tirerConfettis(10, alea(3)), tirerConfettis(10, alea(4)));
  assert.deepEqual(tirerConfettis(0, alea(1)), []);
});

test('toutes les couleurs sont utilisées sur un grand tirage', () => {
  const vues = new Set(tirerConfettis(300, alea(11)).map((m) => m.couleur));
  assert.equal(vues.size, COULEURS_CONFETTIS.length);
});
