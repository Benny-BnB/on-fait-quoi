// Tests de l'outil « Que prendre ? ». Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { donneesVides } from '../data/defauts.ts';
import type { Categorie, Creneau, Donnees, Etape, Lieu, Tache } from '../data/types.ts';
import { conditionsManuelles } from './conditions.ts';
import { creneauxImposes } from './planning.ts';
import { queFairePrendre } from './sac.ts';
import { contexteDuJour } from './tenue.ts';
import { affairesDeLaValise } from './valise.ts';

const etape: Etape = { id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'XXX', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-06' };
const source = { lien: 'https://exemple.test', libelle: 'Source test', consulteLe: '2026-12-01', officielle: true };
const lieu = (id: string, categories: Categorie[], extra: Partial<Lieu> = {}): Lieu => ({
  id, nom: `Lieu ${id}`, zone: 'Ville A', fuseau: 'Asia/Bangkok', quartier: '', adresse: '', gps: null, categories, etiquettes: [], incontournable: null, description: '', duree: null, prix: null, horaires: null,
  reservation: null, tenue: null, interieur: '', public: null, attention: [], acces: [], lienOfficiel: '', verifieLe: '', notes: '', ...extra,
});
const creneau = (id: string, extra: Partial<Creneau> = {}): Creneau => ({
  id, jour: '2027-03-03', periode: 'matin', debut: '', fin: '', fuseau: 'Asia/Bangkok', titre: `Créneau ${id}`, note: '', statut: 'prevu', humeur: '', participants: [], budgetEstime: null, budgetReel: null, devise: '', dureeMin: null, planBDe: '', lieuId: '', fixe: false, typeEvenement: '', ...extra,
});
const tache = (id: string, titre: string): Tache => ({ id, titre, liste: 'a-emporter', dateSouhaitee: '', echeance: '', fait: false, faitLe: '', note: '', lien: '' });
const voyage = (titres: string[], creneaux: Creneau[] = []): Donnees => ({ ...donneesVides(), etapes: [etape], taches: titres.map((t, i) => tache(`t${i}`, t)), creneaux });
const J = '2027-03-03';

function sacDe(d: Donnees, lieux: Lieu[], c = conditionsManuelles(J, 'chaud', 'non') as ReturnType<typeof conditionsManuelles> | null) {
  const imposes = creneauxImposes(d);
  return queFairePrendre(d, J, imposes, lieux, c, affairesDeLaValise(d), contexteDuJour(d, J, imposes, lieux));
}
const textes = (s: ReturnType<typeof sacDe>) => s.dansLeSac.map((x) => x.texte);

test('que prendre : plage, soirée, réservation et prix en monnaie locale', () => {
  const lieux = [
    lieu('plage', ['plages']),
    lieu('resto', ['nourriture'], { reservation: { necessaire: true, lien: '', note: '', source }, prix: { min: 300, max: 300, devise: 'THB', note: '', source } }),
  ];
  const d = voyage(['Maillot de bain', 'Serviette'], [creneau('a', { lieuId: 'plage' }), creneau('b', { periode: 'soir', lieuId: 'resto' })]);
  const s = sacDe(d, lieux, conditionsManuelles(J, 'tres-chaud', 'possible'));
  const t = textes(s);
  assert.ok(t.includes('Maillot de bain'));
  assert.ok(t.includes('Serviette'));
  assert.ok(t.includes('Eau'));
  assert.ok(t.includes('Crème solaire'));
  assert.ok(t.includes('Poncho, k-way ou parapluie'));
  assert.ok(t.some((x) => /Espèces en THB/.test(x)));
  assert.ok(s.avantDeSortir.some((x) => /Confirmation de réservation : Lieu resto/.test(x.texte)));
  assert.match(s.resume, /2 moments prévus \(la plage, une soirée\)\. Météo : /);
});

test('que prendre : chaque objet indique s\'il est dans la valise, seulement quand la valise est lisible', () => {
  const lieux = [lieu('plage', ['plages'])];
  const d = voyage(['Maillot de bain', 'T-shirts'], [creneau('a', { lieuId: 'plage' })]);
  const s = sacDe(d, lieux);
  assert.equal(s.valiseConnue, true);
  assert.deepEqual(s.dansLeSac.find((x) => x.cle === 'maillot')?.valise, { statut: 'oui', titre: 'Maillot de bain' });
  assert.deepEqual(s.dansLeSac.find((x) => x.cle === 'serviette')?.valise, { statut: 'non' });
  assert.equal(s.dansLeSac.find((x) => x.cle === 'eau')?.valise, undefined, 'l\'eau ne se cherche pas dans la valise');
  const avecGourde = sacDe(voyage(['Gourde', 'T-shirts'], [creneau('a', { lieuId: 'plage' })]), lieux);
  assert.deepEqual(avecGourde.dansLeSac.find((x) => x.cle === 'eau')?.valise, { statut: 'oui', titre: 'Gourde' });
  const sansValise = sacDe(voyage([], [creneau('a', { lieuId: 'plage' })]), lieux);
  assert.equal(sansValise.valiseConnue, false);
  assert.ok(sansValise.dansLeSac.every((x) => x.valise === undefined));
});

test('que prendre : journée longue = batterie et recharge ; objet de la valise reconnu ; consigne de tenue de la fiche', () => {
  const lieux = [lieu('temple', ['culture'], { tenue: { texte: 'Genoux couverts', source } })];
  const d = voyage(['Passeport', 'Paréo'], [creneau('a', { lieuId: 'temple' }), creneau('b', { periode: 'apres-midi' }), creneau('c', { periode: 'soir' })]);
  const s = sacDe(d, lieux, conditionsManuelles(J, 'doux', 'non'));
  assert.ok(s.dansLeSac.some((x) => x.cle === 'batterie' && /Journée longue : 3 moments/.test(x.pourquoi)));
  assert.ok(s.avantDeSortir.some((x) => x.cle === 'recharge'));
  assert.ok(s.dansLeSac.some((x) => x.cle === 'couvrant' && x.valise?.statut === 'oui'));
  assert.deepEqual(s.consignes, ['Lieu temple : Genoux couverts']);
});

test('que prendre : rien de prévu et pas de météo = les bases seulement, sans objet de pluie ni de soleil', () => {
  const s = sacDe(voyage(['T-shirts']), [], null);
  assert.equal(s.resume, 'Rien de prévu ce jour : voici les bases.');
  assert.deepEqual(textes(s), ['Téléphone chargé et batterie externe']);
  assert.equal(s.avantDeSortir.length, 0);
});
