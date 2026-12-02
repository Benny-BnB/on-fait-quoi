// Tests des suggestions pour un moment libre. Données FICTIVES (lieux et villes inventés).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Categorie, Creneau, Donnees, Etape, Lieu } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { aleatoireAvecGraine, categoriesPour, choisirProposition, classerSuggestions, correspondAuType, humeurDesTypes, melanger, momentsVides, periodeDeLHeure, prochainMomentVide, TYPES_ENVIE } from './suggestion.ts';

const etape: Etape = { id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'XXX', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-05' };
const source = { lien: 'https://exemple.test', libelle: 'Source test', consulteLe: '2026-12-01', officielle: true };
const tousLesJours = (h: string[]) => Object.fromEntries(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map((j) => [j, h.length === 0 ? 'ferme' : [{ ouvre: h[0], ferme: h[1] }]]));
const lieu = (id: string, categories: Categorie[], extra: Partial<Lieu> = {}): Lieu => ({
  id, nom: `Lieu ${id}`, zone: 'Ville A', fuseau: 'Asia/Bangkok', quartier: '', adresse: '', gps: null, categories, etiquettes: [], incontournable: null, description: '', duree: null, prix: null,
  horaires: { nature: 'ouverture', jours: tousLesJours(['08:00', '22:00']) as never, fermetures: [], derniereEntree: '', note: '', source }, reservation: null, tenue: null, interieur: '', public: null, attention: [], acces: [], lienOfficiel: '', verifieLe: '2026-12-01', notes: '', ...extra,
});
const creneau = (id: string, extra: Partial<Creneau> = {}): Creneau => ({
  id, jour: '2027-03-02', periode: 'matin', debut: '', fin: '', fuseau: 'Asia/Bangkok', titre: 'Un créneau', note: '', statut: 'prevu', humeur: '', participants: [], budgetEstime: null, budgetReel: null, devise: '', dureeMin: null, planBDe: '', lieuId: '', fixe: false, typeEvenement: '', ...extra,
});
const voyage = (extra: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), etapes: [etape], ...extra });
const ids = (l: { lieu: Lieu }[]) => l.map((x) => x.lieu.id);

test('un moment libre = ni matin, ni midi, ni après-midi, ni soir déjà rempli par un créneau prévu', () => {
  const d = voyage({ creneaux: [creneau('c1', { periode: 'matin' }), creneau('c2', { periode: 'soir', statut: 'annule' })] });
  assert.deepEqual(momentsVides(d, '2027-03-02'), ['midi', 'apres-midi', 'soir']);
  assert.deepEqual(momentsVides(d, '2027-03-03'), ['matin', 'midi', 'apres-midi', 'soir']);
});

test('à midi et le soir on propose un repas, ailleurs une activité', () => {
  const lieux = [lieu('musee', ['culture']), lieu('resto', ['nourriture']), lieu('bar', ['nocturne'])];
  const d = voyage();
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin')), ['musee']);
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'midi')), ['resto']);
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'soir')).sort(), ['bar', 'resto']);
});

test('jamais un lieu fermé à ce moment, déjà prévu un autre jour, ou déjà fait', () => {
  const lieux = [lieu('ouvert', ['culture']), lieu('ferme-le-matin', ['culture'], { horaires: { nature: 'ouverture', jours: tousLesJours(['14:00', '18:00']) as never, fermetures: [], derniereEntree: '', note: '', source } }), lieu('prevu', ['culture']), lieu('fait', ['culture'])];
  const d = voyage({ creneaux: [creneau('c1', { jour: '2027-03-04', lieuId: 'prevu' })], suiviLieux: [{ lieuId: 'fait', souhait: '', favori: false, fait: true, note: '' }] });
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin')), ['ouvert']);
});

