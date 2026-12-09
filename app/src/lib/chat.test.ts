// Tests du chat « Demander à Claude » : clé, réglages, conversation, sources, erreurs. Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONSIGNES_CHAT, MAX_MESSAGES_GARDES, MAX_SOURCES, adresseSure, cleMasquee, cleValide, erreurLisible, messagesPourApi, nettoyerCle, normaliserHistorique, normaliserPreferences, sourcesDesBlocs, systemePourApi } from './chat.ts';
import type { MessageChat } from './chat.ts';

// Fausse clé, assemblée en morceaux : aucune suite de caractères du dépôt ne ressemble à une vraie clé
const CLE = ['sk-ant', 'api03', 'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-abcdWXYZ'].join('-');

test('nettoyerCle retire les espaces, retours à la ligne et guillemets collés avec la clé', () => {
  assert.equal(nettoyerCle(`  "${CLE}"\n`), CLE);
  assert.equal(nettoyerCle(`${CLE.slice(0, 20)}\n${CLE.slice(20)}`), CLE);
});

test('cleValide accepte une clé Anthropic et refuse le reste', () => {
  assert.equal(cleValide(CLE), true);
  assert.equal(cleValide(` ${CLE} `), true);
  assert.equal(cleValide(''), false);
  assert.equal(cleValide('sk-ant-court'), false);
  assert.equal(cleValide('sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz0123456789'), false);
  assert.equal(cleValide(`${CLE}<script>`), false);
  assert.equal(cleValide(`https://exemple.fr/${CLE}`), false);
});

test('cleMasquee ne montre que les quatre derniers caractères', () => {
  assert.equal(cleMasquee(CLE), 'sk-ant-…WXYZ');
  assert.ok(!cleMasquee(CLE).includes('AbCdEf'));
  assert.equal(cleMasquee('abc'), '…');
});

test('les réglages du chat : tout est actif au départ, un réglage abîmé retombe sur le départ', () => {
  assert.deepEqual(normaliserPreferences(undefined), { internet: true, programme: true });
  assert.deepEqual(normaliserPreferences({ internet: false }), { internet: false, programme: true });
  assert.deepEqual(normaliserPreferences({ internet: 'non', programme: false }), { internet: true, programme: false });
  assert.deepEqual(normaliserPreferences('abîmé'), { internet: true, programme: true });
});

test('adresseSure : seules les adresses https passent', () => {
  assert.equal(adresseSure('https://exemple.fr/page'), true);
  assert.equal(adresseSure('http://exemple.fr'), false);
  assert.equal(adresseSure('javascript:alert(1)'), false);
  assert.equal(adresseSure('data:text/html,<b>x</b>'), false);
  assert.equal(adresseSure('pas une adresse'), false);
  assert.equal(adresseSure(42), false);
});

const message = (n: number, role: 'user' | 'assistant', texte = `message ${n}`): MessageChat => ({ id: `m${n}`, role, texte, instant: n });

test('normaliserHistorique écarte ce qui est abîmé et garde les soixante derniers messages', () => {
  assert.deepEqual(normaliserHistorique(null), []);
  assert.deepEqual(normaliserHistorique('x'), []);
  const brut = [
    { id: 'a', role: 'user', texte: 'Bonjour', instant: 1 },
    { id: 'b', role: 'system', texte: 'intrus', instant: 2 },
    { id: 'c', role: 'assistant', texte: '   ', instant: 3 },
    { id: 'd', role: 'assistant', texte: 'Salut', sources: [{ titre: 'Une page', url: 'https://exemple.fr/a' }, { titre: 'Danger', url: 'javascript:alert(1)' }, { titre: 'Pas sûr', url: 'http://exemple.fr' }], instant: 4 },
    null,
    42,
  ];
  const lu = normaliserHistorique(brut);
  assert.deepEqual(lu.map((m) => m.id), ['a', 'd']);
  assert.deepEqual(lu[1]?.sources, [{ titre: 'Une page', url: 'https://exemple.fr/a', site: 'exemple.fr' }]);
  const beaucoup = Array.from({ length: 100 }, (_, i) => message(i, i % 2 === 0 ? 'user' : 'assistant'));
  assert.equal(normaliserHistorique(beaucoup).length, MAX_MESSAGES_GARDES);
  assert.equal(normaliserHistorique(beaucoup).at(-1)?.id, 'm99');
});

