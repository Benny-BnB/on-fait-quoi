// Tests de l'outil « Tenue » et du contexte du jour. Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { donneesVides } from '../data/defauts.ts';
import type { Categorie, Creneau, Donnees, Etape, Lieu, Tache } from '../data/types.ts';
import { conditionsManuelles } from './conditions.ts';
import type { Conditions } from './conditions.ts';
import { creneauxImposes } from './planning.ts';
import { CONTEXTE_VIDE, chaleurCible, composerTenue, contexteDuJour } from './tenue.ts';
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
const voyage = (titres: string[], extra: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), etapes: [etape], taches: titres.map((t, i) => tache(`t${i}`, t)), ...extra });
const VALISE = ['Débardeurs', 'T-shirts', 'Chemises à manches longues', 'Pull', 'Shorts', 'Pantalons fins', 'Jeans', 'Tongs', 'Sandales', 'Baskets', 'Veste légère', 'K-way', 'Casquette', 'Lunettes de soleil', 'Crème solaire', 'Maillots de bain', 'Serviette de plage', 'Paréo'];
const choix = (t: ReturnType<typeof composerTenue>, role: string) => t.pieces.find((p) => p.role === role)?.choix.titre;
const conditions = (chaleur: 'tres-chaud' | 'chaud' | 'doux' | 'frais', pluie: 'non' | 'possible' | 'probable' = 'non'): Conditions => conditionsManuelles('2027-03-03', chaleur, pluie);

test('tenue : la chaleur cible suit la température ressentie', () => {
  assert.equal(chaleurCible(33), 0);
  assert.equal(chaleurCible(27), 1);
  assert.equal(chaleurCible(20), 2);
  assert.equal(chaleurCible(10), 3);
});

test('tenue : par grande chaleur, haut et bas légers, et protection du soleil', () => {
  const t = composerTenue(conditions('tres-chaud'), affairesDeLaValise(voyage(VALISE)), CONTEXTE_VIDE);
  assert.equal(t.etat, 'ok');
  assert.equal(choix(t, 'haut'), 'Débardeurs');
  assert.equal(choix(t, 'bas'), 'Shorts');
  assert.equal(choix(t, 'chaussures'), 'Sandales');
  assert.equal(choix(t, 'tete'), 'Casquette');
  assert.equal(choix(t, 'creme'), 'Crème solaire');
  assert.equal(choix(t, 'pluie'), undefined, 'pas de pluie annoncée : pas d\'imperméable');
});

test('tenue : au frais, des vêtements chauds, une couche, un pantalon', () => {
  const t = composerTenue(conditions('frais'), affairesDeLaValise(voyage(VALISE)), CONTEXTE_VIDE);
  assert.equal(choix(t, 'haut'), 'Pull');
  assert.equal(choix(t, 'bas'), 'Jeans');
  assert.equal(choix(t, 'chaussures'), 'Baskets');
  assert.equal(choix(t, 'couche'), 'Pull');
  assert.equal(choix(t, 'tete'), undefined);
});

test('tenue : sous la pluie probable, un imperméable et pas de tongs ; pluie possible = au cas où', () => {
  const t = composerTenue(conditions('chaud', 'probable'), affairesDeLaValise(voyage(['Tongs', 'Sandales', 'K-way', 'Shorts', 'T-shirts'])), CONTEXTE_VIDE);
  assert.equal(choix(t, 'pluie'), 'K-way');
  assert.equal(t.pieces.find((p) => p.role === 'pluie')?.quand, 'journee');
  assert.equal(choix(t, 'chaussures'), 'Sandales');
  const possible = composerTenue(conditions('chaud', 'possible'), affairesDeLaValise(voyage(['K-way', 'Shorts', 'T-shirts'])), CONTEXTE_VIDE);
  assert.equal(possible.pieces.find((p) => p.role === 'pluie')?.quand, 'au-cas-ou');
});

test('tenue : la plage ajoute maillot et serviette ; une fiche qui demande de couvrir épaules et genoux écarte débardeur et short', () => {
  const ctx = { ...CONTEXTE_VIDE, plage: true, couvrants: [{ lieu: 'Lieu temple', texte: 'épaules et genoux couverts' }] };
  const t = composerTenue(conditions('tres-chaud'), affairesDeLaValise(voyage(VALISE)), ctx);
  assert.equal(choix(t, 'maillot'), 'Maillots de bain');
  assert.equal(choix(t, 'serviette'), 'Serviette de plage');
  assert.equal(choix(t, 'haut'), 'T-shirts');
  assert.equal(choix(t, 'bas'), 'Pantalons fins');
  assert.equal(choix(t, 'couvrant'), 'Paréo');
  assert.deepEqual(t.notes, ['Lieu temple : épaules et genoux couverts']);
});