test('les envies du groupe passent en premier, et l\'envie du moment réoriente la liste', () => {
  const lieux = [lieu('a', ['culture']), lieu('b', ['sport']), lieu('c', ['nature'])];
  const d = voyage({ suiviLieux: [{ lieuId: 'c', souhait: 'prioritaire', favori: false, fait: false, note: '' }] });
  assert.equal(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin'))[0], 'c');
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin', { envie: 'actif' })).sort(), ['b', 'c']);
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin', { envie: 'calme' })).sort(), ['a', 'c']);
});

test('une journée chill ne propose que du calme et du court', () => {
  const lieux = [lieu('calme', ['nature'], { duree: { minMin: 60, maxMin: 90, estimee: false, base: 'x', source } }), lieu('sport', ['sport']), lieu('long', ['nature'], { duree: { minMin: 240, maxMin: 300, estimee: false, base: 'x', source } })];
  assert.deepEqual(ids(classerSuggestions(voyage(), lieux, '2027-03-02', 'apres-midi', { chill: true })), ['calme']);
  assert.deepEqual(categoriesPour('matin', 'festif', true), ['nature', 'promenades', 'bien-etre', 'culture', 'plages']);
});

test('Autre idée : on passe à la suivante, et quand tout est refusé la liste recommence', () => {
  const lieux = [lieu('a', ['culture']), lieu('b', ['culture']), lieu('c', ['culture'])];
  const classees = classerSuggestions(voyage(), lieux, '2027-03-02', 'matin');
  const premier = choisirProposition(classees, []);
  assert.equal(premier.proposition?.lieu.id, ids(classees)[0]);
  assert.equal(premier.recommence, false);
  const deuxieme = choisirProposition(classees, [ids(classees)[0] ?? '']);
  assert.equal(deuxieme.proposition?.lieu.id, ids(classees)[1]);
  const tour = choisirProposition(classees, ids(classees));
  assert.equal(tour.recommence, true);
  assert.equal(tour.proposition?.lieu.id, ids(classees)[0]); // les refusés reviennent
});

test('Surprends-moi : tirage au hasard parmi ce qui n\'a pas été refusé', () => {
  const lieux = [lieu('a', ['culture']), lieu('b', ['culture']), lieu('c', ['culture'])];
  const classees = classerSuggestions(voyage(), lieux, '2027-03-02', 'matin');
  assert.equal(choisirProposition(classees, [], true, () => 0.99).proposition?.lieu.id, ids(classees)[2]);
  assert.equal(choisirProposition(classees, [ids(classees)[2] ?? ''], true, () => 0.99).proposition?.lieu.id, ids(classees)[1]);
  assert.equal(choisirProposition([], [], true).proposition, null);
});

test('l\'heure donne le moment de la journée', () => {
  assert.equal(periodeDeLHeure('08:10'), 'matin');
  assert.equal(periodeDeLHeure('12:30'), 'midi');
  assert.equal(periodeDeLHeure('16:00'), 'apres-midi');
  assert.equal(periodeDeLHeure('20:00'), 'soir');
});

test('le prochain moment libre : aujourd\'hui à partir de maintenant, sinon le jour suivant', () => {
  const d = voyage({ creneaux: [creneau('c1', { jour: '2027-03-02', periode: 'apres-midi' })] });
  const jours = ['2027-03-01', '2027-03-02', '2027-03-03'];
  // 2027-03-02 à 13:00 à Bangkok (UTC+7) = 06:00 UTC : on est à midi, le midi est libre
  assert.deepEqual(prochainMomentVide(d, Date.UTC(2027, 2, 2, 6, 0), jours), { jour: '2027-03-02', periode: 'midi' });
  // à 19:00 : l'après-midi est pris et passé, il reste le soir
  assert.deepEqual(prochainMomentVide(d, Date.UTC(2027, 2, 2, 12, 0), jours), { jour: '2027-03-02', periode: 'soir' });
  // tout est passé aujourd'hui (23:00) : premier moment libre du lendemain
  assert.deepEqual(prochainMomentVide(d, Date.UTC(2027, 2, 2, 16, 30), jours), { jour: '2027-03-03', periode: 'matin' });
  // avant le voyage : le premier jour
  assert.deepEqual(prochainMomentVide(d, Date.UTC(2027, 1, 20, 12, 0), jours), { jour: '2027-03-01', periode: 'matin' });
});

test('un moment pendant un de mes vols n\'est pas libre ; après l\'atterrissage, il l\'est de nouveau', () => {
  const vol = { id: 'v1', compagnie: '', numero: 'XX1', reference: '', depart: { code: 'BKK', ville: 'A', date: '2027-03-03', heure: '09:00', fuseau: 'Asia/Bangkok', terminal: '' }, arrivee: { code: 'BRU', ville: 'B', date: '2027-03-03', heure: '11:00', fuseau: 'Europe/Brussels', terminal: '' }, portee: 'international' as const, passagers: '', pourMoi: true, statut: 'confirme' as const, notes: '' };
  const d = voyage({ vols: [vol] });
  // décollage 09:00 à Bangkok, arrivée à l'aéroport dès 06:00 ; atterrissage 11:00 à Bruxelles = 17:00 à Bangkok
  assert.deepEqual(momentsVides(d, '2027-03-03'), ['soir']);
});

test('envies précises : un type remplace les catégories du moment, et un parc aquatique n\'est pas une plage', () => {
  const lieux = [
    lieu('plage', ['plages'], { etiquettes: ['plage'] }),
    lieu('parc-eau', ['plages', 'famille'], { etiquettes: ['plage', 'parc aquatique', 'toboggans'] }),
    lieu('bar-toit', ['nocturne'], { etiquettes: ['Rooftop', 'bar'] }),
    lieu('resto', ['nourriture'], { etiquettes: ['restaurant'] }),
    lieu('temple', ['culture'], { etiquettes: ['temple'] }),
  ];
  const d = voyage();
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin', { types: ['plage'] })), ['plage']);
  // un bar à midi : le type choisi prime sur « à midi, un repas » (l'ouverture reste vérifiée)
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'midi', { types: ['bar'] })), ['bar-toit']);
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'soir', { types: ['rooftop'] })), ['bar-toit']);
  // plusieurs types : l'un ou l'autre
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'matin', { types: ['temple', 'plage'] })).sort(), ['plage', 'temple']);
  // sans type : les catégories du moment, comme avant
  assert.deepEqual(ids(classerSuggestions(d, lieux, '2027-03-02', 'midi')), ['resto']);
  assert.ok(TYPES_ENVIE.every((t) => t.libelle !== ''), 'chaque type a un nom lisible');
  assert.equal(correspondAuType(lieux[1] as Lieu, 'plage'), false);
  assert.equal(correspondAuType(lieux[1] as Lieu, 'enfants'), true);
});

