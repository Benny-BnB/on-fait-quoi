// Tests de la boîte (photo, lien, texte, demande). Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aEnvoyer, avecEtat, elementValide, genreDe, nomFichierPhoto, nouvelElement, sansElement, texteDeLaBoite } from './boite.ts';

const quand = new Date('2027-03-10T18:30:00Z');

test('le genre se devine : photo, lien seul, demande, sinon texte', () => {
  assert.equal(genreDe('', 2), 'photo');
  assert.equal(genreDe('une note', 1), 'photo');
  assert.equal(genreDe('  https://exemple.test/page?a=1  ', 0), 'lien');
  assert.equal(genreDe('Regarde https://exemple.test/page', 0), 'texte', 'un lien dans une phrase reste un texte');
  assert.equal(genreDe('Ajoute un resto demain midi', 0), 'demande');
  assert.equal(genreDe('Réserve le train de 17h', 0), 'demande');
  assert.equal(genreDe('Un bon café près du logement ?', 0), 'demande');
  assert.equal(genreDe('Rendez-vous à 18h chez Ami', 0), 'texte');
});

test('un élément vide n\'est pas gardé ; un texte seul ou une photo seule suffit', () => {
  assert.equal(elementValide('   ', 0), false);
  assert.equal(elementValide('', 1), true);
  assert.equal(elementValide(' a ', 0), true);
});

test('un nouvel élément est « à envoyer », avec son texte nettoyé et ses photos', () => {
  const e = nouvelElement('info-abc123', '  Regarde ça  ', ['p1', 'p2'], quand);
  assert.equal(e.etat, 'a-envoyer');
  assert.equal(e.texte, 'Regarde ça');
  assert.equal(e.genre, 'photo');
  assert.deepEqual(e.photos, ['p1', 'p2']);
  assert.equal(e.creeLe, '2027-03-10T18:30:00.000Z');
});

test('le texte envoyé reprend mot pour mot ce qui a été gardé, une ligne par élément', () => {
  const liste = [nouvelElement('a', 'https://exemple.test/x', [], quand), nouvelElement('b', 'Ajoute un resto', [], quand), nouvelElement('c', 'Billet', ['p1'], quand), nouvelElement('d', '', ['p2', 'p3'], quand)];
  assert.equal(
    texteDeLaBoite(liste),
    ["À traiter pour l'app « On fait quoi ? » : 4 éléments", '1. [Lien] https://exemple.test/x', '2. [Demande] Ajoute un resto', '3. [Photo] (1 photo jointe) Billet', '4. [Photo] (2 photos jointes)'].join('\n'),
  );
  assert.match(texteDeLaBoite(liste.slice(0, 1)), /: 1 élément$/m);
});

test('envoyer marque « envoyé » sans toucher aux autres, supprimer retire un seul élément', () => {
  const liste = [nouvelElement('a', 'un', [], quand), nouvelElement('b', 'deux', [], quand), nouvelElement('c', 'trois', [], quand)];
  const envoyes = avecEtat(liste, ['a', 'c'], 'envoye');
  assert.deepEqual(envoyes.map((e) => e.etat), ['envoye', 'a-envoyer', 'envoye']);
  assert.deepEqual(aEnvoyer(envoyes).map((e) => e.id), ['b']);
  assert.deepEqual(liste.map((e) => e.etat), ['a-envoyer', 'a-envoyer', 'a-envoyer'], 'la liste d\'origine ne change pas');
  assert.deepEqual(sansElement(liste, 'b').map((e) => e.id), ['a', 'c']);
});

test('les noms de fichiers des photos sont distincts et sans donnée personnelle', () => {
  const e = nouvelElement('info-0123456789', '', ['p1', 'p2'], quand);
  assert.deepEqual([nomFichierPhoto(e, 0), nomFichierPhoto(e, 1)], ['info-456789-1.jpg', 'info-456789-2.jpg']);
});
