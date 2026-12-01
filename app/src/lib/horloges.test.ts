// Tests des horloges du voyage et du lien de traduction. Données FICTIVES (villes inventées sur des fuseaux réels).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Donnees, Etape } from '../data/types.ts';
import { donneesVides } from '../data/defauts.ts';
import { ecartHeures, horlogesDuVoyage, heureChez, libelleEcart } from './horloges.ts';
import { langueDuJour, urlTraduction } from './traduction.ts';

const etape = (id: string, nom: string, pays: string, fuseau: string, debut: string, fin: string): Etape => ({ id, nom, pays, devise: 'XXX', fuseau, debut, fin });
const voyage = (etapes: Etape[]): Donnees => ({ ...donneesVides(), etapes });

// 1er décembre 2026, 12:00 à Bruxelles (11:00 UTC)
const MIDI_BRUXELLES = Date.UTC(2026, 11, 1, 11, 0);

test('une horloge pour la maison, puis une par fuseau, avec les villes réunies', () => {
  const d = voyage([
    etape('a', 'Ville Nord', 'Pays Un', 'Asia/Bangkok', '2026-12-05', '2026-12-08'),
    etape('b', 'Ville Sud', 'Pays Un', 'Asia/Bangkok', '2026-12-08', '2026-12-12'),
    etape('c', 'Ville Ouest', 'Pays Deux', 'Asia/Dubai', '2026-12-12', '2026-12-20'),
  ]);
  const h = horlogesDuVoyage(d);
  assert.deepEqual(h.map((x) => x.libelle), ['Bruxelles', 'Pays Un', 'Ville Ouest']);
  assert.equal(h[1]?.detail, 'Ville Nord · Ville Sud');
  assert.equal(h[2]?.detail, '');
});

test('un fuseau déjà couvert par Bruxelles ou invalide ne crée pas d\'horloge', () => {
  const d = voyage([etape('a', 'Ville Proche', 'Pays', 'Europe/Brussels', '2026-12-05', '2026-12-08'), etape('b', 'Ville Folle', 'Pays', 'Nulle/Part', '2026-12-08', '2026-12-09')]);
  assert.deepEqual(horlogesDuVoyage(d).map((x) => x.libelle), ['Bruxelles']);
});

test('heure et écart avec la maison (décembre : Bangkok +6 h, Dubaï +3 h)', () => {
  assert.equal(heureChez(MIDI_BRUXELLES, 'Europe/Brussels'), '12:00');
  assert.equal(heureChez(MIDI_BRUXELLES, 'Asia/Bangkok'), '18:00');
  assert.equal(heureChez(MIDI_BRUXELLES, 'Asia/Dubai'), '15:00');
  assert.equal(ecartHeures(MIDI_BRUXELLES, 'Asia/Bangkok'), 6);
  assert.equal(ecartHeures(MIDI_BRUXELLES, 'Asia/Dubai'), 3);
});

test('libellé de l\'écart', () => {
  assert.equal(libelleEcart(6), '+6 h');
  assert.equal(libelleEcart(-3), '−3 h');
  assert.equal(libelleEcart(5.5), '+5 h 30');
  assert.equal(libelleEcart(0), 'même heure');
  assert.equal(libelleEcart(Number.NaN), '');
});

test('la langue de traduction suit le pays de l\'étape du jour, l\'anglais sinon', () => {
  const d = voyage([
    etape('a', 'Ville Nord', 'Thaïlande', 'Asia/Bangkok', '2026-12-05', '2026-12-08'),
    etape('b', 'Ville Ouest', 'Émirats arabes unis', 'Asia/Dubai', '2026-12-08', '2026-12-12'),
    etape('c', 'Ville Lointaine', 'Autre pays', 'Asia/Tokyo', '2026-12-12', '2026-12-14'),
  ]);
  assert.equal(langueDuJour(d, '2026-12-06').code, 'th');
  assert.equal(langueDuJour(d, '2026-12-09').code, 'ar');
  assert.equal(langueDuJour(d, '2026-12-13').code, 'en');
  assert.equal(langueDuJour(d, '2027-01-01').code, 'en');
  assert.equal(langueDuJour(d, '2026-12-01').code, 'th'); // avant le départ : la langue de la première étape
});

test('le lien de traduction contient la langue demandée', () => {
  assert.match(urlTraduction('th'), /^https:\/\/translate\.google\.com\/\?sl=fr&tl=th/);
});