test('filtres intérieur / extérieur / gratuit : un lieu « mixte » ou sans réponse n\'est jamais écarté à tort', () => {
  const lieux = [
    lieu('dedans', ['culture'], { interieur: 'interieur' }),
    lieu('dehors', ['culture'], { interieur: 'exterieur' }),
    lieu('mixte', ['culture'], { interieur: 'mixte' }),
    lieu('inconnu', ['culture'], { interieur: '' }),
    lieu('gratuit', ['culture'], { prix: { min: 0, max: 0, devise: 'THB', note: '', source } }),
    lieu('payant', ['culture'], { prix: { min: 100, max: 100, devise: 'THB', note: '', source } }),
  ];
  const d = voyage();
  const a = (o: Parameters<typeof classerSuggestions>[4]) => ids(classerSuggestions(d, lieux, '2027-03-02', 'matin', o)).sort();
  assert.deepEqual(a({ interieur: 'interieur' }), ['dedans', 'gratuit', 'inconnu', 'mixte', 'payant']);
  assert.deepEqual(a({ interieur: 'exterieur' }), ['dehors', 'gratuit', 'inconnu', 'mixte', 'payant']);
  // « gratuit » : seulement ce que la fiche dit gratuit, jamais un prix inconnu
  assert.deepEqual(a({ gratuit: true }), ['gratuit']);
});

test('à moins de N km du logement : seulement les lieux dont la position est connue et assez proche', () => {
  const logement = { id: 'l1', nom: 'Logement', adresse: '', gps: { lat: 13.75, lng: 100.5 }, arrivee: { date: '2027-03-01', heure: '' }, depart: { date: '2027-03-05', heure: '' }, statut: 'confirme', notes: '' };
  const proche = lieu('proche', ['culture'], { gps: { lat: 13.76, lng: 100.5, source } });
  const loin = lieu('loin', ['culture'], { gps: { lat: 13.95, lng: 100.5, source } });
  const sans = lieu('sans', ['culture']);
  const d = voyage({ logements: [logement as never] });
  assert.deepEqual(ids(classerSuggestions(d, [proche, loin, sans], '2027-03-02', 'matin', { procheKm: 3 })), ['proche']);
  assert.deepEqual(ids(classerSuggestions(d, [proche, loin, sans], '2027-03-02', 'matin')).sort(), ['loin', 'proche', 'sans']);
});

test('« Au hasard » : un mélange reproductible qui ne perd aucune idée', () => {
  const liste = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const un = melanger(liste, aleatoireAvecGraine(2));
  assert.deepEqual([...un].sort(), liste);
  assert.deepEqual(melanger(liste, aleatoireAvecGraine(2)), un, 'même graine, même ordre');
  assert.notDeepEqual(melanger(liste, aleatoireAvecGraine(3)), un, 'une autre graine donne un autre ordre');
  assert.deepEqual(liste, ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], 'la liste d\'origine ne change pas');
});

test('l\'humeur gardée sur un créneau vient du premier type choisi', () => {
  assert.equal(humeurDesTypes([]), '');
  assert.equal(humeurDesTypes(['plage']), 'calme');
  assert.equal(humeurDesTypes(['balade', 'bar']), 'actif');
  assert.equal(humeurDesTypes(['resto']), 'gourmand');
  assert.equal(humeurDesTypes(['bar']), 'festif');
});
