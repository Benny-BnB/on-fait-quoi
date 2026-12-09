import type { ClientChat } from '../lib/chatApi.ts';

// Le client Anthropic est chargé seulement quand on pose une question : le reste de l'app n'en paie pas le poids.
// Les questions partent directement de ce téléphone vers api.anthropic.com : aucun autre serveur au milieu, aucune clé dans le code de l'app.
export async function creerClient(cle: string): Promise<ClientChat> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // dangerouslyAllowBrowser : le nom du réglage du SDK. Ici la clé est celle de la personne, saisie par elle, gardée sur son téléphone.
  return new Anthropic({ apiKey: cle, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 120_000 });
}
