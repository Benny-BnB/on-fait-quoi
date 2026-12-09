// Tests de l'appel à Claude avec un FAUX client (aucun réseau, aucune clé). On vérifie la demande envoyée et la lecture de la réponse.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_RECHERCHES, MODELE_CHAT } from './chat.ts';
import { parametres, poserQuestion, statutDe } from './chatApi.ts';
import type { ClientChat, EtatChat } from './chatApi.ts';

type Evenement = { type: 'content_block_start'; content_block: { type: string } } | { texte: string };
type Final = { content: unknown[]; stop_reason: string };

// Un faux « flux » : à finalMessage(), il rejoue les événements puis rend le message final (ou l'erreur)
function fauxFlux(evenements: Evenement[], final: Final | Error) {
  const ecouteurs: Record<string, ((...a: unknown[]) => void)[]> = {};
  const flux = {
    on(nom: string, f: (...a: unknown[]) => void) {
      (ecouteurs[nom] ??= []).push(f);
      return flux;
    },
    async finalMessage() {
      for (const e of evenements) {
        if ('texte' in e) for (const f of ecouteurs.text ?? []) f(e.texte, '');
        else for (const f of ecouteurs.streamEvent ?? []) f(e, {});
      }
      if (final instanceof Error) throw final;
      return final;
    },
  };
  return flux;
}

type Appel = { params: Record<string, unknown>; options: unknown };
function fauxClient(flux: ReturnType<typeof fauxFlux>[]): { client: ClientChat; appels: Appel[] } {
  const appels: Appel[] = [];
  let i = 0;
  const client = {
    messages: {
      stream(params: Record<string, unknown>, options: unknown) {
        appels.push({ params: structuredClone(params), options });
        const f = flux[i++];
        if (!f) throw new Error('plus de réponse prévue');
        return f;
      },
    },
  } as unknown as ClientChat;
  return { client, appels };
}

const erreurHttp = (status: number): Error => Object.assign(new Error(`HTTP ${status}`), { status });
const demande = { historique: [{ role: 'user' as const, content: 'Où manger ce soir ?' }], contexte: 'Date et heure : test', internet: true };
const rappels = () => {
  const vus: string[] = [];
  const etats: EtatChat[] = [];
  return { vus, etats, r: { surTexte: (t: string) => vus.push(t), surEtat: (e: EtatChat) => etats.push(e) } };
};

test('la demande : bon modèle, réflexion courte, consignes + contexte, recherche internet limitée', () => {
  const p = parametres([{ role: 'user', content: 'Salut' }], 'CONTEXTE', true);
  assert.equal(p.model, MODELE_CHAT);
  assert.equal(p.model, 'claude-opus-5-5');
  assert.deepEqual(p.output_config, { effort: 'low' });
  assert.equal(Array.isArray(p.system) && p.system.length, 2);
  assert.deepEqual(p.tools, [{ type: 'web_search_20260209', name: 'web_search', max_uses: MAX_RECHERCHES }]);
  assert.equal(p.thinking, undefined); // avec ce modèle, la réflexion est toujours là : on n'envoie rien
  assert.equal('temperature' in p, false);
  assert.equal('tools' in parametres([], '', false), false);
});

test('la réponse arrive morceau par morceau, puis le texte final, sans clé dans la demande', async () => {
  const { client, appels } = fauxClient([fauxFlux([{ type: 'content_block_start', content_block: { type: 'thinking' } }, { type: 'content_block_start', content_block: { type: 'text' } }, { texte: 'Va au ' }, { texte: 'marché.' }], { content: [{ type: 'text', text: 'Va au marché.' }], stop_reason: 'end_turn' })]);
  const { vus, etats, r } = rappels();
  const rep = await poserQuestion(client, demande, r);
  assert.deepEqual(vus, ['Va au ', 'Va au marché.']);
  assert.deepEqual(etats, ['reflexion', 'redaction']);
  assert.equal(rep.texte, 'Va au marché.');
  assert.equal(rep.fin, 'fin');
  assert.equal(rep.sansInternet, false);
  assert.equal(appels.length, 1);
  assert.deepEqual(appels[0]?.params.messages, [{ role: 'user', content: 'Où manger ce soir ?' }]);
  assert.doesNotMatch(JSON.stringify(appels[0]?.params), /sk-ant/);
});

test('une recherche internet : l\'état « recherche », les deux morceaux de texte séparés, les sources de la réponse', async () => {
  const final: Final = {
    content: [
      { type: 'server_tool_use', name: 'web_search', input: {} },
      { type: 'web_search_tool_result', content: [{ type: 'web_search_result', url: 'https://exemple.fr/a', title: 'Page A' }, { type: 'web_search_result', url: 'http://non-sur.fr', title: 'Non' }] },
      { type: 'text', text: 'Ouvert jusqu\'à 22 h.' },
    ],
    stop_reason: 'end_turn',
  };
  const { client } = fauxClient([fauxFlux([{ type: 'content_block_start', content_block: { type: 'text' } }, { texte: 'Je regarde.' }, { type: 'content_block_start', content_block: { type: 'server_tool_use' } }, { type: 'content_block_start', content_block: { type: 'text' } }, { texte: 'Ouvert jusqu\'à 22 h.' }], final)]);
  const { etats, r } = rappels();
  const rep = await poserQuestion(client, demande, r);
  assert.deepEqual(etats, ['redaction', 'recherche', 'redaction']);
  assert.equal(rep.texte, 'Je regarde.\n\nOuvert jusqu\'à 22 h.');
  assert.deepEqual(rep.sources, [{ titre: 'Page A', url: 'https://exemple.fr/a', site: 'exemple.fr' }]);
});

