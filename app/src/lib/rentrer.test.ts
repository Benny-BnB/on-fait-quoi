import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Donnees, Logement } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { liensItineraire, logementDuJour } from './rentrer.ts';

const logement = (id: string, du: string, au: string, extra: Partial<Logement> = {}): Logement => ({
  id, etapeId: 'e1', nom: `Logement ${id}`, statut: 'confirme', lien: '', adresse: '', gps: null, arrivee: { date: du, heure: '' }, depart: { date: au, heure: '' }, reference: '', notes: '', ...extra,
});
const d = (logements: Logement[]): Donnees => ({ ...donneesVides(), logements });

test('le logement du jour est celui où l\'on dort ce soir-là ; sinon le prochain ; jamais un logement « à trouver »', () => {
  const tous = d([logement('a', '2027-03-01', '2027-03-04'), logement('b', '2027-03-04', '2027-03-08'), logement('c', '2027-03-08', '2027-03-10', { statut: 'a-trouver' })]);
  assert.equal(logementDuJour(tous, '2027-03-02')?.id, 'a');
  assert.equal(logementDuJour(tous, '2027-03-04')?.id, 'b'); // jour de changement : on dort dans le nouveau
  assert.equal(logementDuJour(tous, '2027-02-20')?.id, 'a'); // avant le voyage : le prochain
  assert.equal(logementDuJour(tous, '2027-03-09')?.id, 'b'); // après : le dernier connu
  assert.equal(logementDuJour(d([]), '2027-03-02'), null);
});

test('liens vers les cartes : par coordonnées quand on les a, sinon par le nom et l\'adresse', () => {
  const avec = liensItineraire({ nom: 'Chez moi', adresse: '1 rue test', gps: { lat: 13.5, lng: 100.25 } });
  assert.match(avec.plans, /daddr=13\.5,100\.25/);
  assert.match(avec.google, /destination=13\.5,100\.25/);
  const sans = liensItineraire({ nom: 'Chez moi', adresse: '1 rue test', gps: null });
  assert.match(sans.plans, /q=Chez%20moi%201%20rue%20test/);
  assert.match(sans.google, /query=Chez%20moi%201%20rue%20test/);
});
