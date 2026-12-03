import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { APPARENCE_PAR_DEFAUT, CLE_STOCKAGE, COEFFICIENT_TAILLE, FONDS, STYLES, TAILLES, ecrireApparence, lireApparence, normaliserApparence, teinteDe } from './apparence.ts';

function memoire(contenu: Record<string, string> = {}) {
  return {
    getItem: (k: string) => contenu[k] ?? null,
    setItem: (k: string, v: string) => {
      contenu[k] = v;
    },
  };
}

test('par défaut : transparent sombre graphite, fond lune', () => {
  assert.deepEqual(APPARENCE_PAR_DEFAUT, { style: 'graphite', fond: 'lune', taille: 'normale' });
  assert.deepEqual(lireApparence(memoire()), APPARENCE_PAR_DEFAUT);
});

test('un choix écrit est relu à l\'identique, pour chaque style et chaque fond', () => {
  for (const style of STYLES) {
    for (const fond of FONDS) {
      const m = memoire();
      assert.equal(ecrireApparence(m, { style, fond, taille: 'normale' }), true);
      assert.deepEqual(lireApparence(m), { style, fond, taille: 'normale' });
    }
  }
});

test('un réglage abîmé ou inconnu retombe sur la valeur de départ, sans planter', () => {
  assert.deepEqual(lireApparence(memoire({ [CLE_STOCKAGE]: 'pas du json' })), APPARENCE_PAR_DEFAUT);
  assert.deepEqual(lireApparence(memoire({ [CLE_STOCKAGE]: '{"style":"rose","fond":42}' })), APPARENCE_PAR_DEFAUT);
  assert.deepEqual(normaliserApparence(null), APPARENCE_PAR_DEFAUT);
  assert.deepEqual(normaliserApparence({ style: 'clair' }), { style: 'clair', fond: 'lune', taille: 'normale' });
  assert.deepEqual(normaliserApparence({ fond: 'ville' }), { style: 'graphite', fond: 'ville', taille: 'normale' });
});

test('mémoire absente ou refusée : on ne plante pas', () => {
  assert.deepEqual(lireApparence(null), APPARENCE_PAR_DEFAUT);
  assert.equal(ecrireApparence(null, APPARENCE_PAR_DEFAUT), false);
  const refuse = {
    getItem: () => {
      throw new Error('refusé');
    },
    setItem: () => {
      throw new Error('refusé');
    },
  };
  assert.deepEqual(lireApparence(refuse), APPARENCE_PAR_DEFAUT);
  assert.equal(ecrireApparence(refuse, APPARENCE_PAR_DEFAUT), false);
});

test('la teinte du verre : graphite = sombre, clair = clair, couleurs suit l\'iPhone', () => {
  assert.equal(teinteDe('graphite', false), 'sombre');
  assert.equal(teinteDe('clair', true), 'clair');
  assert.equal(teinteDe('couleurs', true), 'sombre');
  assert.equal(teinteDe('couleurs', false), 'clair');
});

// ---------- Lisibilité du verre ----------
// On lit les couleurs dans la feuille de style et on vérifie le pire cas : le texte posé sur une carte de verre,
// elle-même posée sur la partie la plus claire du fond d'écran.

type Rvb = [number, number, number, number]; // rouge, vert, bleu, opacité

function lireCouleur(texte: string): Rvb {
  const t = texte.trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(t);
  if (hex) {
    const n = parseInt(hex[1] ?? '000000', 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(t);
  if (!m) throw new Error(`couleur illisible : ${texte}`);
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
}

// « dessus » posé sur « dessous »
function poser(dessus: Rvb, dessous: Rvb): Rvb {
  const a = dessus[3];
  return [dessus[0] * a + dessous[0] * (1 - a), dessus[1] * a + dessous[1] * (1 - a), dessus[2] * a + dessous[2] * (1 - a), 1];
}

function luminance([r, g, b]: Rvb): number {
  const c = [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * (c[0] ?? 0) + 0.7152 * (c[1] ?? 0) + 0.0722 * (c[2] ?? 0);
}

function contraste(a: Rvb, b: Rvb): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05);
}

// Le contenu du premier bloc dont le sélecteur est exactement celui-ci
function bloc(css: string, selecteur: string): string {
  const debut = css.indexOf(`${selecteur} {`);
  assert.ok(debut >= 0, `bloc introuvable : ${selecteur}`);
  return css.slice(css.indexOf('{', debut) + 1, css.indexOf('}', debut));
}

function jeton(corps: string, nom: string): string {
  const m = new RegExp(`${nom}:\\s*([^;]+);`).exec(corps);
  assert.ok(m, `jeton introuvable : ${nom}`);
  return (m[1] ?? '').trim();
}

test('le texte reste lisible sur le verre, même posé sur la partie la plus claire (ou la plus foncée) de la lune', () => {
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const cas = [
    { teinte: ':root', fondLePireNu: (corps: string) => lireCouleur(jeton(corps, '--lune-1')) }, // verre sombre (réglage de départ) : la lune, là où elle est la plus claire
    {
      teinte: ":root[data-teinte='clair']", // verre clair : le bord de la lune, là où elle est la plus foncée (assombri par le limbe)
      fondLePireNu: (corps: string) => poser([0, 0, 0, Number(jeton(corps, '--lune-limbe'))], lireCouleur(jeton(corps, '--lune-4'))),
    },
  ];
  for (const { teinte, fondLePireNu } of cas) {
    const corps = bloc(css, teinte);
    const nu = fondLePireNu(corps);
    // Le texte posé directement sur le fond d'écran (titres, notes), sans carte
    for (const nom of ['--texte', '--texte-doux']) {
      const texte = poser(lireCouleur(jeton(corps, nom)), nu);
      assert.ok(contraste(texte, nu) >= 4.5, `${teinte} ${nom} sur le fond nu : contraste ${contraste(texte, nu).toFixed(2)} < 4,5`);
    }
    // Le texte posé sur une carte de verre, elle-même posée sur ce fond
    const verre = poser(lireCouleur(jeton(corps, '--carte')), nu);
    for (const nom of ['--texte', '--texte-doux']) {
      const texte = poser(lireCouleur(jeton(corps, nom)), verre);
      assert.ok(contraste(texte, verre) >= 4.5, `${teinte} ${nom} sur le verre : contraste ${contraste(texte, verre).toFixed(2)} < 4,5`);
    }
  }
});

test('la taille du texte : relue à l\'identique, une valeur inconnue retombe sur « normale »', () => {
  for (const taille of TAILLES) {
    const m = memoire();
    ecrireApparence(m, { ...APPARENCE_PAR_DEFAUT, taille });
    assert.equal(lireApparence(m).taille, taille);
  }
  assert.equal(normaliserApparence({ taille: 'gigantesque' }).taille, 'normale');
  assert.ok(COEFFICIENT_TAILLE.normale < COEFFICIENT_TAILLE.grande && COEFFICIENT_TAILLE.grande < COEFFICIENT_TAILLE['tres-grande']);
});
