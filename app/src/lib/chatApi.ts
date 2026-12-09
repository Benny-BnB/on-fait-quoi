// L'appel à Claude, en direct (la réponse arrive mot à mot). Le client Anthropic est donné de l'extérieur : les tests y mettent un faux.
// La clé n'est jamais lue ici : elle ne sert qu'à fabriquer le client (ui/chatClient.ts).

import type Anthropic from '@anthropic-ai/sdk';
import { MAX_RECHERCHES, MAX_TOKENS_REPONSE, MODELE_CHAT, MAX_SOURCES, sourcesDesBlocs, systemePourApi } from './chat.ts';
import type { MessageApi, SourceWeb } from './chat.ts';

export type EtatChat = 'reflexion' | 'recherche' | 'redaction';
export type RappelsChat = {
  surTexte: (texteComplet: string) => void; // le texte de la réponse, à chaque nouveau morceau
  surEtat: (etat: EtatChat) => void; // ce que Claude est en train de faire
};
export type DemandeChat = { historique: readonly MessageApi[]; contexte: string; internet: boolean };
export type FinReponse = 'fin' | 'coupee' | 'refus' | 'annulee';
export type ReponseChat = {
  texte: string;
  sources: SourceWeb[];
  fin: FinReponse;
  sansInternet: boolean; // la recherche internet a été refusée par le compte : la réponse vient sans elle
};

export type ClientChat = Pick<Anthropic, 'messages'>;

const MAX_REPRISES = 3; // une longue recherche peut être coupée en plusieurs morceaux par Anthropic : on la reprend là où elle s'est arrêtée

export function statutDe(erreur: unknown): number | undefined {
  if (typeof erreur === 'object' && erreur !== null && 'status' in erreur) {
    const s = (erreur as { status: unknown }).status;
    return typeof s === 'number' ? s : undefined;
  }
  return undefined;
}

export function parametres(messages: Anthropic.MessageParam[], contexte: string, internet: boolean): Anthropic.MessageStreamParams {
  const recherche: Anthropic.WebSearchTool20260209 = { type: 'web_search_20260209', name: 'web_search', max_uses: MAX_RECHERCHES };
  return {
    model: MODELE_CHAT,
    max_tokens: MAX_TOKENS_REPONSE,
    system: systemePourApi(contexte),
    messages,
    // Le téléphone attend la réponse : on garde la réflexion courte (effort « low »). Claude réfléchit toujours un peu avec ce modèle.
    output_config: { effort: 'low' },
    ...(internet ? { tools: [recherche] } : {}),
  };
}

export async function poserQuestion(client: ClientChat, demande: DemandeChat, rappels: RappelsChat, signal?: AbortSignal): Promise<ReponseChat> {
  let messages: Anthropic.MessageParam[] = demande.historique.map((m) => ({ role: m.role, content: m.content }));
  let internet = demande.internet;
  let sansInternet = false;
  let texte = '';
  const sources: SourceWeb[] = [];
  let fin: FinReponse = 'coupee';

  for (let reprise = 0; reprise <= MAX_REPRISES; ) {
    const flux = client.messages.stream(parametres(messages, demande.contexte, internet), signal ? { signal } : undefined);
    flux.on('streamEvent', (evenement) => {
      if (evenement.type !== 'content_block_start') return;
      const bloc = evenement.content_block;
      if (bloc.type === 'server_tool_use') rappels.surEtat('recherche');
      else if (bloc.type === 'thinking' || bloc.type === 'redacted_thinking') rappels.surEtat('reflexion');
      else if (bloc.type === 'text') {
        // Deux morceaux de texte (avant et après une recherche) ne se collent pas
        if (texte !== '' && !texte.endsWith('\n\n')) texte += '\n\n';
        rappels.surEtat('redaction');
      }
    });
    flux.on('text', (morceau) => {
      texte += morceau;
      rappels.surTexte(texte);
    });

    let message: Anthropic.Message;
    try {
      message = await flux.finalMessage();
    } catch (erreur) {
      if (signal?.aborted) return { texte: texte.trim(), sources, fin: 'annulee', sansInternet };
      // Le compte refuse la recherche internet (réglage de la console, par exemple) : on repose la question sans elle, une seule fois
      if (internet && !sansInternet && texte === '' && statutDe(erreur) === 400) {
        internet = false;
        sansInternet = true;
        continue;
      }
      throw erreur;
    }

    for (const s of sourcesDesBlocs(message.content)) {
      if (sources.length < MAX_SOURCES && !sources.some((x) => x.url === s.url)) sources.push(s);
    }
    if (message.stop_reason === 'pause_turn') {
      messages = [...messages, { role: 'assistant', content: message.content as Anthropic.ContentBlockParam[] }];
      reprise += 1;
      continue;
    }
    fin = message.stop_reason === 'refusal' ? 'refus' : message.stop_reason === 'max_tokens' || message.stop_reason === 'model_context_window_exceeded' ? 'coupee' : 'fin';
    break;
  }
  return { texte: texte.trim(), sources, fin, sansInternet };
}
