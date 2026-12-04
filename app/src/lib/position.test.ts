import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Donnees } from '../data/types.ts';
import { PAUSE_ENTRE_REQUETES_MS, formaterCoordonnees, langueLocale, lireAdresse, liensPosition, phrasePrecision, texteAPartager, urlAdresse } from './position.ts';

test("l'adresse demandée envoie seulement la position et la langue", () => {
  const u = urlAdresse({ lat: 12.345678, lng: 100.5 }, 'th');
  assert.match(u, /^https:\/\/nominatim\.openstreetmap\.org\/reverse\?/);
  assert.match(u, /lat=12\.345678/);
  assert.match(u, /lon=100\.5/);
  assert.match(u, /accept-language=th/);
  assert.match(u, /format=jsonv2/);
  assert.doesNotMatch(u, /email|nom=|date/i);
  assert.match(urlAdresse({ lat: 1, lng: 2 }, 'en'), /accept-language=en/);
});

test('la règle de Nominatim : plus d\'une seconde entre deux requêtes', () => {
  assert.ok(PAUSE_ENTRE_REQUETES_MS > 1000);
});

test("lecture de l'adresse : texte complet, nom du lieu et pays", () => {
  const a = lireAdresse({ display_name: '  Rue Imaginaire,  Quartier Exemple, 10000, Pays Exemple ', name: 'Café Exemple', address: { country: 'Pays Exemple' } });
  assert.deepEqual(a, { texte: 'Rue Imaginaire, Quartier Exemple, 10000, Pays Exemple', lieu: 'Café Exemple', pays: 'Pays Exemple' });
});

test("lecture de l'adresse : sans nom de lieu ni pays, le texte seul reste", () => {
  assert.deepEqual(lireAdresse({ display_name: 'Rue Imaginaire', name: '  ' }), { texte: 'Rue Imaginaire', lieu: null, pays: null });
});

test("lecture de l'adresse : une erreur de la source, une réponse vide ou abîmée donnent rien", () => {
  assert.equal(lireAdresse({ error: 'Unable to geocode' }), null);
  assert.equal(lireAdresse({ display_name: '   ' }), null);
  assert.equal(lireAdresse({}), null);
  assert.equal(lireAdresse(null), null);
  assert.equal(lireAdresse('x'), null);
});

test('les coordonnées sont en degrés décimaux, 5 décimales (négatifs compris)', () => {
  assert.equal(formaterCoordonnees({ lat: 13.756331, lng: 100.501765 }), '13.75633, 100.50177');
  assert.equal(formaterCoordonnees({ lat: -1.5, lng: -2.25 }), '-1.50000, -2.25000');
});

test('les liens de carte contiennent les coordonnées et aucun autre renseignement', () => {
  const l = liensPosition({ lat: 1.5, lng: 2.25 });
  assert.equal(l.google, 'https://www.google.com/maps/search/?api=1&query=1.500000,2.250000');
  assert.match(l.plans, /^https:\/\/maps\.apple\.com\/\?ll=1\.500000,2\.250000&q=/);
});

test('la précision : en mètres, ou trop floue au-delà de 1 km, ou absente', () => {
  assert.equal(phrasePrecision(null), '');
  assert.equal(phrasePrecision(18.4), "précision d'environ 18 m");
  assert.equal(phrasePrecision(0.2), "précision d'environ 1 m");
  assert.match(phrasePrecision(1500), /1,5 km.*trop floue/);
});

test('le texte à partager : adresse locale, adresse anglaise (si différente), coordonnées, lien', () => {
  const c = { lat: 1.5, lng: 2.25, precisionM: 10 };
  const loc = { texte: 'ถนนตัวอย่าง', lieu: null, pays: null };
  const en = { texte: 'Example Road', lieu: null, pays: null };
  const t = texteAPartager(c, loc, en).split('\n');
  assert.deepEqual(t, ['ถนนตัวอย่าง', 'Example Road', '1.50000, 2.25000', 'https://www.google.com/maps/search/?api=1&query=1.500000,2.250000']);
  assert.equal(texteAPartager(c, en, en).split('\n').length, 3);
  assert.equal(texteAPartager(c, null, null).split('\n').length, 2);
});

test("la langue de l'écriture locale suit le pays du jour (thaï, arabe), sinon aucune", () => {
  const d = (pays: string): Donnees => ({ etapes: [{ id: 'e', nom: 'Étape', pays, debut: '2030-01-10', fin: '2030-01-12' }] }) as unknown as Donnees;
  assert.equal(langueLocale(d('Thaïlande'), '2030-01-10'), 'th');
  assert.equal(langueLocale(d('Émirats arabes unis'), '2030-01-10'), 'ar');
  assert.equal(langueLocale(d('Belgique'), '2030-01-10'), null);
});
