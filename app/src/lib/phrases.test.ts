import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANGUES_PHRASES, PHRASES } from './phrases.ts';

test('chaque phrase a son texte en thaï et en arabe, avec prononciation', () => {
  assert.ok(PHRASES.length >= 15);
  for (const p of PHRASES) {
    assert.ok(p.fr.trim() !== '', p.id);
    for (const l of LANGUES_PHRASES) {
      assert.ok(p[l].local.trim() !== '' && p[l].prononciation.trim() !== '', `${p.id} ${l}`);
    }
  }
});

test('l\'écriture locale est bien dans l\'alphabet de la langue', () => {
  for (const p of PHRASES) {
    assert.match(p.th.local, /[฀-๿]/, `${p.id} thaï`);
    assert.match(p.ar.local, /[؀-ۿ]/, `${p.id} arabe`);
  }
});

test('les identifiants sont uniques', () => {
  assert.equal(new Set(PHRASES.map((p) => p.id)).size, PHRASES.length);
});
