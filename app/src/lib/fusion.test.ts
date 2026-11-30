// Tests de l'import par fusion. Données FICTIVES (prénoms et lieux inventés pour l'occasion).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Creneau, Donnees, Logement, Tache } from '../data/types.ts';
import { donneesVides, personneVide } from '../data/defauts.ts';
import { validerImport } from '../data/validation.ts';
import { comparerFusion, fusionner, problemesApresFusion } from './fusion.ts';

const tache = (id: string, extra: Partial<Tache> = {}): Tache => ({ id, titre: `Tâche ${id}`, liste: 'reste-a-faire', dateSouhaitee: '', echeance: '', fait: false, faitLe: '', note: '', lien: '', ...extra });
const logement = (id: string, extra: Partial<Logement> = {}): Logement => ({
  id, etapeId: 'e1', nom: `Logement ${id}`, statut: 'a-trouver', lien: '', adresse: '', gps: null,
  arrivee: { date: '2027-05-01', heure: '' }, depart: { date: '2027-05-02', heure: '' }, reference: '', notes: '', ...extra,
});
const creneau = (id: string, extra: Partial<Creneau> = {}): Creneau => ({
  id, jour: '2027-05-01', periode: '', debut: '', fin: '', fuseau: 'Europe/Paris', titre: `Créneau ${id}`, note: '', statut: 'prevu', humeur: '',
  participants: [], budgetEstime: null, budgetReel: null, devise: '', dureeMin: null, planBDe: '', lieuId: '', fixe: false, typeEvenement: '', ...extra,
});
const telephone = (partiel: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), ...partiel });

test('la fusion ajoute les éléments nouveaux et ne supprime rien', () => {
  const tel = telephone({ taches: [tache('a'), tache('b')] });
  const apres = fusionner(tel, { taches: [tache('c')] });
  assert.deepEqual(apres.taches.map((t) => t.id), ['a', 'b', 'c']);
});

test('un élément du fichier remplace celui du téléphone qui a le même identifiant, à la même place', () => {
  const tel = telephone({ logements: [logement('x'), logement('y')] });
  const apres = fusionner(tel, { logements: [logement('x', { nom: 'Nouveau nom', statut: 'reserve' })] });
  assert.deepEqual(apres.logements.map((l) => l.id), ['x', 'y']);
  assert.equal(apres.logements[0]?.nom, 'Nouveau nom');
  assert.equal(apres.logements[0]?.statut, 'reserve');
});

test('une tâche cochée dans le téléphone reste cochée, même si le fichier la présente comme à faire', () => {
  const tel = telephone({ taches: [tache('a', { fait: true, faitLe: '2027-04-01' })] });
  const apres = fusionner(tel, { taches: [tache('a', { titre: 'Titre mis à jour' })] });
  assert.equal(apres.taches[0]?.fait, true);
  assert.equal(apres.taches[0]?.faitLe, '2027-04-01');
  assert.equal(apres.taches[0]?.titre, 'Titre mis à jour');
});

test('une tâche cochée dans le fichier se coche dans le téléphone', () => {
  const tel = telephone({ taches: [tache('a')] });
  const apres = fusionner(tel, { taches: [tache('a', { fait: true, faitLe: '2027-04-02' })] });
  assert.equal(apres.taches[0]?.fait, true);
  assert.equal(apres.taches[0]?.faitLe, '2027-04-02');
});

test('« qui est là un jour » : on ajoute les personnes du fichier à celles du téléphone, sans en retirer', () => {
  const tel = telephone({ joursPlan: [{ jour: '2027-05-01', participants: ['p1', 'p2'] }] });
  const apres = fusionner(tel, {
    joursPlan: [
      { jour: '2027-05-01', participants: ['p1', 'p3'] },
      { jour: '2027-05-02', participants: ['p3'] },
    ],
  });
  assert.deepEqual(apres.joursPlan, [
    { jour: '2027-05-01', participants: ['p1', 'p2', 'p3'] },
    { jour: '2027-05-02', participants: ['p3'] },
  ]);
});

test('les sections absentes du fichier ne sont pas touchées', () => {
  const tel = telephone({ taches: [tache('a')], creneaux: [creneau('c')], personnes: [personneVide('p1', 'Alex')] });
  const apres = fusionner(tel, { personnes: [personneVide('p2', 'Sam')] });
  assert.equal(apres.taches.length, 1);
  assert.equal(apres.creneaux.length, 1);
  assert.deepEqual(apres.personnes.map((p) => p.id), ['p1', 'p2']);
});

test('fusionner deux fois le même fichier donne le même résultat (rien ne se duplique)', () => {
  const tel = telephone({ taches: [tache('a')] });
  const fichier = { taches: [tache('b')], joursPlan: [{ jour: '2027-05-01', participants: ['p1'] }] };
  const une = fusionner(tel, fichier);
  const deux = fusionner(une, fichier);
  assert.deepEqual(deux, une);
});

