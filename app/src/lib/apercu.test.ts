// Tests de l'aperçu d'une journée. Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Creneau } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { apercuJour } from './apercu.ts';

const creneau = (id: string, extra: Partial<Creneau> = {}): Creneau => ({
  id, jour: '2027-05-01', periode: '', debut: '', fin: '', fuseau: 'Europe/Paris', titre: `Activité ${id}`, note: '', statut: 'prevu', humeur: '',
  participants: [], budgetEstime: null, budgetReel: null, devise: '', dureeMin: null, planBDe: '', lieuId: '', fixe: false, typeEvenement: '', ...extra,
});

test("l'aperçu donne l'heure (ou le moment) et le titre, dans l'ordre de la journée", () => {
  const d = { ...donneesVides(), creneaux: [creneau('a', { debut: '14:00' }), creneau('b', { periode: 'matin' }), creneau('c', { debut: '09:30' })] };
  const l = apercuJour(d, '2027-05-01', []);
  assert.deepEqual(l.map((x) => x.titre), ['Activité b', 'Activité c', 'Activité a']);
  assert.equal(l[0]?.heure, 'Matin');
  assert.equal(l[1]?.heure, '09:30');
});

test("ce qui est fait ou annulé n'apparaît pas, ni ce qui est un autre jour", () => {
  const d = { ...donneesVides(), creneaux: [creneau('a', { statut: 'fait' }), creneau('b', { statut: 'annule' }), creneau('c', { jour: '2027-05-02' }), creneau('d')] };
  assert.deepEqual(apercuJour(d, '2027-05-01', []).map((x) => x.titre), ['Activité d']);
});

test('un jour sans rien de prévu donne une liste vide', () => {
  assert.deepEqual(apercuJour(donneesVides(), '2027-05-01', []), []);
});
