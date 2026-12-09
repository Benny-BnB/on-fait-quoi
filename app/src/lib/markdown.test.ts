// Tests de la mise en forme des réponses de Claude.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyserLigne, analyserMarkdown } from './markdown.ts';

test('gras, italique et code', () => {
  assert.deepEqual(analyserLigne('Un **gras**, un *italique* et du `code`.'), [
    { t: 'texte', v: 'Un ' },
    { t: 'gras', n: [{ t: 'texte', v: 'gras' }] },
    { t: 'texte', v: ', un ' },
    { t: 'italique', n: [{ t: 'texte', v: 'italique' }] },
    { t: 'texte', v: ' et du ' },
    { t: 'code', v: 'code' },
    { t: 'texte', v: '.' },
  ]);
});

test('un gras pas encore fermé (réponse en cours d\'écriture) reste du texte', () => {
  assert.deepEqual(analyserLigne('Voici **le début'), [{ t: 'texte', v: 'Voici **le début' }]);
  assert.deepEqual(analyserLigne('3 * 4 = 12'), [{ t: 'texte', v: '3 * 4 = 12' }]);
});

test('les liens : [texte](https://…) et adresse collée, jamais autre chose que du https', () => {
  assert.deepEqual(analyserLigne('Voir [le site](https://exemple.fr/page) ici.'), [
    { t: 'texte', v: 'Voir ' },
    { t: 'lien', href: 'https://exemple.fr/page', n: [{ t: 'texte', v: 'le site' }] },
    { t: 'texte', v: ' ici.' },
  ]);
  const nue = analyserLigne('Infos : https://www.exemple.fr/horaires.');
  assert.deepEqual(nue[1], { t: 'lien', href: 'https://www.exemple.fr/horaires', n: [{ t: 'texte', v: 'exemple.fr/horaires' }] });
  assert.deepEqual(nue[2], { t: 'texte', v: '.' });
  const dangereux = analyserLigne('[clique](javascript:alert(1)) et [http](http://exemple.fr)');
  assert.ok(dangereux.every((n) => n.t !== 'lien'));
});

test('aucun HTML n\'est interprété : le texte reste du texte', () => {
  const noeuds = analyserLigne('<img src=x onerror=alert(1)> <b>gras ?</b>');
  assert.deepEqual(noeuds, [{ t: 'texte', v: '<img src=x onerror=alert(1)> <b>gras ?</b>' }]);
});

test('paragraphes, listes à puces et listes numérotées', () => {
  const blocs = analyserMarkdown('Voici deux idées :\n\n- **Le marché** de nuit\n- Le temple\n  à 8 h\n\n1. Réveil\n2. Départ\n\nBonne journée !');
  assert.equal(blocs.length, 4);
  assert.equal(blocs[0]?.t, 'paragraphe');
  const puces = blocs[1];
  assert.equal(puces?.t, 'puces');
  if (puces?.t === 'puces') {
    assert.equal(puces.items.length, 2);
    assert.deepEqual(puces.items[1]?.map((n) => (n.t === 'texte' ? n.v : '')).join(''), 'Le temple à 8 h');
  }
  const numeros = blocs[2];
  assert.equal(numeros?.t, 'numeros');
  if (numeros?.t === 'numeros') {
    assert.equal(numeros.debut, 1);
    assert.equal(numeros.items.length, 2);
  }
  assert.equal(blocs[3]?.t, 'paragraphe');
});

test('un titre devient une ligne en gras ; un filet disparaît ; un bloc de code est gardé tel quel', () => {
  const blocs = analyserMarkdown('## Mon titre\n---\nTexte\n```\nligne 1\nligne **2**\n```');
  assert.deepEqual(blocs[0], { t: 'paragraphe', n: [{ t: 'gras', n: [{ t: 'texte', v: 'Mon titre' }] }] });
  assert.equal(blocs[1]?.t, 'paragraphe');
  assert.deepEqual(blocs[2], { t: 'code', v: 'ligne 1\nligne **2**' });
});

test('texte vide et retours à la ligne Windows', () => {
  assert.deepEqual(analyserMarkdown(''), []);
  assert.equal(analyserMarkdown('a\r\nb').length, 1);
});
