// Tests de « Besoin de… ? ». Aucune donnée réelle.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BESOINS, liensBesoin } from './besoin.ts';

test('chaque besoin a un mot de recherche et un libellé, sans doublon', () => {
  assert.ok(BESOINS.length >= 5);
  assert.equal(new Set(BESOINS.map((b) => b.id)).size, BESOINS.length);
  for (const b of BESOINS) {
    assert.ok(b.libelle.trim() !== '' && b.recherche.trim() !== '' && b.aide.trim() !== '', b.id);
  }
});

test('les liens ne contiennent que le mot cherché : aucune position, aucune donnée du voyage', () => {
  const l = liensBesoin({ recherche: 'public toilet' });
  assert.equal(l.plans, 'https://maps.apple.com/?q=public%20toilet');
  assert.equal(l.google, 'https://www.google.com/maps/search/?api=1&query=public%20toilet');
  for (const b of BESOINS) {
    const x = liensBesoin(b);
    assert.ok(!/[?&](ll|sll|near|origin|saddr|daddr)=/.test(x.plans) && !/origin=|destination=/.test(x.google), b.id);
  }
});
