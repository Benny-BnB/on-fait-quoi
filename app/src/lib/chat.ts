// Le chat « Demander à Claude » : toute la logique qui ne dépend ni de l'écran ni du réseau (elle est testée à part).
// La clé personnelle, la conversation et les deux réglages restent dans la mémoire du navigateur de ce téléphone :
// ils ne font JAMAIS partie des données du voyage, ni des sauvegardes, ni des liens et QR de partage.

export const MODELE_CHAT = 'claude-opus-5-5';
export const MAX_RECHERCHES = 3; // recherches internet au plus par question (chacune est facturée à part, quelques centimes)
export const MAX_TOKENS_REPONSE = 16000;
export const MAX_MESSAGES_GARDES = 60; // ce que le téléphone garde de la conversation
export const MAX_MESSAGES_ENVOYES = 24; // ce qui part avec chaque question (les plus récents) : au-delà, ça coûte pour rien
export const MAX_CARACTERES_QUESTION = 4000;
export const MAX_SOURCES = 6;

// ---------- La clé ----------

// Ce que l'on colle depuis la console : espaces, retours à la ligne et guillemets autour sont retirés
export function nettoyerCle(brut: string): string {
  return brut.replace(/^[\s"'“”«»]+|[\s"'“”«»]+$/g, '').replace(/\s+/g, '');
}

// Une clé Anthropic commence par « sk-ant- » et n'a ni espace ni caractère étrange. On ne la teste pas en ligne : le premier message le fera.
export function cleValide(brut: string): boolean {
  const cle = nettoyerCle(brut);
  return /^sk-ant-[A-Za-z0-9_-]{16,300}$/.test(cle);
}

// « sk-ant-…9fQ2 » : de quoi reconnaître la clé sans la montrer
export function cleMasquee(cle: string): string {
  const c = nettoyerCle(cle);
  return c.length <= 8 ? '…' : `sk-ant-…${c.slice(-4)}`;
}

// ---------- Les réglages du chat ----------

export type PreferencesChat = {
  internet: boolean; // Claude peut chercher sur internet (horaires, actualités, prix) : quelques centimes de plus par recherche
  programme: boolean; // Claude reçoit le programme du voyage (étapes, vols, logements, jours proches) pour répondre à ta situation
};

export const PREFERENCES_PAR_DEFAUT: PreferencesChat = { internet: true, programme: true };

export function normaliserPreferences(brut: unknown): PreferencesChat {
  if (typeof brut !== 'object' || brut === null) return { ...PREFERENCES_PAR_DEFAUT };
  const o = brut as Record<string, unknown>;
  return {
    internet: typeof o.internet === 'boolean' ? o.internet : PREFERENCES_PAR_DEFAUT.internet,
    programme: typeof o.programme === 'boolean' ? o.programme : PREFERENCES_PAR_DEFAUT.programme,
  };
}

// ---------- La conversation ----------

export type SourceWeb = { titre: string; url: string; site: string };
export type MessageChat = { id: string; role: 'user' | 'assistant'; texte: string; sources?: SourceWeb[]; instant: number };

// Seules les adresses https s'ouvrent (jamais javascript:, data:, http…)
export function adresseSure(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 2000) return false;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export function nomDuSite(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function sourceDe(url: unknown, titre: unknown): SourceWeb | null {
  if (!adresseSure(url)) return null;
  const site = nomDuSite(url);
  const t = typeof titre === 'string' ? titre.replace(/\s+/g, ' ').trim().slice(0, 140) : '';
  return { titre: t === '' ? site : t, url, site };
}

// Les pages que Claude a consultées : les résultats de recherche de la réponse et les passages cités, sans doublon, six au plus
export function sourcesDesBlocs(blocs: readonly unknown[]): SourceWeb[] {
  const vues = new Set<string>();
  const sources: SourceWeb[] = [];
  const ajouter = (s: SourceWeb | null) => {
    if (s && !vues.has(s.url) && sources.length < MAX_SOURCES) {
      vues.add(s.url);
      sources.push(s);
    }
  };
  for (const b of blocs) {
    if (typeof b !== 'object' || b === null) continue;
    const bloc = b as Record<string, unknown>;
    if (bloc.type === 'web_search_tool_result' && Array.isArray(bloc.content)) {
      for (const r of bloc.content) {
        if (typeof r === 'object' && r !== null) ajouter(sourceDe((r as Record<string, unknown>).url, (r as Record<string, unknown>).title));
      }
    } else if (bloc.type === 'text' && Array.isArray(bloc.citations)) {
      for (const c of bloc.citations) {
        if (typeof c === 'object' && c !== null) ajouter(sourceDe((c as Record<string, unknown>).url, (c as Record<string, unknown>).title));
      }
    }
  }
  return sources;
}

// Ce qui est relu dans la mémoire du navigateur : tout ce qui est abîmé ou étrange est écarté
export function normaliserHistorique(brut: unknown): MessageChat[] {
  if (!Array.isArray(brut)) return [];
  const sortie: MessageChat[] = [];
  for (const m of brut) {
    if (typeof m !== 'object' || m === null) continue;
    const o = m as Record<string, unknown>;
    if ((o.role !== 'user' && o.role !== 'assistant') || typeof o.texte !== 'string' || o.texte.trim() === '') continue;
    const sources = Array.isArray(o.sources) ? o.sources.map((s) => (typeof s === 'object' && s !== null ? sourceDe((s as Record<string, unknown>).url, (s as Record<string, unknown>).titre) : null)).filter((s): s is SourceWeb => s !== null).slice(0, MAX_SOURCES) : [];
    sortie.push({
      id: typeof o.id === 'string' && o.id !== '' ? o.id : `m${sortie.length}`,
      role: o.role,
      texte: o.texte.slice(0, 30000),
      ...(sources.length > 0 ? { sources } : {}),
      instant: typeof o.instant === 'number' && Number.isFinite(o.instant) ? o.instant : 0,
    });
  }
  return sortie.slice(-MAX_MESSAGES_GARDES);
}

export function garderLesDerniers(messages: readonly MessageChat[]): MessageChat[] {
  return messages.slice(-MAX_MESSAGES_GARDES);
}

export type MessageApi = { role: 'user' | 'assistant'; content: string };

// Ce qui part chez Anthropic avec la question : les derniers messages, en commençant par une question, deux messages de suite du même côté réunis
export function messagesPourApi(historique: readonly MessageChat[], max = MAX_MESSAGES_ENVOYES): MessageApi[] {
  const recents = historique.filter((m) => m.texte.trim() !== '').slice(-max);
  while (recents.length > 0 && recents[0]?.role !== 'user') recents.shift();
  const sortie: MessageApi[] = [];
  for (const m of recents) {
    const dernier = sortie[sortie.length - 1];
    if (dernier && dernier.role === m.role) dernier.content = `${dernier.content}\n\n${m.texte}`;
    else sortie.push({ role: m.role, content: m.texte });
  }
  return sortie;
}

export function nouvelIdentifiant(instant: number, rang: number): string {
  return `${instant.toString(36)}-${rang}`;
}

// ---------- Les consignes données à Claude ----------

export const CONSIGNES_CHAT = [
  'Tu es l\'assistant de voyage intégré à une petite application personnelle. Tu parles à un voyageur francophone qui est en voyage, souvent sur son téléphone, parfois pressé.',
  '',
  'Façon de répondre :',
  '- En français simple, chaleureux, sans jargon. Va droit au but : la réponse d\'abord, les détails ensuite, et seulement s\'ils servent.',
  '- Court par défaut (quelques phrases ou une liste de 3 à 5 points). Plus long seulement si la question le demande vraiment.',
  '- Mise en forme légère, lisible sur un petit écran : pas de titres, pas de tableaux. Des listes à puces courtes et du gras pour l\'essentiel suffisent.',
  '- Donne des prix, des durées et des distances en ordres de grandeur, dans la devise du pays visité et en euros quand c\'est utile.',
  '- Si tu as cherché sur internet, réponds avec ce que tu as trouvé sans annoncer que tu vas chercher, et sans rien écrire avant d\'avoir ta réponse.',
  '',
  'Honnêteté :',
  '- N\'invente jamais un horaire, un prix, un numéro de téléphone, une adresse ou une règle. Si tu n\'es pas sûr, ou si tu n\'as pas pu vérifier, dis-le franchement et dis comment vérifier.',
  '- Les horaires, tarifs et ouvertures changent : quand tu les donnes sans les avoir vérifiés sur internet, précise qu\'ils sont à confirmer.',
  '- Appuie-toi sur le programme du voyageur quand il t\'est fourni (dates, ville du moment, vols, logements). S\'il manque une information utile pour bien répondre, pose une seule question courte.',
  '',
  'Sécurité et règles locales :',
  '- En cas d\'urgence (santé, danger, accident, vol de papiers), donne d\'abord le réflexe à avoir (appeler les secours locaux, l\'ambassade ou le consulat) avant tout le reste.',
  '- Pour les lois et usages locaux (drogues, alcool, tenue, photographie, drones, jours fériés religieux), sois précis et prudent, surtout dans les pays du Golfe : ne minimise jamais un risque légal.',
  '- Tu ne remplaces pas un médecin, un avocat ni les autorités : pour un cas grave, dis-le simplement.',
].join('\n');

// Le texte du contexte (date, lieu, programme) vient après les consignes, dans un bloc à part
export function systemePourApi(contexte: string): { type: 'text'; text: string }[] {
  const blocs: { type: 'text'; text: string }[] = [{ type: 'text', text: CONSIGNES_CHAT }];
  if (contexte.trim() !== '') blocs.push({ type: 'text', text: contexte });
  return blocs;
}

// ---------- Les erreurs, en clair ----------

export type ErreurChat = { message: string; cle: boolean; reessayer: boolean };

// Selon le code renvoyé par Anthropic (jamais d'après le texte de l'erreur : il peut changer)
export function erreurLisible(statut: number | undefined, enLigne: boolean): ErreurChat {
  if (statut === undefined) {
    return enLigne
      ? { message: 'La connexion avec Anthropic a échoué. Vérifie ton réseau (Wi-Fi ou données mobiles), puis réessaie.', cle: false, reessayer: true }
      : { message: 'Pas de connexion pour le moment : le chat a besoin d\'internet.', cle: false, reessayer: true };
  }
  if (statut === 401) return { message: 'Anthropic n\'accepte pas cette clé. Elle a peut-être été supprimée ou mal copiée : remets-la dans les réglages du chat.', cle: true, reessayer: false };
  if (statut === 403) return { message: 'Cette clé n\'a pas le droit de faire cette demande. Crée-en une nouvelle sur console.anthropic.com et remets-la dans les réglages du chat.', cle: true, reessayer: false };
  if (statut === 402 || statut === 400) return { message: 'Anthropic a refusé la demande. La cause la plus fréquente : plus de crédit sur ton compte (console.anthropic.com › Billing). Vérifie-le, puis réessaie.', cle: false, reessayer: true };
  if (statut === 404) return { message: 'Le modèle de Claude n\'est pas disponible avec cette clé. Vérifie ton compte sur console.anthropic.com.', cle: true, reessayer: false };
  if (statut === 413) return { message: 'La conversation est devenue trop longue. Efface-la dans les réglages du chat et recommence.', cle: false, reessayer: false };
  if (statut === 429) return { message: 'Trop de demandes en peu de temps, ou limite de dépense atteinte sur ton compte. Attends une minute, puis réessaie.', cle: false, reessayer: true };
  if (statut >= 500) return { message: 'Les serveurs d\'Anthropic sont occupés. Réessaie dans un instant.', cle: false, reessayer: true };
  return { message: `Une erreur est survenue (code ${statut}). Réessaie ; si ça continue, vérifie ta clé dans les réglages du chat.`, cle: false, reessayer: true };
}

// Les suggestions du départ : de quoi se lancer sans rien taper
export const SUGGESTIONS_CHAT: readonly string[] = [
  'Que faire demain si la météo est mauvaise ?',
  'Quels sont les pièges à touristes à éviter ici ?',
  'Combien laisser en pourboire ?',
  'Quelle appli de taxi marche le mieux ici ?',
];

// ---------- La mémoire du navigateur ----------

export const CLE_MEMOIRE_CLE = 'on-fait-quoi:chat-cle';
export const CLE_MEMOIRE_PREFS = 'on-fait-quoi:chat-prefs';
export const CLE_MEMOIRE_HISTORIQUE = 'on-fait-quoi:chat-historique';

export type Memoire = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function lireCleChat(m: Memoire | null): string {
  try {
    const brut = m?.getItem(CLE_MEMOIRE_CLE) ?? '';
    return cleValide(brut) ? nettoyerCle(brut) : '';
  } catch {
    return '';
  }
}

// Renvoie faux si le navigateur refuse d'écrire (navigation privée, mémoire pleine) : la clé n'est alors pas retenue
export function ecrireCleChat(m: Memoire | null, cle: string): boolean {
  try {
    if (!m || !cleValide(cle)) return false;
    m.setItem(CLE_MEMOIRE_CLE, nettoyerCle(cle));
    return true;
  } catch {
    return false;
  }
}

export function retirerCleChat(m: Memoire | null): void {
  try {
    m?.removeItem(CLE_MEMOIRE_CLE);
  } catch {
    // sans importance
  }
}

export function lirePreferencesChat(m: Memoire | null): PreferencesChat {
  try {
    return normaliserPreferences(JSON.parse(m?.getItem(CLE_MEMOIRE_PREFS) ?? 'null') as unknown);
  } catch {
    return { ...PREFERENCES_PAR_DEFAUT };
  }
}

export function ecrirePreferencesChat(m: Memoire | null, prefs: PreferencesChat): void {
  try {
    m?.setItem(CLE_MEMOIRE_PREFS, JSON.stringify(prefs));
  } catch {
    // sans importance : le choix n'est simplement pas retenu
  }
}

export function lireHistoriqueChat(m: Memoire | null): MessageChat[] {
  try {
    return normaliserHistorique(JSON.parse(m?.getItem(CLE_MEMOIRE_HISTORIQUE) ?? 'null') as unknown);
  } catch {
    return [];
  }
}

export function ecrireHistoriqueChat(m: Memoire | null, messages: readonly MessageChat[]): void {
  try {
    if (messages.length === 0) m?.removeItem(CLE_MEMOIRE_HISTORIQUE);
    else m?.setItem(CLE_MEMOIRE_HISTORIQUE, JSON.stringify(garderLesDerniers(messages)));
  } catch {
    // mémoire pleine : la conversation reste à l'écran, mais ne sera pas retrouvée à la prochaine ouverture
  }
}

// « Tout supprimer » efface aussi la clé, la conversation et les réglages du chat
export function effacerChatLocal(m: Memoire | null): void {
  try {
    m?.removeItem(CLE_MEMOIRE_CLE);
    m?.removeItem(CLE_MEMOIRE_PREFS);
    m?.removeItem(CLE_MEMOIRE_HISTORIQUE);
  } catch {
    // sans importance
  }
}
