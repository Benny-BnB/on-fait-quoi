// Tests de l'installation automatique des nouvelles versions. Aucune donnée réelle.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peutInstallerSeul } from './majAuto.ts';

test('une nouvelle version s\'installe seule sur l\'accueil, au premier plan, sans saisie en cours', () => {
  assert.equal(peutInstallerSeul({ ecran: 'accueil', enSaisie: false, visible: true }), true);
});

test('jamais pendant une saisie, ailleurs que sur l\'accueil, ou quand l\'app est en arrière-plan', () => {
  assert.equal(peutInstallerSeul({ ecran: 'accueil', enSaisie: true, visible: true }), false);
  assert.equal(peutInstallerSeul({ ecran: 'jour', enSaisie: false, visible: true }), false);
  assert.equal(peutInstallerSeul({ ecran: 'boite', enSaisie: false, visible: true }), false);
  assert.equal(peutInstallerSeul({ ecran: 'accueil', enSaisie: false, visible: false }), false);
});
