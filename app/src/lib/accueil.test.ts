import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACCUEIL_PAR_DEFAUT,
  CLE_STOCKAGE_ACCUEIL,
  CONTENUS,
  NOM_DOSSIER_PAR_DEFAUT,
  LONGUEUR_MAX_NOM,
  afficher,
  afficherEn,
  creerDossier,
  definirGrand,
  deplacer,
  deplacerDansDossier,
  ecrireAccueil,
  idDossierLibre,
  lireAccueil,
  masquer,
  normaliserAccueil,
  nouveauDepart,
  placeDe,
  rangerDansDossier,
  renommerDossier,
  supprimerDossier,
} from './accueil.ts';
import type { Accueil, ElementDossier } from './accueil.ts';

function memoire(contenu: Record<string, string> = {}) {
  return {
    getItem: (k: string) => contenu[k] ?? null,
    setItem: (k: string, v: string) => {
      contenu[k] = v;
    },
  };
}

// La règle de base : chaque contenu est à UN seul endroit (accueil, dossier ou masqué), et aucun n'est perdu
function verifierUnSeulEndroit(a: Accueil) {
  const vus: string[] = [];
  for (const e of a.elements) {
    if (e.type === 'contenu') vus.push(e.id);
    else vus.push(...e.contenus);
  }
  vus.push(...a.masques);
  assert.equal(new Set(vus).size, vus.length, `un contenu est à deux endroits : ${vus.join(', ')}`);
  assert.deepEqual([...vus].sort(), CONTENUS.map((c) => c.id).sort(), 'un contenu manque ou est en trop');
}

// L'accueil de départ sans ses dossiers de départ : toutes les icônes à plat, pour tester les dossiers à partir de rien
const aPlat = (): Accueil => supprimerDossier(supprimerDossier(nouveauDepart(), 'voyage'), 'outils');

const dossier = (a: Accueil, id: string): ElementDossier => {
  const d = a.elements.find((e): e is ElementDossier => e.type === 'dossier' && e.id === id);
  assert.ok(d, `dossier introuvable : ${id}`);
  return d;
};

test('l\'accueil de départ : tout est là une seule fois, « Et maintenant ? » en haut, l\'horloge masquée, des dossiers rangés', () => {
  verifierUnSeulEndroit(ACCUEIL_PAR_DEFAUT);
  assert.deepEqual(ACCUEIL_PAR_DEFAUT.masques, ['horloge']);
  assert.deepEqual(ACCUEIL_PAR_DEFAUT.elements[0], { type: 'contenu', id: 'maintenant', mode: 'widget' });
  const ordre = ACCUEIL_PAR_DEFAUT.elements.map((e) => e.id);
  // Les icônes d'abord, les comptes à rebours, les heures et la recherche ensuite
  assert.ok(ordre.indexOf('programme') < ordre.indexOf('recherche'));
  assert.ok(ordre.indexOf('plus') < ordre.indexOf('compteurs'));
  // Seize icônes d'un coup, c'est trop : les moins utiles vivent dans deux dossiers
  const dossiers = ACCUEIL_PAR_DEFAUT.elements.filter((e): e is ElementDossier => e.type === 'dossier');
  assert.deepEqual(dossiers.map((d) => d.nom), ['Voyage', 'Outils']);
  assert.ok(dossiers.every((d) => d.contenus.length > 0));
  const icones = ACCUEIL_PAR_DEFAUT.elements.filter((e) => e.type === 'dossier' || (e.type === 'contenu' && e.mode === 'icone'));
  assert.ok(icones.length <= 12, `trop d'éléments en icône sur l'accueil : ${icones.length}`);
});

test('chaque contenu a au moins un mode, et ses modes sont connus', () => {
  for (const c of CONTENUS) {
    assert.ok(c.modes.length >= 1, c.id);
    for (const m of c.modes) assert.ok(m === 'icone' || m === 'widget', `${c.id} : ${m}`);
  }
});

test('un réglage écrit est relu à l\'identique', () => {
  const m = memoire();
  const a = creerDossier(deplacer(nouveauDepart(), 3, 1), 'dossier-1', 'Avant le départ');
  assert.equal(ecrireAccueil(m, a), true);
  assert.deepEqual(lireAccueil(m), a);
});

