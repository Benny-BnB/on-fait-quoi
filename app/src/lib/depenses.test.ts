import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Depense, TauxChange } from '../data/types.ts';
import { depensesDuJour, joursAvecDepenses, lireMontantDepense, totalDepenses } from './depenses.ts';

const dep = (id: string, jour: string, montant: number, devise: string): Depense => ({ id, jour, montant, devise, libelle: '' });
const taux: TauxChange[] = [{ devise: 'THB', taux: 0.025, date: '2030-01-01', source: 'test', lien: '' }];

test('un montant se lit avec virgule ou point, espaces ignorés ; zéro, négatif et texte sont refusés', () => {
  assert.equal(lireMontantDepense('12,5'), 12.5);
  assert.equal(lireMontantDepense('1 234.567'), 1234.57);
  assert.equal(lireMontantDepense('0'), null);
  assert.equal(lireMontantDepense('-3'), null);
  assert.equal(lireMontantDepense('abc'), null);
  assert.equal(lireMontantDepense(''), null);
});

test('le total du jour est donné par devise et en euros avec les taux saisis', () => {
  const t = totalDepenses([dep('a', 'j', 100, 'THB'), dep('b', 'j', 300, 'THB'), dep('c', 'j', 5, 'EUR')], taux);
  assert.deepEqual(t.parDevise, [{ devise: 'THB', montant: 400 }, { devise: 'EUR', montant: 5 }]);
  assert.equal(t.euros, 15);
  assert.deepEqual(t.sansTaux, []);
});

test('une devise sans taux n\'entre pas dans le total en euros, et est signalée', () => {
  const t = totalDepenses([dep('a', 'j', 100, 'THB'), dep('b', 'j', 50, 'AED')], taux);
  assert.equal(t.euros, 2.5);
  assert.deepEqual(t.sansTaux, ['AED']);
  assert.equal(totalDepenses([dep('b', 'j', 50, 'AED')], taux).euros, null);
  assert.equal(totalDepenses([], taux).euros, null);
});

test('les dépenses d\'un jour : la plus récente d\'abord ; les jours : du plus récent au plus ancien', () => {
  const liste = [dep('a', '2030-01-02', 1, 'EUR'), dep('b', '2030-01-03', 1, 'EUR'), dep('c', '2030-01-02', 1, 'EUR')];
  assert.deepEqual(depensesDuJour(liste, '2030-01-02').map((d) => d.id), ['c', 'a']);
  assert.deepEqual(joursAvecDepenses(liste), ['2030-01-03', '2030-01-02']);
});
