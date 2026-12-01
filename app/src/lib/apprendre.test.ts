// Tests de « À prendre aujourd'hui » et du plan à envoyer. Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Categorie, Creneau, Donnees, Etape, Lieu, Vol } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { aPrendreLe } from './apprendre.ts';
import { creneauxImposes } from './planning.ts';
import { planDuJourTexte } from './planTexte.ts';

const etape: Etape = { id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'XXX', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-06' };
const source = { lien: 'https://exemple.test', libelle: 'Source test', consulteLe: '2026-12-01', officielle: true };
const lieu = (id: string, categories: Categorie[], extra: Partial<Lieu> = {}): Lieu => ({
  id, nom: `Lieu ${id}`, zone: 'Ville A', fuseau: 'Asia/Bangkok', quartier: '', adresse: '', gps: null, categories, etiquettes: [], incontournable: null, description: '', duree: null, prix: null, horaires: null,
  reservation: null, tenue: null, interieur: '', public: null, attention: [], acces: [], lienOfficiel: '', verifieLe: '', notes: '', ...extra,
});
const creneau = (id: string, extra: Partial<Creneau> = {}): Creneau => ({
  id, jour: '2027-03-03', periode: 'matin', debut: '', fin: '', fuseau: 'Asia/Bangkok', titre: `Créneau ${id}`, note: '', statut: 'prevu', humeur: '', participants: [], budgetEstime: null, budgetReel: null, devise: '', dureeMin: null, planBDe: '', lieuId: '', fixe: false, typeEvenement: '', ...extra,
});
const voyage = (extra: Partial<Donnees> = {}): Donnees => ({ ...donneesVides(), etapes: [etape], ...extra });
const jours = ['2027-03-02', '2027-03-03', '2027-03-04'];

test('à prendre : plage, marche, tenue et réservation des fiches, espèces quand un prix est en monnaie locale', () => {
  const lieux = [
    lieu('plage', ['plages']),
    lieu('temple', ['culture'], { tenue: { texte: 'épaules et genoux couverts', source }, reservation: { necessaire: true, lien: '', note: '', source }, prix: { min: 100, max: 100, devise: 'THB', note: '', source } }),
    lieu('rando', ['nature']),
  ];
  const d = voyage({ creneaux: [creneau('a', { lieuId: 'plage' }), creneau('b', { periode: 'midi', lieuId: 'temple' }), creneau('c', { periode: 'soir', lieuId: 'rando' })] });
  const textes = aPrendreLe(d, '2027-03-03', creneauxImposes(d), lieux).map((x) => x.texte);
  assert.ok(textes.some((t) => /Maillot/.test(t)));
  assert.ok(textes.some((t) => /Chaussures/.test(t)));
  assert.ok(textes.some((t) => /épaules et genoux couverts/.test(t)));
  assert.ok(textes.some((t) => /Confirmation de réservation : Lieu temple/.test(t)));
  assert.ok(textes.some((t) => /Espèces en THB/.test(t)));
});

test('à prendre : jour de vol = passeport ; rien de prévu = rien à prendre ; un fait ou annulé ne compte pas', () => {
  const vol: Vol = { id: 'v1', compagnie: '', numero: 'XX1', reference: '', depart: { code: 'BKK', ville: 'A', date: '2027-03-04', heure: '10:00', fuseau: 'Asia/Bangkok', terminal: '' }, arrivee: { code: 'BRU', ville: 'B', date: '2027-03-04', heure: '18:00', fuseau: 'Europe/Brussels', terminal: '' }, portee: 'international', passagers: '', pourMoi: true, statut: 'confirme', notes: '' };
  const d = voyage({ vols: [vol], creneaux: [creneau('a', { lieuId: 'plage', statut: 'annule' })] });
  assert.ok(aPrendreLe(d, '2027-03-04', creneauxImposes(d), [lieu('plage', ['plages'])]).some((x) => /Passeport/.test(x.texte)));
  assert.deepEqual(aPrendreLe(d, '2027-03-03', creneauxImposes(d), [lieu('plage', ['plages'])]), []);
});

test('plan à envoyer : des puces, des heures, aucune phrase ; un repas manquant est « à décider »', () => {
  const d = voyage({ creneaux: [creneau('a', { debut: '10:00', titre: 'Visite du marché' })] });
  const texte = planDuJourTexte(d, '2027-03-03', creneauxImposes(d), [], jours);
  const lignes = texte.split('\n');
  assert.match(lignes[0] ?? '', /^PLAN MER\.? 03\/03\/2027 \| Ville A$/i);
  assert.ok(lignes.includes('• 10:00 Visite du marché'));
  assert.ok(lignes.includes('• 12:30 Déjeuner : à décider'));
  assert.equal(lignes[lignes.length - 1], 'FIN');
  assert.ok(lignes.slice(1, -1).every((l) => l.startsWith('• ')));
});
