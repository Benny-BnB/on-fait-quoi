// Tests de la vue Détail d'une journée. Données FICTIVES (villes, lieux et vols inventés).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Categorie, Creneau, Donnees, Etape, Lieu, Logement, Vol } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { detailDuJour, enMinutes, heureMinutes, type LigneDetail } from './detail.ts';
import { lienCreneauHash, lienSourceHash } from './liens.ts';
import { creneauxImposes } from './planning.ts';
import { lienCreneau, lienSource } from '../ui/routeur.ts';

const etape: Etape = { id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'XXX', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-06' };
const logement: Logement = { id: 'l1', etapeId: 'e1', nom: 'Chez moi', statut: 'confirme', lien: '', adresse: '', gps: { lat: 13.7357, lng: 100.556 }, arrivee: { date: '2027-03-01', heure: '' }, depart: { date: '2027-03-06', heure: '' }, reference: '', notes: '' };
const source = { lien: 'https://exemple.test', libelle: 'Source test', consulteLe: '2026-12-01', officielle: true };
const lieu = (id: string, categories: Categorie[], gps: { lat: number; lng: number } | null): Lieu => ({
  id, nom: `Lieu ${id}`, zone: 'Ville A', fuseau: 'Asia/Bangkok', quartier: '', adresse: '', gps: gps ? { ...gps, source } : null, categories, etiquettes: [], incontournable: null, description: '', duree: null, prix: null, horaires: null,
  reservation: null, tenue: null, interieur: '', public: null, attention: [], acces: [], lienOfficiel: '', verifieLe: '', notes: '',
});
const creneau = (id: string, extra: Partial<Creneau> = {}): Creneau => ({
  id, jour: '2027-03-03', periode: '', debut: '', fin: '', fuseau: 'Asia/Bangkok', titre: `Créneau ${id}`, note: '', statut: 'prevu', humeur: '', participants: [], budgetEstime: null, budgetReel: null, devise: '', dureeMin: null, planBDe: '', lieuId: '', fixe: false, typeEvenement: '', ...extra,
});
const vol: Vol = {
  id: 'v1', compagnie: '', numero: 'XX1', reference: '', depart: { code: 'BKK', ville: 'Ville A', date: '2027-03-05', heure: '10:00', fuseau: 'Asia/Bangkok', terminal: '' },
  arrivee: { code: 'BRU', ville: 'Ville B', date: '2027-03-05', heure: '18:00', fuseau: 'Europe/Brussels', terminal: '' }, portee: 'international', passagers: '', pourMoi: true, statut: 'confirme', notes: '',
};
const jours = ['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06'];
const voyage = (extra: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), etapes: [etape], logements: [logement], ...extra });
const detail = (d: Donnees, jour: string, lieux: Lieu[] = []): LigneDetail[] => detailDuJour(d, jour, creneauxImposes(d), lieux, jours);
const trouve = (l: LigneDetail[], type: string) => l.filter((x) => x.type === type);

test('heures : conversion et passage après minuit', () => {
  assert.equal(enMinutes('07:05'), 425);
  assert.equal(heureMinutes(425), '07:05');
  assert.equal(heureMinutes(1500), '01:00');
  assert.equal(heureMinutes(-60), '23:00');
});

test('une journée sans rien d\'early : réveil à l\'heure habituelle, douche puis petit-déjeuner, repas à placer', () => {
  const l = detail(voyage(), '2027-03-03');
  assert.equal(trouve(l, 'reveil')[0]?.minutes, 8 * 60);
  assert.equal(trouve(l, 'douche')[0]?.minutes, 8 * 60);
  assert.equal(trouve(l, 'petit-dejeuner')[0]?.minutes, 8 * 60 + 30);
  assert.deepEqual(trouve(l, 'repas').map((x) => [x.titre, x.vide]), [['Déjeuner', 'midi'], ['Dîner', 'soir']]);
});

test('journée chill : réveil plus tard', () => {
  const d = voyage();
  d.reglages.rythme.joursChill = ['2027-03-03'];
  assert.equal(trouve(detail(d, '2027-03-03'), 'reveil')[0]?.minutes, 9 * 60 + 30);
});