test('un réglage abîmé, absent ou refusé retombe sur le départ, sans planter', () => {
  assert.deepEqual(lireAccueil(memoire({ [CLE_STOCKAGE_ACCUEIL]: 'pas du json' })), ACCUEIL_PAR_DEFAUT);
  assert.deepEqual(lireAccueil(memoire({ [CLE_STOCKAGE_ACCUEIL]: '42' })), ACCUEIL_PAR_DEFAUT);
  assert.deepEqual(lireAccueil(memoire({ [CLE_STOCKAGE_ACCUEIL]: '{"autre":1}' })), ACCUEIL_PAR_DEFAUT);
  assert.deepEqual(lireAccueil(memoire()), ACCUEIL_PAR_DEFAUT);
  assert.deepEqual(lireAccueil(null), ACCUEIL_PAR_DEFAUT);
  assert.equal(ecrireAccueil(null, ACCUEIL_PAR_DEFAUT), false);
  const refuse = {
    getItem: () => {
      throw new Error('refusé');
    },
    setItem: () => {
      throw new Error('refusé');
    },
  };
  assert.deepEqual(lireAccueil(refuse), ACCUEIL_PAR_DEFAUT);
  assert.equal(ecrireAccueil(refuse, ACCUEIL_PAR_DEFAUT), false);
});

test('normaliser : écarte l\'inconnu, les doublons et les modes interdits, et ajoute ce qui manque', () => {
  const a = normaliserAccueil({
    elements: [
      { type: 'contenu', id: 'valise', mode: 'widget' },
      { type: 'contenu', id: 'valise', mode: 'icone' }, // doublon : le premier gagne
      { type: 'contenu', id: 'inconnu', mode: 'icone' },
      { type: 'contenu', id: 'idees', mode: 'widget' }, // « Idées » n'a pas de widget : retombe sur l'icône
      { type: 'dossier', id: 'd1', nom: '   ', contenus: ['vols', 'vols', 'horloge', 'valise', 'nimporte'] }, // horloge : pas d'icône ; valise : déjà placée
      { type: 'dossier', id: 'd1', nom: 'Double', contenus: [] }, // même identifiant : écarté
      42,
      null,
    ],
    masques: ['budget', 'budget', 'vols', 'bidon'],
  });
  verifierUnSeulEndroit(a);
  assert.deepEqual(a.elements[0], { type: 'contenu', id: 'valise', mode: 'widget' });
  assert.deepEqual(a.elements[1], { type: 'contenu', id: 'idees', mode: 'icone' });
  assert.deepEqual(a.elements[2], { type: 'dossier', id: 'd1', nom: NOM_DOSSIER_PAR_DEFAUT, contenus: ['vols'] });
  assert.equal(a.elements.filter((e) => e.type === 'dossier').length, 1);
  assert.ok(a.masques.includes('budget'));
  assert.ok(!a.masques.includes('vols'), 'vols est déjà dans le dossier');
  assert.ok(a.masques.includes('horloge'), 'l\'horloge manquait : elle arrive masquée, comme au départ');
});

test('un contenu ajouté plus tard à l\'app arrive à sa place de départ, sans toucher au reste', () => {
  const ancien = normaliserAccueil({ elements: [{ type: 'contenu', id: 'programme', mode: 'icone' }], masques: [] });
  verifierUnSeulEndroit(ancien);
  assert.deepEqual(ancien.elements[0], { type: 'contenu', id: 'programme', mode: 'icone' });
  assert.equal(ancien.elements.length + ancien.masques.length, CONTENUS.length);
});

test('le nom d\'un dossier est nettoyé et borné', () => {
  const a = creerDossier(nouveauDepart(), 'd', `   Un   nom\tbien  trop long pour tenir ${'x'.repeat(40)}  `);
  const nom = dossier(a, 'd').nom;
  assert.ok(nom.length <= LONGUEUR_MAX_NOM);
  assert.ok(!/\s{2,}/.test(nom));
  assert.equal(dossier(renommerDossier(a, 'd', '   '), 'd').nom, NOM_DOSSIER_PAR_DEFAUT);
  assert.equal(dossier(renommerDossier(a, 'd', ' Valise & Co '), 'd').nom, 'Valise & Co');
});

test('afficher en widget ou en icône : le contenu garde sa place', () => {
  const depart = nouveauDepart();
  const i = depart.elements.findIndex((e) => e.type === 'contenu' && e.id === 'valise');
  const w = afficherEn(depart, 'valise', 'widget');
  verifierUnSeulEndroit(w);
  assert.deepEqual(w.elements[i], { type: 'contenu', id: 'valise', mode: 'widget' });
  assert.deepEqual(afficherEn(w, 'valise', 'icone').elements[i], { type: 'contenu', id: 'valise', mode: 'icone' });
});

test('un mode que le contenu ne sait pas faire est refusé', () => {
  const depart = nouveauDepart();
  assert.equal(afficherEn(depart, 'idees', 'widget'), depart);
  assert.equal(afficherEn(depart, 'horloge', 'icone'), depart);
});

