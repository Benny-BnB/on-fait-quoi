import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Creneau, Lieu } from '../data/types.ts';
import type { ElementJour } from './creneaux.ts';
import { ARRETS_MAX, arretsDuJour, liensItineraireJour } from './itineraire.ts';

const lieu = (id: string, lat: number, lng: number | null): Lieu =>
  ({ id, nom: `Lieu ${id}`, gps: lng === null ? null : { lat, lng, source: { titre: 't', url: '', date: '2030-01-01' } } }) as unknown as Lieu;
const el = (i: number, lieuId: string, statut: Creneau['statut'] = 'prevu'): ElementJour =>
  ({ cle: `c${i}`, tri: i, libre: { id: `c${i}`, lieuId, statut } as Creneau, alternatif: undefined }) as ElementJour;

const lieux = [lieu('a', 1, 2), lieu('b', 3, 4), lieu('c', 5, 6), lieu('sans', 0, null)];

test('les lieux du jour sont pris dans l\'ordre, sans ce qui est fait, annulé ou sans position', () => {
  const it = arretsDuJour([el(1, 'a'), el(2, 'sans'), el(3, 'b', 'fait'), el(4, 'c'), el(5, ''), el(6, 'inconnu')], lieux, null);
  assert.deepEqual(it.arrets.map((a) => a.nom), ['Lieu a', 'Lieu c']);
  assert.equal(it.depart, null);
});

test('le logement sert de départ seulement s\'il a une position', () => {
  assert.deepEqual(arretsDuJour([el(1, 'a')], lieux, { nom: 'Logement', gps: { lat: 9, lng: 9 } }).depart?.point, { lat: 9, lng: 9 });
  assert.equal(arretsDuJour([el(1, 'a')], lieux, { nom: 'Logement', gps: null }).depart, null);
});

test('un même lieu deux fois de suite ne compte qu\'une fois', () => {
  assert.equal(arretsDuJour([el(1, 'a'), el(2, 'a')], lieux, null).arrets.length, 1);
});

test('au-delà de dix arrêts, le reste est coupé et compté', () => {
  const beaucoup = Array.from({ length: 12 }, (_, i) => lieu(`l${i}`, i, i + 100));
  const it = arretsDuJour(beaucoup.map((l, i) => el(i, l.id)), beaucoup, null);
  assert.equal(it.arrets.length, ARRETS_MAX);
  assert.equal(it.coupes, 2);
});

test('sans lieu, pas de lien', () => {
  assert.equal(liensItineraireJour({ depart: null, arrets: [], coupes: 0 }), null);
});

test('les liens suivent l\'ordre : départ, étapes, destination', () => {
  const it = arretsDuJour([el(1, 'a'), el(2, 'b'), el(3, 'c')], lieux, { nom: 'Logement', gps: { lat: 9, lng: 8 } });
  const l = liensItineraireJour(it);
  assert.ok(l);
  const g = new URL(l.google);
  assert.equal(g.searchParams.get('origin'), '9,8');
  assert.equal(g.searchParams.get('waypoints'), '1,2|3,4');
  assert.equal(g.searchParams.get('destination'), '5,6');
  assert.equal(l.plans, 'https://maps.apple.com/?saddr=9,8&daddr=1,2&daddr=3,4&daddr=5,6');
});

test('un seul lieu, sans logement : l\'appli part de la position du téléphone', () => {
  const l = liensItineraireJour(arretsDuJour([el(1, 'a')], lieux, null));
  assert.ok(l);
  assert.equal(new URL(l.google).searchParams.has('origin'), false);
  assert.equal(l.plans, 'https://maps.apple.com/?daddr=1,2');
});
