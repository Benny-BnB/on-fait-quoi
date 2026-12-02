import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Etape } from '../data/types.ts';
import { CLES_VILLE, TOUTES_LES_VILLES, VILLE_PAR_DEFAUT, etapeDuJour, momentDeLaJournee, numeroDeJour, villeDeNom, villeDuJour, villeDuMoment } from './villes.ts';

function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
}

const etape = (id: string, nom: string, debut: string, fin: string): Etape => ({ id, nom, pays: '', devise: '', fuseau: '', debut, fin });

test('une étape est reconnue par son nom, sans accent ni majuscule', () => {
  assert.equal(villeDeNom('Bangkok (centre)').cle, 'bangkok');
  assert.equal(villeDeNom('BANGKOK aéroport').cle, 'bangkok');
  assert.equal(villeDeNom('Pattaya').code, 'PYX');
  assert.equal(villeDeNom('Dubaï').cle, 'dubai');
  assert.equal(villeDeNom('Dubai Marina').code, 'DXB');
});

test('Railay passe avant Krabi : une étape qui cite les deux est une plage', () => {
  assert.equal(villeDeNom('Krabi, plage de Railay').cle, 'railay');
  assert.equal(villeDeNom('Krabi (ville)').cle, 'krabi');
});

test('une ville inconnue garde l\'allure de départ, son nom et un code tiré de ce nom', () => {
  const v = villeDeNom('Phuket');
  assert.equal(v.cle, 'voyage');
  assert.equal(v.nom, 'Phuket');
  assert.equal(v.code, 'PHU');
  assert.equal(v.couleur, VILLE_PAR_DEFAUT.couleur);
  assert.equal(villeDeNom('Ré').code.length, 3);
  assert.equal(villeDeNom('  ').code, VILLE_PAR_DEFAUT.code);
});

test('chaque ville a un paysage prévu et des couleurs lisibles (texte blanc sur le bouton, texte coloré sur carte claire ou sombre)', () => {
  assert.deepEqual(new Set(TOUTES_LES_VILLES.map((v) => v.cle)), new Set(CLES_VILLE));
  for (const v of TOUTES_LES_VILLES) {
    assert.ok(contraste('#ffffff', v.couleur) >= 4.5, `${v.cle} : bouton`);
    assert.ok(contraste(v.texteClair, '#ffffff') >= 4.5, `${v.cle} : texte sur carte claire`);
    assert.ok(contraste(v.texteSombre, '#182126') >= 4.5, `${v.cle} : texte sur carte sombre`);
    assert.match(v.code, /^[A-Z]{2,3}$/);
  }
  assert.equal(new Set(TOUTES_LES_VILLES.map((v) => v.code)).size, TOUTES_LES_VILLES.length, 'deux villes ne partagent pas un code');
});

test('la ville d\'un jour : celle où l\'on dort, le dernier jour celle que l\'on quitte', () => {
  const etapes = [etape('a', 'Bangkok', '2030-01-06', '2030-01-09'), etape('b', 'Pattaya', '2030-01-09', '2030-01-14')];
  assert.equal(etapeDuJour('2030-01-06', etapes)?.id, 'a');
  assert.equal(etapeDuJour('2030-01-09', etapes)?.id, 'b'); // jour de départ de A = arrivée en B
  assert.equal(etapeDuJour('2030-01-14', etapes)?.id, 'b'); // dernier jour : on quitte B
  assert.equal(etapeDuJour('2030-01-20', etapes), undefined);
  assert.equal(villeDuJour('2030-01-07', etapes)?.cle, 'bangkok');
  assert.equal(villeDuJour('2030-01-20', etapes), null);
});

test('la lumière suit l\'heure : matin, jour, soir, nuit', () => {
  const a = (h: number, m = 0) => momentDeLaJournee(new Date(2030, 0, 6, h, m));
  assert.equal(a(5, 59), 'nuit');
  assert.equal(a(6), 'matin');
  assert.equal(a(10, 59), 'matin');
  assert.equal(a(11), 'jour');
  assert.equal(a(16, 59), 'jour');
  assert.equal(a(17), 'soir');
  assert.equal(a(19, 29), 'soir');
  assert.equal(a(19, 30), 'nuit');
  assert.equal(a(0), 'nuit');
});

test('numéro de jour : 1 pour le premier, 0 hors programme', () => {
  const jours = ['2030-01-05', '2030-01-06', '2030-01-07'];
  assert.equal(numeroDeJour('2030-01-05', jours), 1);
  assert.equal(numeroDeJour('2030-01-07', jours), 3);
  assert.equal(numeroDeJour('2030-02-01', jours), 0);
});

test('la ville du moment : aujourd\'hui pendant le voyage, sinon la prochaine étape, sinon la dernière, sinon aucune', () => {
  const etapes = [etape('b', 'Pattaya', '2030-01-09', '2030-01-14'), etape('a', 'Bangkok', '2030-01-06', '2030-01-09')];
  assert.equal(villeDuMoment(etapes, '2030-01-10')?.cle, 'pattaya');
  assert.equal(villeDuMoment(etapes, '2030-01-01')?.cle, 'bangkok'); // avant le départ : la première étape à venir
  assert.equal(villeDuMoment(etapes, '2030-03-01')?.cle, 'pattaya'); // après le voyage : la dernière
  assert.equal(villeDuMoment([], '2030-01-01'), null);
});

test('l\'allure de départ est la même dans la feuille de style, la config de l\'app et le code', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const config = readFileSync(new URL('../../vite.config.ts', import.meta.url), 'utf8');
  assert.ok(css.includes(`--accent: ${VILLE_PAR_DEFAUT.couleur};`));
  assert.ok(css.includes(`var(--ville-texte-clair, ${VILLE_PAR_DEFAUT.texteClair})`));
  assert.ok(css.includes(`var(--ville-texte-sombre, ${VILLE_PAR_DEFAUT.texteSombre})`));
  assert.ok(config.includes(`COULEUR_ACCENT = '${VILLE_PAR_DEFAUT.couleur}'`));
});