test('masquer puis remettre', () => {
  const m = masquer(nouveauDepart(), 'budget');
  verifierUnSeulEndroit(m);
  assert.deepEqual(placeDe(m, 'budget'), { lieu: 'masque' });
  const r = afficher(m, 'budget');
  verifierUnSeulEndroit(r);
  assert.deepEqual(placeDe(r, 'budget'), { lieu: 'accueil', mode: 'icone' });
  assert.equal(r.elements[r.elements.length - 1]?.type === 'contenu' && (r.elements[r.elements.length - 1] as { id: string }).id, 'budget');
  // L'horloge, elle, revient en widget
  assert.deepEqual(placeDe(afficher(nouveauDepart(), 'horloge'), 'horloge'), { lieu: 'accueil', mode: 'widget' });
});

test('monter et descendre : le premier ne monte pas, le dernier ne descend pas', () => {
  const a = nouveauDepart();
  const n = a.elements.length;
  assert.equal(deplacer(a, 0, -1), a);
  assert.equal(deplacer(a, n - 1, 1), a);
  const d = deplacer(a, 1, 1);
  assert.deepEqual(d.elements[2], a.elements[1]);
  assert.deepEqual(d.elements[1], a.elements[2]);
  verifierUnSeulEndroit(d);
});

test('dossiers : ranger dedans, réordonner, ressortir', () => {
  let a = creerDossier(aPlat(), 'voyage', 'Voyage');
  a = rangerDansDossier(a, 'voyage', 'vols', true);
  a = rangerDansDossier(a, 'voyage', 'logements', true);
  a = rangerDansDossier(a, 'voyage', 'infos', true);
  verifierUnSeulEndroit(a);
  assert.deepEqual(dossier(a, 'voyage').contenus, ['vols', 'logements', 'infos']);
  assert.deepEqual(placeDe(a, 'vols'), { lieu: 'dossier', dossierId: 'voyage' });

  a = deplacerDansDossier(a, 'voyage', 2, -1);
  assert.deepEqual(dossier(a, 'voyage').contenus, ['vols', 'infos', 'logements']);
  // Le premier ne monte pas : l'ordre ne change pas
  assert.deepEqual(dossier(deplacerDansDossier(a, 'voyage', 0, -1), 'voyage').contenus, ['vols', 'infos', 'logements']);

  a = rangerDansDossier(a, 'voyage', 'infos', false);
  verifierUnSeulEndroit(a);
  assert.deepEqual(dossier(a, 'voyage').contenus, ['vols', 'logements']);
  const apres = a.elements.findIndex((e) => e.type === 'dossier' && e.id === 'voyage') + 1;
  assert.deepEqual(a.elements[apres], { type: 'contenu', id: 'infos', mode: 'icone' }, 'le contenu ressort juste après son dossier');
});

test('dossiers : un contenu passe d\'un dossier à l\'autre sans être à deux endroits', () => {
  let a = creerDossier(creerDossier(nouveauDepart(), 'a', 'A'), 'b', 'B');
  a = rangerDansDossier(a, 'a', 'budget', true);
  a = rangerDansDossier(a, 'b', 'budget', true);
  verifierUnSeulEndroit(a);
  assert.deepEqual(dossier(a, 'a').contenus, []);
  assert.deepEqual(dossier(a, 'b').contenus, ['budget']);
});

test('dossiers : un widget ne se range pas dans un dossier, un masqué y entre', () => {
  const a = creerDossier(nouveauDepart(), 'd', 'D');
  assert.equal(rangerDansDossier(a, 'd', 'horloge', true), a);
  assert.equal(rangerDansDossier(a, 'd', 'compteurs', true), a);
  const b = rangerDansDossier(masquer(a, 'budget'), 'd', 'budget', true);
  verifierUnSeulEndroit(b);
  assert.deepEqual(dossier(b, 'd').contenus, ['budget']);
  assert.equal(rangerDansDossier(a, 'absent', 'budget', true), a);
});

test('masquer un contenu rangé dans un dossier le sort du dossier', () => {
  let a = creerDossier(aPlat(), 'd', 'D');
  a = rangerDansDossier(a, 'd', 'budget', true);
  a = masquer(a, 'budget');
  verifierUnSeulEndroit(a);
  assert.deepEqual(dossier(a, 'd').contenus, []);
  assert.deepEqual(placeDe(a, 'budget'), { lieu: 'masque' });
});

test('afficher en widget un contenu rangé dans un dossier le sort du dossier', () => {
  let a = creerDossier(aPlat(), 'd', 'D');
  a = rangerDansDossier(a, 'd', 'valise', true);
  a = afficherEn(a, 'valise', 'widget');
  verifierUnSeulEndroit(a);
  assert.deepEqual(placeDe(a, 'valise'), { lieu: 'accueil', mode: 'widget' });
});