test('un vol tôt le matin : le réveil se calcule à rebours, trajet estimé compris', () => {
  const d = voyage({ vols: [vol], trajets: [{ id: 't1', de: 'Chez moi', a: 'Aéroport', mode: 'vtc', date: '2027-03-05', heure: '', fuseau: 'Asia/Bangkok', dureeMin: null, dureeEstimee: false, prixMin: null, prixMax: null, devise: '', source: '', consulteLe: '', volId: 'v1', lienVol: 'vers', logementId: 'l1', notes: '' }] });
  const l = detail(d, '2027-03-05');
  const reveil = trouve(l, 'reveil')[0];
  assert.ok(reveil);
  // décollage 10:00, arrivée à l'aéroport 3 h avant (07:00), trajet estimé, puis préparation de 70 min + 10 de marge
  assert.ok(reveil.minutes < 8 * 60, `réveil à ${heureMinutes(reveil.minutes)}`);
  assert.match(reveil.detail, /^Pour partir à/);
  assert.ok(l.some((x) => x.type === 'moment' && /Décollage XX1/.test(x.titre)));
});

test('deux lieux dont on connaît la position : un trajet estimé s\'ajoute entre les deux, et un conflit est signalé quand c\'est trop juste', () => {
  const lieux = [lieu('a', ['culture'], { lat: 13.75, lng: 100.49 }), lieu('b', ['culture'], { lat: 13.9, lng: 100.6 })];
  const d = voyage({ creneaux: [creneau('c1', { debut: '10:00', dureeMin: 120, lieuId: 'a' }), creneau('c2', { debut: '12:15', dureeMin: 60, lieuId: 'b' })] });
  const l = detail(d, '2027-03-03', lieux);
  const trajets = trouve(l, 'trajet');
  assert.equal(trajets.length, 2); // logement → a, a → b
  assert.ok(trajets.every((t) => /\(estimé\)/.test(t.detail)));
  assert.equal(trouve(l, 'conflit').length >= 1, true);
});

test('un repas déjà prévu dans la plage : pas de repas ajouté', () => {
  const lieux = [lieu('resto', ['nourriture'], null)];
  const d = voyage({ creneaux: [creneau('c1', { periode: 'midi', lieuId: 'resto' })] });
  assert.deepEqual(trouve(detail(d, '2027-03-03', lieux), 'repas').map((x) => x.titre), ['Créneau c1', 'Dîner']);
});

test('coucher conseillé : 8 h avant le réveil du lendemain, et lever/coucher du soleil calculés', () => {
  const l = detail(voyage(), '2027-03-03');
  const coucher = trouve(l, 'coucher')[0];
  assert.ok(coucher);
  assert.equal(coucher.minutes, 24 * 60 + 8 * 60 - 480); // réveil 08:00 le lendemain → coucher à minuit
  assert.equal(trouve(l, 'soleil').length, 2);
});

test('plage : une douche est suggérée après', () => {
  const lieux = [lieu('plage', ['plages'], null)];
  const d = voyage({ creneaux: [creneau('c1', { debut: '14:00', dureeMin: 120, lieuId: 'plage' })] });
  const l = detail(d, '2027-03-03', lieux);
  assert.ok(l.some((x) => x.cle.startsWith('douche-apres') && x.minutes === 16 * 60 + 10));
});

test('les liens des calculs sont les mêmes que ceux de l\'écran', () => {
  assert.equal(lienCreneauHash('a b'), lienCreneau('a b'));
  for (const g of ['vol', 'trajet', 'logement', 'creneau'] as const) assert.equal(lienSourceHash(g, 'x/y'), lienSource(g, 'x/y'));
});

test('un atterrissage de nuit : pas de réveil ni de douche à calculer ce jour-là', () => {
  const arrivee: Vol = { ...vol, id: 'v2', depart: { code: 'BRU', ville: 'Ville B', date: '2027-03-02', heure: '20:00', fuseau: 'Europe/Brussels', terminal: '' }, arrivee: { code: 'BKK', ville: 'Ville A', date: '2027-03-03', heure: '06:35', fuseau: 'Asia/Bangkok', terminal: '' } };
  const d = voyage({ vols: [arrivee] });
  const l = detail(d, '2027-03-03');
  assert.equal(trouve(l, 'reveil').length, 0);
  assert.equal(trouve(l, 'douche').length, 0);
  assert.ok(l.some((x) => /Atterrissage XX1/.test(x.titre)));
  // et la veille n'a pas de « coucher conseillé » calculé sur un réveil qui n'existe pas
  assert.equal(trouve(detail(d, '2027-03-02'), 'coucher').length, 0);
});

test('jour de vol : l\'arrivée à l\'aéroport est une étape à part, et le réveil se cale dessus', () => {
  const d = voyage({ vols: [vol] });
  const l = detail(d, '2027-03-05');
  const aero = l.find((x) => /Être à l'aéroport/.test(x.titre));
  assert.ok(aero);
  assert.equal(aero.minutes, 7 * 60); // décollage 10:00, 180 min avant
  const reveil = trouve(l, 'reveil')[0];
  assert.equal(reveil?.minutes, 7 * 60 - (15 + 15 + 30 + 10));
});
