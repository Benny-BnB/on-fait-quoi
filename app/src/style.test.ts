// Garde-fous sur la feuille de style (pas de navigateur dans les tests) : deux pièges rencontrés pendant les essais.
// 1. Un élément « position: fixed » placé dans une carte au fond flou (backdrop-filter) ou dans un bloc animé reste coincé dans cette carte
//    et passe sous la barre du bas : les fenêtres plein écran doivent être de vrais <dialog>, pas des blocs fixes.
// 2. L'animation d'entrée d'un écran ne doit rien laisser derrière elle une fois finie (sinon le bloc garde une transformation qui piège aussi ses enfants fixes).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function regles(): Array<{ selecteur: string; corps: string }> {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selecteur: (m[1] ?? '').trim().replace(/\s+/g, ' '), corps: m[2] ?? '' }));
}

test("seuls les éléments posés à la racine de la page ont « position: fixed » (barre du bas, fond, confettis, bande sous l'heure)", () => {
  const permis = new Set(['body::before', '.navigation', '.confettis', '.fond-ecran']);
  const fixes = regles().filter((r) => /position:\s*fixed/.test(r.corps)).map((r) => r.selecteur);
  for (const s of fixes) assert.ok(permis.has(s), `« ${s} » est en position fixe : à ouvrir avec <dialog> plutôt (une carte au fond flou le coincerait)`);
});

test("l'animation d'entrée d'un écran ne garde pas son état final (« backwards », jamais « both » ni « forwards »)", () => {
  const contenu = regles().filter((r) => r.selecteur === '.contenu' && /animation:[^;]*entree-ecran/.test(r.corps));
  assert.equal(contenu.length, 1);
  assert.doesNotMatch(contenu[0]?.corps ?? '', /\b(both|forwards)\b/);
});
