// Tests de la lecture de la valise. Données FICTIVES (des mots courants de vêtements).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { donneesVides } from '../data/defauts.ts';
import type { Donnees, Tache } from '../data/types.ts';
import { affairesDeLaValise, meilleureAffaire, rolesDe, valiseReconnue } from './valise.ts';

const tache = (id: string, titre: string, extra: Partial<Tache> = {}): Tache => ({
  id, titre, liste: 'a-emporter', dateSouhaitee: '', echeance: '', fait: false, faitLe: '', note: '', lien: '', ...extra,
});
const valise = (...titres: string[]): Donnees => ({ ...donneesVides(), taches: titres.map((t, i) => tache(`t${i}`, t)) });

test('valise : les mots de vêtements sont reconnus sans tenir compte des accents ni des majuscules', () => {
  assert.equal(rolesDe('T-shirts légers').haut, 1);
  assert.equal(rolesDe('DÉBARDEURS').haut, 0);
  assert.equal(rolesDe('Pantalon fin').bas, 2);
  assert.equal(rolesDe('Shorts').bas, 0);
  assert.equal(rolesDe('Sandales').chaussures, 1);
  assert.equal(rolesDe('Tongs').chaussures, 0);
  assert.equal(rolesDe('Baskets').chaussures, 2);
  assert.ok(rolesDe('Imperméable léger').pluie !== undefined);
  assert.ok(rolesDe('Crème solaire SPF 50').creme !== undefined);
  assert.ok(rolesDe('Lunettes de soleil').lunettes !== undefined);
  assert.equal(rolesDe('Lunettes de soleil').creme, undefined, 'des lunettes solaires ne sont pas de la crème');
});

test('valise : un pull est à la fois un haut chaud et une couche ; un short de bain n\'est pas un short de la journée', () => {
  const pull = rolesDe('Pull en coton');
  assert.equal(pull.haut, 3);
  assert.equal(pull.couche, 3);
  const bain = rolesDe('Short de bain');
  assert.equal(bain.bas, undefined);
  assert.ok(bain.maillot !== undefined);
});

test('valise : « chaussettes » n\'est pas une chaussure ; un mot inconnu ne donne aucun rôle', () => {
  assert.equal(rolesDe('Chaussettes').chaussures, undefined);
  assert.deepEqual(rolesDe('Livre'), {});
});

test('valise : seules les tâches de la liste « À emporter » comptent, cochées ou non', () => {
  const d = valise('Short', 'Pull');
  d.taches.push(tache('autre', 'Acheter un t-shirt', { liste: 'reste-a-faire' }), tache('fait', 'Casquette', { fait: true }), tache('vide', '   '));
  const affaires = affairesDeLaValise(d);
  assert.deepEqual(affaires.map((a) => a.titre), ['Short', 'Pull', 'Casquette']);
  assert.equal(affaires[2]?.fait, true);
  assert.equal(valiseReconnue(affaires), true);
  assert.equal(valiseReconnue(affairesDeLaValise(valise('Livre', 'Carnet'))), false);
});

test('valise : on garde l\'affaire dont la chaleur est la plus proche, la première à égalité ; null si aucune', () => {
  const affaires = affairesDeLaValise(valise('Débardeurs', 'T-shirts', 'Chemises légères', 'Pull'));
  assert.equal(meilleureAffaire(affaires, 'haut', 0)?.titre, 'Débardeurs');
  assert.equal(meilleureAffaire(affaires, 'haut', 1)?.titre, 'T-shirts');
  assert.equal(meilleureAffaire(affaires, 'haut', 2)?.titre, 'Chemises légères');
  assert.equal(meilleureAffaire(affaires, 'haut', 3)?.titre, 'Pull');
  assert.equal(meilleureAffaire(affaires, 'haut', 1, (a) => a.titre === 'T-shirts')?.titre, 'Débardeurs');
  assert.equal(meilleureAffaire(affaires, 'bas', 1), null);
});
