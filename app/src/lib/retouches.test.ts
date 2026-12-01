// Tests des retouches (corrections retrouvées par le nom). Données FICTIVES (prénoms et lieux inventés pour l'occasion).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Donnees, Groupe, Personne, Vol } from '../data/types.ts';
import { donneesVides, personneVide } from '../data/defauts.ts';
import { validerImport, verifierElement } from '../data/validation.ts';
import { appliquerRetouches, lireRetouches, nomNormalise } from './retouches.ts';

const personne = (id: string, prenom: string): Personne => ({ ...personneVide(id), prenom });
const groupe = (id: string, nom: string, personneIds: string[]): Groupe => ({ id, nom, personneIds });
const vol = (id: string, numero: string): Vol => ({
  id, compagnie: 'Air Test', numero, reference: '', depart: { code: 'AAA', ville: 'Ville A', date: '2027-05-01', heure: '10:00', fuseau: 'Europe/Paris', terminal: '' },
  arrivee: { code: 'BBB', ville: 'Ville B', date: '2027-05-01', heure: '14:00', fuseau: 'Europe/Paris', terminal: '' }, portee: 'international', passagers: 'Alba', pourMoi: true, statut: 'a-verifier', notes: '',
});
const telephone = (partiel: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), ...partiel });

function lire(retouches: unknown) {
  const erreurs: string[] = [];
  const lues = lireRetouches(retouches, erreurs);
  return { lues, erreurs };
}

test('les noms se comparent sans accents ni majuscules', () => {
  assert.equal(nomNormalise('  Éloïse '), 'eloise');
});

test('modifier : une personne retrouvée par son prénom est renommée, le reste ne bouge pas', () => {
  const tel = telephone({ personnes: [{ ...personne('p1', 'Alba'), notes: 'Une note' }, personne('p2', 'Bruno')] });
  const { lues, erreurs } = lire([{ op: 'modifier', section: 'personnes', nom: 'alba', champs: { prenom: 'Alice' } }]);
  assert.deepEqual(erreurs, []);
  const { donnees, rapports } = appliquerRetouches(tel, lues, verifierElement);
  assert.deepEqual(donnees.personnes.map((p) => p.prenom), ['Alice', 'Bruno']);
  assert.equal(donnees.personnes[0]?.notes, 'Une note');
  assert.equal(donnees.personnes[0]?.id, 'p1');
  assert.equal(rapports[0]?.ton, 'ok');
});

test('modifier : un vol retrouvé par son identifiant change de statut et de passagers seulement', () => {
  const tel = telephone({ vols: [vol('v1', 'AT100')] });
  const { lues } = lire([{ op: 'modifier', section: 'vols', id: 'v1', champs: { statut: 'confirme', passagers: 'Alba, Bruno' } }]);
  const { donnees, rapports } = appliquerRetouches(tel, lues, verifierElement);
  assert.equal(donnees.vols[0]?.statut, 'confirme');
  assert.equal(donnees.vols[0]?.passagers, 'Alba, Bruno');
  assert.equal(donnees.vols[0]?.numero, 'AT100');
  assert.equal(donnees.vols[0]?.depart.heure, '10:00');
  assert.equal(rapports[0]?.ton, 'ok');
});

test('modifier : un élément introuvable est signalé sans rien casser', () => {
  const tel = telephone({ personnes: [personne('p1', 'Alba')] });
  const { lues } = lire([{ op: 'modifier', section: 'personnes', nom: 'Fantôme', champs: { prenom: 'X' } }]);
  const { donnees, rapports } = appliquerRetouches(tel, lues, verifierElement);
  assert.deepEqual(donnees, tel);
  assert.equal(rapports[0]?.ton, 'introuvable');
});

test('modifier : une valeur refusée par le contrôle bloque la retouche', () => {
  const tel = telephone({ vols: [vol('v1', 'AT100')] });
  const { lues } = lire([{ op: 'modifier', section: 'vols', id: 'v1', champs: { statut: 'nimportequoi' } }]);
  const { donnees, rapports } = appliquerRetouches(tel, lues, verifierElement);
  assert.equal(donnees.vols[0]?.statut, 'a-verifier');
  assert.equal(rapports[0]?.ton, 'erreur');
});