test('la comparaison dit ce qui est nouveau, modifié ou déjà présent', () => {
  const tel = telephone({ taches: [tache('a'), tache('b', { titre: 'Ancien' })] });
  const lignes = comparerFusion(tel, { taches: [tache('a'), tache('b', { titre: 'Nouveau' }), tache('c')] });
  const l = lignes.find((x) => x.cle === 'taches');
  assert.deepEqual(l?.nouveaux, ['Tâche c']);
  assert.deepEqual(l?.modifies, ['Nouveau']);
  assert.equal(l?.inchanges, 1);
});

test('la comparaison reconnaît un fichier déjà fusionné : rien de nouveau, rien de modifié', () => {
  const fichier = { taches: [tache('a')], personnes: [personneVide('p1', 'Alex')], joursPlan: [{ jour: '2027-05-01', participants: ['p1'] }] };
  const tel = fusionner(telephone(), fichier);
  for (const l of comparerFusion(tel, fichier)) {
    assert.deepEqual(l.nouveaux, [], l.libelle);
    assert.deepEqual(l.modifies, [], l.libelle);
  }
});

test('après la fusion, un logement doit renvoyer à une étape qui existe, un jour à des personnes qui existent', () => {
  const tel = telephone({ etapes: [{ id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'EUR', fuseau: 'Europe/Paris', debut: '2027-05-01', fin: '2027-05-03' }], personnes: [personneVide('p1', 'Alex')] });
  const bon = { logements: [logement('x')], joursPlan: [{ jour: '2027-05-01', participants: ['p1'] }] };
  assert.deepEqual(problemesApresFusion(fusionner(tel, bon), bon), []);
  const mauvais = { logements: [logement('y', { etapeId: 'inconnue' })], joursPlan: [{ jour: '2027-05-01', participants: ['p9'] }] };
  const p = problemesApresFusion(fusionner(tel, mauvais), mauvais);
  assert.equal(p.length, 2);
});

test('un plan B dont le créneau principal est déjà dans le téléphone est accepté après la fusion', () => {
  const tel = telephone({ creneaux: [creneau('principal')] });
  const fichier = { creneaux: [creneau('b', { planBDe: 'principal' })] };
  assert.deepEqual(problemesApresFusion(fusionner(tel, fichier), fichier), []);
  const orphelin = { creneaux: [creneau('b', { planBDe: 'absent' })] };
  assert.equal(problemesApresFusion(fusionner(tel, orphelin), orphelin).length, 1);
});

// ---------- validation du fichier en mode fusion ----------

const entete = { format: 'on-fait-quoi', version: 1 };

test('un fichier en mode fusion est reconnu comme tel', () => {
  const r = validerImport({ ...entete, mode: 'fusion', taches: [{ id: 'a', titre: 'Faire A' }] });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.fusion, true);
});

test('sans mode, ou en mode remplacement, le fichier remplace (comportement d\'avant)', () => {
  for (const mode of [undefined, 'remplacement']) {
    const r = validerImport({ ...entete, ...(mode ? { mode } : {}), taches: [{ id: 'a', titre: 'Faire A' }] });
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.fusion, false);
  }
});

test('un mode inconnu est refusé', () => {
  assert.equal(validerImport({ ...entete, mode: 'magie', taches: [{ id: 'a', titre: 'A' }] }).ok, false);
});

test('la fusion refuse les vols, compteurs et réglages (import normal pour ceux-là)', () => {
  const r = validerImport({ ...entete, mode: 'fusion', reglages: {}, taches: [{ id: 'a', titre: 'A' }] });
  assert.equal(r.ok, false);
});

test('en fusion, des logements sans étapes dans le fichier sont acceptés (les étapes sont déjà dans le téléphone)', () => {
  const brut = { ...entete, logements: [{ id: 'l', etapeId: 'e1', nom: 'Logement L', arrivee: { date: '2027-05-01' }, depart: { date: '2027-05-02' } }] };
  assert.equal(validerImport(brut).ok, false, 'sans fusion, les étapes sont obligatoires');
  assert.equal(validerImport({ ...brut, mode: 'fusion' }).ok, true);
});

test('en fusion, des participants déjà connus du téléphone sont acceptés', () => {
  const brut = { ...entete, mode: 'fusion', personnes: [{ id: 'p2', prenom: 'Sam' }], joursPlan: [{ jour: '2027-05-01', participants: ['p1', 'p2'] }] };
  assert.equal(validerImport(brut).ok, true);
  const sansFusion = { ...brut, mode: undefined };
  assert.equal(validerImport(sansFusion).ok, false, 'sans fusion, « p1 » doit être dans le fichier');
});

test('la rubrique d\'une tâche (liste « À emporter ») est lue, et vide quand elle manque', () => {
  const r = validerImport({ ...entete, taches: [{ id: 'a', titre: 'Chargeur', liste: 'a-emporter', categorie: 'Électronique' }, { id: 'b', titre: 'Autre', liste: 'a-emporter' }] });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.donnees.taches?.[0]?.categorie, 'Électronique');
    assert.equal(r.donnees.taches?.[1]?.categorie ?? '', '');
  }
});