test('supprimer un dossier ne perd rien : ses contenus reviennent à sa place', () => {
  let a = creerDossier(aPlat(), 'd', 'D');
  a = rangerDansDossier(a, 'd', 'vols', true);
  a = rangerDansDossier(a, 'd', 'logements', true);
  const i = a.elements.findIndex((e) => e.type === 'dossier');
  a = supprimerDossier(a, 'd');
  verifierUnSeulEndroit(a);
  assert.ok(!a.elements.some((e) => e.type === 'dossier'));
  assert.deepEqual(a.elements[i], { type: 'contenu', id: 'vols', mode: 'icone' });
  assert.deepEqual(a.elements[i + 1], { type: 'contenu', id: 'logements', mode: 'icone' });
});

test('un nouvel identifiant de dossier n\'est jamais celui d\'un dossier qui existe', () => {
  let a = aPlat();
  for (let i = 0; i < 6; i++) {
    const id = idDossierLibre(a);
    assert.ok(!a.elements.some((e) => e.type === 'dossier' && e.id === id), `${id} existe déjà`);
    a = creerDossier(a, id, 'x');
    if (i === 2) a = supprimerDossier(a, 'dossier-2'); // un trou au milieu : pas de collision ensuite
  }
  assert.equal(a.elements.filter((e) => e.type === 'dossier').length, 5);
});

test('créer un dossier avec un identifiant déjà pris ne change rien', () => {
  const a = creerDossier(nouveauDepart(), 'd', 'D');
  assert.equal(creerDossier(a, 'd', 'Autre'), a);
  assert.equal(creerDossier(a, '', 'Vide'), a);
});

test('un widget peut passer en grand, puis revenir en petit ; une icône ou un contenu sans grand widget ne change pas', () => {
  const enWidget = afficherEn(nouveauDepart(), 'valise', 'widget');
  const grand = definirGrand(enWidget, 'valise', true);
  assert.equal(grand.elements.find((e) => e.type === 'contenu' && e.id === 'valise')?.type === 'contenu' && (grand.elements.find((e) => e.type === 'contenu' && e.id === 'valise') as { grand?: true }).grand, true);
  const petit = definirGrand(grand, 'valise', false);
  assert.equal((petit.elements.find((e) => e.type === 'contenu' && e.id === 'valise') as { grand?: true }).grand, undefined);
  // une icône reste telle quelle
  const icone = afficherEn(nouveauDepart(), 'valise', 'icone');
  assert.deepEqual(definirGrand(icone, 'valise', true), icone);
  // un contenu qui n'a pas de grand widget (l'horloge) reste tel quel
  const horloge = afficherEn(nouveauDepart(), 'horloge', 'widget');
  assert.deepEqual(definirGrand(horloge, 'horloge', true), horloge);
});

test('le grand widget est gardé à la relecture, mais écarté pour une icône ou un contenu qui ne le permet pas', () => {
  const lu = normaliserAccueil({
    elements: [
      { type: 'contenu', id: 'valise', mode: 'widget', grand: true },
      { type: 'contenu', id: 'afaire', mode: 'icone', grand: true },
      { type: 'contenu', id: 'horloge', mode: 'widget', grand: true },
    ],
    masques: [],
  });
  const de = (id: string) => lu.elements.find((e) => e.type === 'contenu' && e.id === id) as { grand?: true } | undefined;
  assert.equal(de('valise')?.grand, true);
  assert.equal(de('afaire')?.grand, undefined);
  assert.equal(de('horloge')?.grand, undefined);
});

test('passer un widget en icône puis en widget le remet en petit', () => {
  const grand = definirGrand(afficherEn(nouveauDepart(), 'afaire', 'widget'), 'afaire', true);
  const retour = afficherEn(afficherEn(grand, 'afaire', 'icone'), 'afaire', 'widget');
  assert.equal((retour.elements.find((e) => e.type === 'contenu' && e.id === 'afaire') as { grand?: true }).grand, undefined);
});

test('« Demander » (le chat avec Claude) est sur l\'accueil de départ, juste après les Idées, en icône', () => {
  const ordre = ACCUEIL_PAR_DEFAUT.elements.map((e) => e.id);
  assert.equal(ordre.indexOf('chat'), ordre.indexOf('idees') + 1);
  assert.deepEqual(ACCUEIL_PAR_DEFAUT.elements.find((e) => e.id === 'chat'), { type: 'contenu', id: 'chat', mode: 'icone' });
});

test('un accueil réglé avant l\'arrivée du chat reçoit « Demander » sans rien perdre d\'autre', () => {
  const ancien = { elements: [{ type: 'contenu', id: 'programme', mode: 'icone' }], masques: ['horloge'] };
  const lu = normaliserAccueil(ancien);
  assert.ok(lu.elements.some((e) => e.id === 'chat'));
  assert.equal(lu.elements[0]?.id, 'programme');
});