test('messagesPourApi commence par une question, réunit les messages de même côté et ne garde que les derniers', () => {
  const h = [message(1, 'assistant', 'ancienne réponse sans question'), message(2, 'user', 'Q1'), message(3, 'assistant', 'R1'), message(4, 'user', 'Q2 (sans réponse)'), message(5, 'user', 'Q3')];
  assert.deepEqual(messagesPourApi(h), [
    { role: 'user', content: 'Q1' },
    { role: 'assistant', content: 'R1' },
    { role: 'user', content: 'Q2 (sans réponse)\n\nQ3' },
  ]);
  const long = Array.from({ length: 50 }, (_, i) => message(i, i % 2 === 0 ? 'user' : 'assistant'));
  const envoyes = messagesPourApi(long, 10);
  assert.ok(envoyes.length <= 10);
  assert.equal(envoyes[0]?.role, 'user');
  assert.deepEqual(messagesPourApi([]), []);
});

test('sourcesDesBlocs : résultats de recherche et citations, sans doublon, https seulement, six au plus', () => {
  const blocs = [
    { type: 'server_tool_use', name: 'web_search', input: { query: 'x' } },
    {
      type: 'web_search_tool_result',
      content: [
        { type: 'web_search_result', url: 'https://www.exemple.fr/a', title: 'Page A', encrypted_content: 'zzz' },
        { type: 'web_search_result', url: 'http://pas-securise.fr/b', title: 'Page B' },
        { type: 'web_search_result', url: 'https://exemple.fr/c', title: '' },
      ],
    },
    { type: 'text', text: 'Réponse', citations: [{ type: 'web_search_result_location', url: 'https://www.exemple.fr/a', title: 'Page A (citée)' }, { type: 'web_search_result_location', url: 'https://autre.fr/d', title: 'Page D' }] },
    { type: 'web_search_tool_result', content: { type: 'web_search_tool_result_error', error_code: 'unavailable' } },
  ];
  const sources = sourcesDesBlocs(blocs);
  assert.deepEqual(sources.map((s) => s.url), ['https://www.exemple.fr/a', 'https://exemple.fr/c', 'https://autre.fr/d']);
  assert.equal(sources[0]?.site, 'exemple.fr');
  assert.equal(sources[1]?.titre, 'exemple.fr'); // pas de titre : le nom du site
  const beaucoup = [{ type: 'web_search_tool_result', content: Array.from({ length: 20 }, (_, i) => ({ url: `https://s${i}.fr/`, title: `S${i}` })) }];
  assert.equal(sourcesDesBlocs(beaucoup).length, MAX_SOURCES);
  assert.deepEqual(sourcesDesBlocs([]), []);
});

test('erreurLisible : un message clair selon le code, et la clé est proposée quand elle est en cause', () => {
  assert.equal(erreurLisible(401, true).cle, true);
  assert.equal(erreurLisible(403, true).cle, true);
  assert.match(erreurLisible(400, true).message, /crédit/);
  assert.match(erreurLisible(429, true).message, /Attends/);
  assert.match(erreurLisible(529, true).message, /occupés/);
  assert.match(erreurLisible(500, true).message, /occupés/);
  assert.match(erreurLisible(undefined, false).message, /Pas de connexion/);
  assert.match(erreurLisible(undefined, true).message, /connexion avec Anthropic/);
  assert.match(erreurLisible(418, true).message, /418/);
  assert.equal(erreurLisible(401, true).reessayer, false);
  assert.equal(erreurLisible(500, true).reessayer, true);
});