test('modifier : « sauf » évite de retoucher un groupe déjà créé par une précédente importation', () => {
  const tel = telephone({ groupes: [groupe('g-nouveau', 'Équipe', ['p1']), groupe('g-ancien', 'Équipe', ['p1', 'p2'])] });
  const { lues } = lire([{ op: 'modifier', section: 'groupes', nom: 'Équipe', sauf: ['g-nouveau'], champs: { nom: 'Vieille équipe' } }]);
  const { donnees } = appliquerRetouches(tel, lues, verifierElement);
  assert.deepEqual(donnees.groupes.map((g) => g.nom), ['Équipe', 'Vieille équipe']);
  assert.equal(donnees.groupes[0]?.id, 'g-nouveau');
});

test('groupe : les membres viennent des groupes cités, plus les personnes ajoutées, moins les exclues', () => {
  const tel = telephone({
    personnes: [personne('p1', 'Alba'), personne('p2', 'Bruno'), personne('p3', 'Carla'), personne('p4', 'Dario')],
    groupes: [groupe('g1', 'Tous', ['p1', 'p2', 'p3'])],
  });
  const { lues } = lire([{ op: 'groupe', id: 'g2', nom: 'Presque tous', membresDe: ['tous'], ajouter: ['Dario'], sans: ['Bruno', 'Inconnu'] }]);
  const { donnees, rapports } = appliquerRetouches(tel, lues, verifierElement);
  assert.deepEqual(donnees.groupes.find((g) => g.id === 'g2')?.personneIds, ['p1', 'p3', 'p4']);
  assert.equal(rapports[0]?.ton, 'ok');
  // une personne à exclure qui n'existe pas dans le téléphone est signalée (peut-être déjà renommée)
  assert.match(rapports[1]?.texte ?? '', /Inconnu/);
});

test('groupe : appliqué deux fois, il ne crée pas de doublon', () => {
  const tel = telephone({ personnes: [personne('p1', 'Alba')], groupes: [groupe('g1', 'Tous', ['p1'])] });
  const { lues } = lire([{ op: 'groupe', id: 'g2', nom: 'Copie', membresDe: ['Tous'] }]);
  const une = appliquerRetouches(tel, lues, verifierElement).donnees;
  const deux = appliquerRetouches(une, lues, verifierElement).donnees;
  assert.equal(deux.groupes.length, 2);
});

test('groupe : un groupe ou une personne introuvable est signalé, le reste est créé', () => {
  const tel = telephone({ personnes: [personne('p1', 'Alba')] });
  const { lues } = lire([{ op: 'groupe', id: 'g2', nom: 'Nouveau', membresDe: ['Absent'], ajouter: ['Alba', 'Zoé'] }]);
  const { donnees, rapports } = appliquerRetouches(tel, lues, verifierElement);
  assert.deepEqual(donnees.groupes[0]?.personneIds, ['p1']);
  assert.equal(rapports.some((r) => r.ton === 'introuvable'), true);
});

test('la lecture du fichier refuse une retouche mal formée', () => {
  assert.ok(lire([{ op: 'modifier', section: 'personnes', champs: { prenom: 'X' } }]).erreurs.length > 0); // ni id ni nom
  assert.ok(lire([{ op: 'modifier', section: 'meteo', nom: 'x', champs: { a: 1 } }]).erreurs.length > 0); // section inconnue
  assert.ok(lire([{ op: 'modifier', section: 'vols', id: 'v', champs: { id: 'autre' } }]).erreurs.length > 0); // on ne change pas l'id
  assert.ok(lire([{ op: 'groupe', nom: 'Sans id' }]).erreurs.length > 0);
  assert.ok(lire([{ op: 'supprimer' }]).erreurs.length > 0);
  assert.ok(lire('pas une liste').erreurs.length > 0);
});

test('un fichier avec des retouches (et rien d\'autre) est valide en fusion, refusé hors fusion', () => {
  const retouches = [{ op: 'modifier', section: 'personnes', nom: 'Alba', champs: { prenom: 'Alice' } }];
  const ok = validerImport({ format: 'on-fait-quoi', version: 1, mode: 'fusion', retouches });
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.retouches.length, 1);
  assert.equal(validerImport({ format: 'on-fait-quoi', version: 1, retouches }).ok, false);
});
