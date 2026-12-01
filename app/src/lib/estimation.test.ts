// Tests de l'estimation de durée des trajets. Données FICTIVES (villes et coordonnées inventées).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Donnees, Etape, Logement, Trajet, Vol } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { estimationDuTrajet, estimerDuree, libelleEstimation, pointsDuTrajet } from './estimation.ts';
import { calculerTrajet } from './planning.ts';

const etape: Etape = { id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'XXX', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-05' };
const logement = (extra: Partial<Logement> = {}): Logement => ({
  id: 'l1', etapeId: 'e1', nom: 'Chez moi', statut: 'confirme', lien: '', adresse: '', gps: { lat: 13.7357, lng: 100.556 }, arrivee: { date: '2027-03-01', heure: '' }, depart: { date: '2027-03-05', heure: '' }, reference: '', notes: '', ...extra,
});
const vol: Vol = {
  id: 'v1', compagnie: '', numero: 'XX1', reference: '', depart: { code: 'BKK', ville: 'Ville A', date: '2027-03-05', heure: '12:00', fuseau: 'Asia/Bangkok', terminal: '' },
  arrivee: { code: 'BRU', ville: 'Ville B', date: '2027-03-05', heure: '20:00', fuseau: 'Europe/Brussels', terminal: '' }, portee: 'international', passagers: '', pourMoi: true, statut: 'confirme', notes: '',
};
const trajet = (extra: Partial<Trajet> = {}): Trajet => ({
  id: 't1', de: 'Chez moi', a: 'Aéroport', mode: 'vtc', date: '2027-03-05', heure: '', fuseau: 'Asia/Bangkok', dureeMin: null, dureeEstimee: false, prixMin: null, prixMax: null, devise: '', source: '', consulteLe: '', volId: 'v1', lienVol: 'vers', logementId: 'l1', notes: '', ...extra,
});
const voyage = (extra: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), etapes: [etape], logements: [logement()], vols: [vol], ...extra });

test('une fourchette, jamais une durée unique ; plus c\'est loin, plus c\'est long', () => {
  const proche = estimerDuree({ lat: 13.7, lng: 100.5 }, { lat: 13.71, lng: 100.5 }, 'taxi');
  const loin = estimerDuree({ lat: 13.7, lng: 100.5 }, { lat: 12.9, lng: 100.9 }, 'taxi');
  assert.ok(proche && loin);
  assert.ok(proche.minMin < proche.maxMin);
  assert.ok(loin.maxMin > proche.maxMin * 3);
  assert.match(libelleEstimation(loin), /^≈ .+ à .+ \(estimé\)$/);
});

test('marcher est plus lent que rouler ; la fourchette est arrondie à 5 minutes', () => {
  const a = { lat: 13.7, lng: 100.5 };
  const b = { lat: 13.72, lng: 100.52 };
  const marche = estimerDuree(a, b, 'a-pied');
  const taxi = estimerDuree(a, b, 'taxi');
  assert.ok(marche && taxi && marche.maxMin > taxi.maxMin);
  for (const e of [marche, taxi]) assert.ok(e.minMin % 5 === 0 && e.maxMin % 5 === 0);
});

test('les deux bouts : l\'aéroport du vol et le logement qui part ce jour-là', () => {
  const p = pointsDuTrajet(trajet(), voyage());
  assert.ok(p.de && p.a);
  assert.equal(p.de?.lat, 13.7357);
  assert.equal(p.a?.lat, 13.69); // BKK
});

test('sans coordonnées de logement, pas d\'estimation (jamais inventée)', () => {
  assert.equal(estimationDuTrajet(trajet(), voyage({ logements: [logement({ gps: null })] })), null);
});

test('une durée connue prime : pas d\'estimation', () => {
  assert.equal(estimationDuTrajet(trajet({ dureeMin: 30 }), voyage()), null);
});

test('l\'heure de départ conseillée utilise le haut de la fourchette quand la durée est estimée', () => {
  const d = voyage();
  const t = trajet();
  const c = calculerTrajet(t, d);
  assert.ok(c.estimation);
  assert.equal(c.origine, 'conseillee');
  assert.ok(c.conseilleMs !== null && c.aeroportAvantMs !== null);
  assert.equal((c.aeroportAvantMs ?? 0) - (c.conseilleMs ?? 0), (c.estimation?.maxMin ?? 0) * 60000);
});

test('un trajet d\'un logement à un autre ce jour-là : les deux logements, dans le même fuseau seulement', () => {
  const l2 = logement({ id: 'l2', nom: 'Autre', gps: { lat: 12.9, lng: 100.9 }, arrivee: { date: '2027-03-05', heure: '' }, depart: { date: '2027-03-08', heure: '' } });
  const t = trajet({ volId: '', logementId: 'l2', de: 'Chez moi', a: 'Autre', mode: 'taxi' });
  const p = pointsDuTrajet(t, voyage({ logements: [logement(), l2] }));
  assert.equal(p.de?.lat, 13.7357);
  assert.equal(p.a?.lat, 12.9);
  const ailleurs = pointsDuTrajet({ ...t, fuseau: 'Asia/Dubai' }, voyage({ logements: [logement(), l2] }));
  assert.equal(ailleurs.de, null);
});