test('les consignes sont en français, demandent de ne pas inventer, et ne contiennent aucune donnée personnelle', () => {
  assert.match(CONSIGNES_CHAT, /N'invente jamais/);
  assert.match(CONSIGNES_CHAT, /urgence/);
  assert.doesNotMatch(CONSIGNES_CHAT, /sk-ant|@|https?:\/\//);
  const blocs = systemePourApi('Date et heure : mer. 09/12/2026');
  assert.equal(blocs.length, 2);
  assert.equal(blocs[0]?.text, CONSIGNES_CHAT);
  assert.equal(systemePourApi('  ').length, 1);
});

// ---------- La mémoire du navigateur (avec une fausse mémoire) ----------

import { CLE_MEMOIRE_CLE, CLE_MEMOIRE_HISTORIQUE, CLE_MEMOIRE_PREFS, ecrireCleChat, ecrireHistoriqueChat, ecrirePreferencesChat, effacerChatLocal, lireCleChat, lireHistoriqueChat, lirePreferencesChat, retirerCleChat } from './chat.ts';
import type { Memoire } from './chat.ts';

function fausseMemoire(): Memoire & { contenu: Map<string, string> } {
  const contenu = new Map<string, string>();
  return {
    contenu,
    getItem: (k: string) => contenu.get(k) ?? null,
    setItem: (k: string, v: string) => void contenu.set(k, v),
    removeItem: (k: string) => void contenu.delete(k),
  };
}

test('la clé : écrite nettoyée, relue, retirée ; une valeur abîmée ou refusée est ignorée', () => {
  const m = fausseMemoire();
  assert.equal(lireCleChat(m), '');
  assert.equal(ecrireCleChat(m, `  ${CLE}\n`), true);
  assert.equal(m.contenu.get(CLE_MEMOIRE_CLE), CLE);
  assert.equal(lireCleChat(m), CLE);
  assert.equal(ecrireCleChat(m, 'pas une clé'), false);
  assert.equal(lireCleChat(m), CLE); // l'ancienne reste
  m.contenu.set(CLE_MEMOIRE_CLE, 'valeur abîmée');
  assert.equal(lireCleChat(m), '');
  retirerCleChat(m);
  assert.equal(m.contenu.has(CLE_MEMOIRE_CLE), false);
  assert.equal(lireCleChat(null), '');
  assert.equal(ecrireCleChat(null, CLE), false);
});

test('une mémoire qui refuse d\'écrire ne fait pas planter le chat', () => {
  const pleine: Memoire = {
    getItem: () => {
      throw new Error('bloquée');
    },
    setItem: () => {
      throw new Error('pleine');
    },
    removeItem: () => {
      throw new Error('bloquée');
    },
  };
  assert.equal(ecrireCleChat(pleine, CLE), false);
  assert.equal(lireCleChat(pleine), '');
  assert.deepEqual(lirePreferencesChat(pleine), { internet: true, programme: true });
  assert.deepEqual(lireHistoriqueChat(pleine), []);
  assert.doesNotThrow(() => ecrirePreferencesChat(pleine, { internet: false, programme: false }));
  assert.doesNotThrow(() => ecrireHistoriqueChat(pleine, [message(1, 'user')]));
  assert.doesNotThrow(() => retirerCleChat(pleine));
  assert.doesNotThrow(() => effacerChatLocal(pleine));
});

test('réglages et conversation : écrits puis relus ; une conversation vide efface l\'entrée', () => {
  const m = fausseMemoire();
  ecrirePreferencesChat(m, { internet: false, programme: true });
  assert.deepEqual(lirePreferencesChat(m), { internet: false, programme: true });
  m.contenu.set(CLE_MEMOIRE_PREFS, '{pas du json');
  assert.deepEqual(lirePreferencesChat(m), { internet: true, programme: true });
  ecrireHistoriqueChat(m, [message(1, 'user'), message(2, 'assistant')]);
  assert.deepEqual(lireHistoriqueChat(m).map((x) => x.id), ['m1', 'm2']);
  ecrireHistoriqueChat(m, []);
  assert.equal(m.contenu.has(CLE_MEMOIRE_HISTORIQUE), false);
});

test('effacerChatLocal retire la clé, les réglages et la conversation', () => {
  const m = fausseMemoire();
  ecrireCleChat(m, CLE);
  ecrirePreferencesChat(m, { internet: false, programme: false });
  ecrireHistoriqueChat(m, [message(1, 'user')]);
  m.contenu.set('autre-reglage', '1');
  effacerChatLocal(m);
  assert.deepEqual([...m.contenu.keys()], ['autre-reglage']);
});
