// Tests d'« avant le départ ». Données FICTIVES.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { donneesVides } from '../data/defauts.ts';
import type { Donnees, Vol } from '../data/types.ts';
import { avancementAnneau, avantLeDepart, libelleReste, premierDecollageMs } from './depart.ts';
import { instantDepart } from './vols.ts';

const vol = (id: string, date: string, extra: Partial<Vol> = {}): Vol => ({
  id, compagnie: 'Compagnie A', numero: id, reference: '', portee: 'international', passagers: '', pourMoi: true, statut: 'confirme', notes: '',
  depart: { code: 'AAA', ville: 'Ville A', date, heure: '10:00', fuseau: 'Europe/Brussels', terminal: '' },
  arrivee: { code: 'BBB', ville: 'Ville B', date, heure: '20:00', fuseau: 'Asia/Dubai', terminal: '' },
  ...extra,
});
const donnees = (vols: Vol[]): Donnees => ({ ...donneesVides(), vols });

test('le premier décollage est le plus tôt des vols qui me concernent', () => {
  const d = donnees([vol('v2', '2027-03-12'), vol('v1', '2027-03-10'), vol('autre', '2027-03-01', { pourMoi: false }), vol('annule', '2027-03-02', { statut: 'annule' })]);
  assert.equal(premierDecollageMs(d), instantDepart(vol('v1', '2027-03-10')));
});

test('sans vol : pas de départ, donc jamais « avant le départ »', () => {
  assert.equal(premierDecollageMs(donnees([])), null);
  assert.equal(avantLeDepart(donnees([]), Date.now()), false);
});

test('avant le départ jusqu\'au décollage, puis plus', () => {
  const d = donnees([vol('v1', '2027-03-10')]);
  const t = instantDepart(vol('v1', '2027-03-10'));
  assert.equal(avantLeDepart(d, t - 60_000), true);
  assert.equal(avantLeDepart(d, t), false);
  assert.equal(avantLeDepart(d, t + 3_600_000), false);
});

test('le temps qui reste, en clair', () => {
  const min = 60_000;
  assert.equal(libelleReste(41 * 60 * min + 50 * min), '1 jour 17 h');
  assert.equal(libelleReste(3 * 24 * 60 * min), '3 jours');
  assert.equal(libelleReste(5 * 60 * min + 20 * min), '5 h 20');
  assert.equal(libelleReste(5 * 60 * min + 5 * min), '5 h 05');
  assert.equal(libelleReste(2 * 60 * min), '2 h');
  assert.equal(libelleReste(12 * min + 30_000), '12 min');
  assert.equal(libelleReste(-5), '0 min');
});

test('l\'anneau se remplit pendant les 30 derniers jours seulement', () => {
  const jour = 86_400_000;
  assert.equal(avancementAnneau(40 * jour), 0);
  assert.equal(avancementAnneau(30 * jour), 0);
  assert.equal(avancementAnneau(15 * jour), 0.5);
  assert.equal(avancementAnneau(0), 1);
  assert.equal(avancementAnneau(-5 * jour), 1);
});