test('tenue : sans bas qui couvre les genoux, on le dit au lieu de cacher le problème', () => {
  const ctx = { ...CONTEXTE_VIDE, couvrants: [{ lieu: 'Lieu temple', texte: 'genoux couverts' }] };
  const t = composerTenue(conditions('chaud'), affairesDeLaValise(voyage(['T-shirts', 'Shorts', 'Sandales'])), ctx);
  assert.equal(choix(t, 'bas'), 'Shorts');
  assert.match(t.pieces.find((p) => p.role === 'bas')?.pourquoi ?? '', /pas de bas qui couvre les genoux/);
});

test('tenue : ce qui manque dans la valise est signalé (jamais inventé)', () => {
  const t = composerTenue(conditions('chaud', 'probable'), affairesDeLaValise(voyage(['T-shirts', 'Shorts'])), CONTEXTE_VIDE);
  const manquants = t.manques.map((m) => m.role);
  assert.ok(manquants.includes('chaussures'));
  assert.ok(manquants.includes('pluie'));
  assert.equal(t.manques.find((m) => m.role === 'pluie')?.important, true);
});

test('tenue : une robe suffit quand il n\'y a ni haut ni bas', () => {
  const t = composerTenue(conditions('chaud'), affairesDeLaValise(voyage(['Robes d\'été', 'Sandales'])), CONTEXTE_VIDE);
  assert.equal(choix(t, 'robe'), 'Robes d\'été');
  assert.equal(choix(t, 'haut'), undefined);
  assert.ok(!t.manques.some((m) => m.role === 'haut' || m.role === 'bas'));
});

test('tenue : valise vide ou illisible = un état clair, pas une tenue inventée', () => {
  assert.equal(composerTenue(conditions('chaud'), [], CONTEXTE_VIDE).etat, 'valise-vide');
  const t = composerTenue(conditions('chaud'), affairesDeLaValise(voyage(['Livre', 'Carnet'])), CONTEXTE_VIDE);
  assert.equal(t.etat, 'rien-reconnu');
  assert.equal(t.pieces.length, 0);
});

test('tenue : le soir frais ajoute une couche ; jour de vol aussi', () => {
  const frais = { ...conditions('chaud'), soir: 19 };
  assert.equal(composerTenue(frais, affairesDeLaValise(voyage(['Veste légère', 'Shorts', 'T-shirts'])), CONTEXTE_VIDE).pieces.find((p) => p.role === 'couche')?.quand, 'soir');
  const vol = composerTenue(conditions('tres-chaud'), affairesDeLaValise(voyage(['Veste légère', 'Shorts', 'T-shirts'])), { ...CONTEXTE_VIDE, vol: true });
  assert.equal(choix(vol, 'couche'), 'Veste légère');
});

test('contexte du jour : plage, marche, soirée, tenue demandée par une fiche ; un moment fait ou annulé ne compte pas', () => {
  const lieux = [
    lieu('plage', ['plages']),
    lieu('temple', ['culture'], { tenue: { texte: 'Épaules et genoux couverts', source } }),
    lieu('rando', ['nature']),
    lieu('resto', ['nourriture'], { tenue: { texte: 'Tenue correcte', source } }),
  ];
  const d = voyage([], { creneaux: [creneau('a', { lieuId: 'plage' }), creneau('b', { periode: 'midi', lieuId: 'temple' }), creneau('c', { periode: 'soir', lieuId: 'rando' }), creneau('d', { periode: 'soir', lieuId: 'resto', statut: 'annule' }), creneau('e', { periode: 'apres-midi', lieuId: 'plage', statut: 'fait' })] });
  const ctx = contexteDuJour(d, '2027-03-03', creneauxImposes(d), lieux);
  assert.equal(ctx.plage, true);
  assert.equal(ctx.marche, true);
  assert.equal(ctx.nature, true);
  assert.equal(ctx.soiree, true);
  assert.equal(ctx.periodes, 2, 'matin (avec midi) et soir');
  assert.deepEqual(ctx.couvrants, [{ lieu: 'Lieu temple', texte: 'Épaules et genoux couverts' }]);
  const vide = contexteDuJour(d, '2027-03-05', creneauxImposes(d), lieux);
  assert.deepEqual(vide, CONTEXTE_VIDE);
});