test('sans recherche internet demandée, aucun outil n\'est envoyé', async () => {
  const { client, appels } = fauxClient([fauxFlux([{ texte: 'ok' }], { content: [], stop_reason: 'end_turn' })]);
  await poserQuestion(client, { ...demande, internet: false }, rappels().r);
  assert.equal('tools' in (appels[0]?.params ?? {}), false);
});

test('une longue recherche coupée en deux (pause_turn) est reprise là où elle s\'est arrêtée', async () => {
  const bloc = { type: 'server_tool_use', name: 'web_search', input: {} };
  const { client, appels } = fauxClient([
    fauxFlux([{ type: 'content_block_start', content_block: { type: 'server_tool_use' } }], { content: [bloc], stop_reason: 'pause_turn' }),
    fauxFlux([{ type: 'content_block_start', content_block: { type: 'text' } }, { texte: 'Voilà.' }], { content: [{ type: 'text', text: 'Voilà.' }], stop_reason: 'end_turn' }),
  ]);
  const rep = await poserQuestion(client, demande, rappels().r);
  assert.equal(rep.texte, 'Voilà.');
  assert.equal(appels.length, 2);
  assert.deepEqual(appels[1]?.params.messages, [{ role: 'user', content: 'Où manger ce soir ?' }, { role: 'assistant', content: [bloc] }]);
});

test('une pause qui n\'en finit pas s\'arrête au bout de quelques reprises', async () => {
  const pause = () => fauxFlux([], { content: [{ type: 'server_tool_use', name: 'web_search', input: {} }], stop_reason: 'pause_turn' });
  const { client, appels } = fauxClient([pause(), pause(), pause(), pause(), pause()]);
  const rep = await poserQuestion(client, demande, rappels().r);
  assert.equal(appels.length, 4);
  assert.equal(rep.fin, 'coupee');
});

test('si le compte refuse la recherche internet (erreur 400), la question est reposée une fois sans elle', async () => {
  const { client, appels } = fauxClient([fauxFlux([], erreurHttp(400)), fauxFlux([{ texte: 'Réponse sans internet.' }], { content: [], stop_reason: 'end_turn' })]);
  const rep = await poserQuestion(client, demande, rappels().r);
  assert.equal(rep.texte, 'Réponse sans internet.');
  assert.equal(rep.sansInternet, true);
  assert.equal(appels.length, 2);
  assert.equal('tools' in (appels[0]?.params ?? {}), true);
  assert.equal('tools' in (appels[1]?.params ?? {}), false);
});

test('une erreur 400 sans recherche internet n\'est pas reposée : elle remonte', async () => {
  const { client, appels } = fauxClient([fauxFlux([], erreurHttp(400))]);
  await assert.rejects(poserQuestion(client, { ...demande, internet: false }, rappels().r), (e: unknown) => statutDe(e) === 400);
  assert.equal(appels.length, 1);
});

test('les autres erreurs remontent avec leur code (clé refusée, trop de demandes…)', async () => {
  for (const code of [401, 429, 529]) {
    const { client } = fauxClient([fauxFlux([], erreurHttp(code))]);
    await assert.rejects(poserQuestion(client, demande, rappels().r), (e: unknown) => statutDe(e) === code);
  }
  assert.equal(statutDe(new Error('réseau')), undefined);
  assert.equal(statutDe(null), undefined);
});

test('le bouton Stop : la réponse commencée est gardée et marquée comme interrompue', async () => {
  const controle = new AbortController();
  const f = fauxFlux([{ texte: 'Début de répon' }], new Error('annulé'));
  const original = f.finalMessage.bind(f);
  f.finalMessage = async () => {
    try {
      return await original();
    } catch (e) {
      controle.abort();
      throw e;
    }
  };
  const { client, appels } = fauxClient([f]);
  const rep = await poserQuestion(client, demande, rappels().r, controle.signal);
  assert.equal(rep.fin, 'annulee');
  assert.equal(rep.texte, 'Début de répon');
  assert.deepEqual(appels[0]?.options, { signal: controle.signal });
});

test('un refus de Claude et une réponse coupée sont signalés', async () => {
  const refus = fauxClient([fauxFlux([], { content: [], stop_reason: 'refusal' })]);
  assert.equal((await poserQuestion(refus.client, demande, rappels().r)).fin, 'refus');
  const coupee = fauxClient([fauxFlux([{ texte: 'Début' }], { content: [], stop_reason: 'max_tokens' })]);
  const rep = await poserQuestion(coupee.client, demande, rappels().r);
  assert.equal(rep.fin, 'coupee');
  assert.equal(rep.texte, 'Début');
});
