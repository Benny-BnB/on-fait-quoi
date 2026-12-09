import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { useStore } from '../data/store.ts';
import {
  MAX_CARACTERES_QUESTION,
  SUGGESTIONS_CHAT,
  cleMasquee,
  cleValide,
  ecrireCleChat,
  ecrireHistoriqueChat,
  ecrirePreferencesChat,
  erreurLisible,
  lireCleChat,
  lireHistoriqueChat,
  lirePreferencesChat,
  messagesPourApi,
  nouvelIdentifiant,
  retirerCleChat,
} from '../lib/chat.ts';
import type { ErreurChat, MessageChat, Memoire, PreferencesChat, SourceWeb } from '../lib/chat.ts';
import { poserQuestion, statutDe } from '../lib/chatApi.ts';
import type { EtatChat } from '../lib/chatApi.ts';
import { contexteMinimal, contexteVoyage } from '../lib/chatContexte.ts';
import { analyserMarkdown } from '../lib/markdown.ts';
import type { Bloc, Noeud } from '../lib/markdown.ts';
import { aujourdhuiIso, fuseauTelephone } from '../lib/temps.ts';
import { creerClient } from './chatClient.ts';
import { BoutonConfirme, Champ, Page, Repli } from './commun.tsx';

function memoireLocale(): Memoire | null {
  try {
    return window.localStorage;
  } catch {
    return null; // navigation privée, données de sites bloquées…
  }
}

function Ligne(props: { noeuds: Noeud[] }) {
  return (
    <>
      {props.noeuds.map((n, i) => {
        switch (n.t) {
          case 'texte':
            return n.v;
          case 'gras':
            return (
              <strong key={i}>
                <Ligne noeuds={n.n} />
              </strong>
            );
          case 'italique':
            return (
              <em key={i}>
                <Ligne noeuds={n.n} />
              </em>
            );
          case 'code':
            return <code key={i}>{n.v}</code>;
          case 'lien':
            return (
              <a key={i} href={n.href} target="_blank" rel="noopener noreferrer">
                <Ligne noeuds={n.n} />
              </a>
            );
        }
      })}
    </>
  );
}

function Blocs(props: { blocs: Bloc[] }) {
  return (
    <>
      {props.blocs.map((b, i) => {
        switch (b.t) {
          case 'paragraphe':
            return (
              <p key={i}>
                <Ligne noeuds={b.n} />
              </p>
            );
          case 'puces':
            return (
              <ul key={i}>
                {b.items.map((item, k) => (
                  <li key={k}>
                    <Ligne noeuds={item} />
                  </li>
                ))}
              </ul>
            );
          case 'numeros':
            return (
              <ol key={i} start={b.debut}>
                {b.items.map((item, k) => (
                  <li key={k}>
                    <Ligne noeuds={item} />
                  </li>
                ))}
              </ol>
            );
          case 'code':
            return <pre key={i}>{b.v}</pre>;
        }
      })}
    </>
  );
}

function Sources(props: { sources: SourceWeb[] }) {
  if (props.sources.length === 0) return null;
  return (
    <p class="bulle-sources">
      Sources :{' '}
      {props.sources.map((s, i) => (
        <span key={s.url}>
          {i > 0 && ' · '}
          <a href={s.url} target="_blank" rel="noopener noreferrer" title={s.titre}>
            {s.site}
          </a>
        </span>
      ))}
    </p>
  );
}

function Bulle(props: { role: 'user' | 'assistant'; texte: string; sources?: SourceWeb[]; enCours?: boolean }) {
  const blocs = useMemo(() => (props.role === 'assistant' ? analyserMarkdown(props.texte) : []), [props.role, props.texte]);
  return (
    <div class={`bulle ${props.role === 'user' ? 'moi' : 'claude'}${props.enCours ? ' en-cours' : ''}`}>
      {props.role === 'user' ? <p>{props.texte}</p> : <Blocs blocs={blocs} />}
      {props.sources && <Sources sources={props.sources} />}
    </div>
  );
}

const LIBELLE_ETAT: Record<EtatChat, string> = {
  reflexion: 'Claude réfléchit…',
  recherche: 'Claude cherche sur internet…',
  redaction: 'Claude écrit…',
};

function SaisieCle(props: { titre: string; bouton: string; onEnregistre: (cle: string) => boolean; onAnnuler?: () => void }) {
  const [saisie, definirSaisie] = useState('');
  const [echec, definirEchec] = useState(false);
  const valide = cleValide(saisie);
  return (
    <form
      class="chat-cle"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valide) return;
        if (props.onEnregistre(saisie)) definirSaisie('');
        else definirEchec(true);
      }}
    >
      <Champ etiquette={props.titre} aide="Elle commence par « sk-ant- ». Colle-la telle quelle.">
        <input
          type="password"
          value={saisie}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellcheck={false}
          placeholder="sk-ant-…"
          onInput={(e) => {
            definirSaisie(e.currentTarget.value);
            definirEchec(false);
          }}
        />
      </Champ>
      {saisie !== '' && !valide && <p class="message attention">Cette clé ne ressemble pas à une clé Anthropic (elle commence par « sk-ant- » et ne contient pas d'espace).</p>}
      {echec && <p class="message erreur">Ce téléphone refuse de garder la clé (navigation privée ?). Ouvre l'app dans Safari, hors navigation privée.</p>}
      <button type="submit" class="bouton" disabled={!valide}>
        {props.bouton}
      </button>
      {props.onAnnuler && (
        <button type="button" class="bouton secondaire" onClick={props.onAnnuler}>
          Annuler
        </button>
      )}
    </form>
  );
}

function Presentation(props: { onCle: (cle: string) => boolean }) {
  return (
    <>
      <section class="carte">
        <h2>Pose tes questions à Claude</h2>
        <p>Une question sur le voyage, une réponse en direct : où manger, comment se déplacer, quoi faire s'il pleut, ce qui est permis ou non, un imprévu… Claude connaît ton programme et peut chercher sur internet.</p>
        <p class="discret">Pour que ça marche, il faut ta clé personnelle Anthropic (un peu comme un mot de passe). Il suffit de la créer une fois :</p>
        <ol class="etapes-cle">
          <li>
            Ouvre{' '}
            <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">
              console.anthropic.com
            </a>{' '}
            et connecte-toi (ou crée un compte).
          </li>
          <li>Dans « Billing », ajoute un peu de crédit. Tu peux y fixer une limite de dépense par mois pour être tranquille.</li>
          <li>Dans « API keys », touche « Create key », copie la clé, puis reviens la coller ci-dessous.</li>
        </ol>
        <SaisieCle titre="Ta clé Anthropic" bouton="Enregistrer la clé" onEnregistre={props.onCle} />
      </section>
      <section class="carte" aria-label="Ce qu'il faut savoir">
        <h2>Ce qu'il faut savoir</h2>
        <ul class="liste-simple">
          <li>La clé reste dans la mémoire de ce téléphone. Elle n'est jamais dans les données du voyage, les sauvegardes, les liens ni les QR de partage.</li>
          <li>Tes questions partent directement de ce téléphone chez Anthropic : aucun autre serveur au milieu.</li>
          <li>Chaque réponse est facturée sur ton compte Anthropic : quelques centimes, un peu plus avec la recherche sur internet.</li>
          <li>Claude peut se tromper : vérifie les horaires, les prix et les règles qui comptent.</li>
        </ul>
      </section>
    </>
  );
}

export function Chat() {
  const { donnees } = useStore();
  const memoire = useMemo(memoireLocale, []);
  const [cle, definirCle] = useState(() => lireCleChat(memoire));
  const [prefs, definirPrefs] = useState<PreferencesChat>(() => lirePreferencesChat(memoire));
  const [messages, definirMessages] = useState<MessageChat[]>(() => lireHistoriqueChat(memoire));
  const [saisie, definirSaisie] = useState('');
  const [enCours, definirEnCours] = useState(false);
  const [texteEnCours, definirTexteEnCours] = useState('');
  const [etat, definirEtat] = useState<EtatChat>('reflexion');
  const [erreur, definirErreur] = useState<ErreurChat | null>(null);
  const [info, definirInfo] = useState('');
  const [changerCle, definirChangerCle] = useState(false);
  const controle = useRef<AbortController | null>(null);
  const monte = useRef(true);
  const zoneSaisie = useRef<HTMLTextAreaElement>(null);
  const compteur = useRef(0);

  useEffect(() => {
    monte.current = true;
    return () => {
      monte.current = false;
      controle.current?.abort(); // on quitte l'écran : la réponse en route est abandonnée
    };
  }, []);

  // Le fil suit la réponse qui s'écrit, tant qu'on est en bas ; une nouvelle question ramène toujours en bas
  useEffect(() => {
    const bas = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    if (enCours ? bas < 220 : true) window.scrollTo({ top: document.documentElement.scrollHeight });
  }, [messages.length, texteEnCours, enCours, erreur]);

  useEffect(() => {
    const zone = zoneSaisie.current;
    if (!zone) return;
    zone.style.height = 'auto';
    if (saisie !== '') zone.style.height = `${Math.min(zone.scrollHeight, 140)}px`;
  }, [saisie]);

  const garder = (m: MessageChat[]) => {
    definirMessages(m);
    ecrireHistoriqueChat(memoire, m);
  };
  const reglerPrefs = (p: PreferencesChat) => {
    definirPrefs(p);
    ecrirePreferencesChat(memoire, p);
  };
  const enregistrerCle = (nouvelle: string): boolean => {
    if (!ecrireCleChat(memoire, nouvelle)) return false;
    definirCle(lireCleChat(memoire));
    definirChangerCle(false);
    definirErreur(null);
    return true;
  };

  async function demander(historique: MessageChat[]) {
    definirErreur(null);
    definirInfo('');
    definirTexteEnCours('');
    definirEtat('reflexion');
    definirEnCours(true);
    const annulation = new AbortController();
    controle.current = annulation;
    try {
      const maintenant = Date.now();
      const aujourdhui = aujourdhuiIso();
      const contexte = prefs.programme ? contexteVoyage(donnees, tousLesLieux(donnees), aujourdhui, maintenant, fuseauTelephone()) : contexteMinimal(aujourdhui, maintenant, fuseauTelephone());
      const client = await creerClient(cle);
      const reponse = await poserQuestion(client, { historique: messagesPourApi(historique), contexte, internet: prefs.internet }, { surTexte: (t) => monte.current && definirTexteEnCours(t), surEtat: (e) => monte.current && definirEtat(e) }, annulation.signal);
      if (!monte.current) return;
      if (reponse.sansInternet) {
        reglerPrefs({ ...prefs, internet: false });
        definirInfo('La recherche sur internet n\'est pas disponible avec ta clé (elle se règle dans la console Anthropic) : cette réponse vient de Claude seul, et je l\'ai coupée dans les réglages du chat.');
      }
      if (reponse.fin === 'refus' && reponse.texte === '') {
        definirErreur({ message: 'Claude n\'a pas pu répondre à cette question. Reformule-la ou pose-en une autre.', cle: false, reessayer: false });
      } else if (reponse.texte === '') {
        definirErreur({ message: reponse.fin === 'annulee' ? 'Arrêté avant la moindre réponse.' : 'Claude n\'a rien répondu. Réessaie.', cle: false, reessayer: reponse.fin !== 'annulee' });
      } else {
        const marque = reponse.fin === 'coupee' ? '\n\n*(Réponse coupée : écris « continue » pour la suite.)*' : reponse.fin === 'annulee' ? '\n\n*(Réponse interrompue.)*' : '';
        compteur.current += 1;
        const message: MessageChat = { id: nouvelIdentifiant(maintenant, compteur.current), role: 'assistant', texte: `${reponse.texte}${marque}`, ...(reponse.sources.length > 0 ? { sources: reponse.sources } : {}), instant: Date.now() };
        garder([...historique, message]);
      }
    } catch (e) {
      if (monte.current) definirErreur(erreurLisible(statutDe(e), navigator.onLine));
    } finally {
      if (monte.current) {
        definirEnCours(false);
        definirTexteEnCours('');
      }
      controle.current = null;
    }
  }

  function envoyer(texte: string) {
    const question = texte.trim().slice(0, MAX_CARACTERES_QUESTION);
    if (question === '' || enCours) return;
    compteur.current += 1;
    const message: MessageChat = { id: nouvelIdentifiant(Date.now(), compteur.current), role: 'user', texte: question, instant: Date.now() };
    const suite = [...messages, message];
    garder(suite);
    definirSaisie('');
    void demander(suite);
  }

  const derniereEstQuestion = messages.length > 0 && messages[messages.length - 1]?.role === 'user';

  if (cle === '') {
    return (
      <Page titre="Demander à Claude" retour={{ href: '#/', libelle: 'Accueil' }}>
        <Presentation onCle={enregistrerCle} />
      </Page>
    );
  }

  return (
    <Page titre="Demander à Claude" retour={{ href: '#/', libelle: 'Accueil' }}>
      <div class="chat">
        <Repli titre="Réglages du chat" detail={cleMasquee(cle)} ouvert={changerCle}>
          <label class="interrupteur">
            <input type="checkbox" checked={prefs.internet} onChange={(e) => reglerPrefs({ ...prefs, internet: e.currentTarget.checked })} />
            <span>Chercher sur internet (horaires, actualités, prix) : quelques centimes de plus par recherche</span>
          </label>
          <label class="interrupteur">
            <input type="checkbox" checked={prefs.programme} onChange={(e) => reglerPrefs({ ...prefs, programme: e.currentTarget.checked })} />
            <span>Donner mon programme à Claude : étapes, vols, logements et les trois prochains jours (sans références de réservation, adresses ni téléphones)</span>
          </label>
          <p class="discret">Dans tous les cas, la date et l'heure de ton téléphone sont envoyées avec chaque question.</p>
          {changerCle ? (
            <SaisieCle titre="Nouvelle clé Anthropic" bouton="Remplacer la clé" onEnregistre={enregistrerCle} onAnnuler={() => definirChangerCle(false)} />
          ) : (
            <button type="button" class="bouton secondaire" onClick={() => definirChangerCle(true)}>
              Changer la clé
            </button>
          )}
          {messages.length > 0 && (
            <BoutonConfirme
              libelle="Effacer la conversation"
              question="Effacer toute la conversation de ce téléphone ?"
              oui="Oui, effacer"
              onConfirme={() => {
                garder([]);
                definirErreur(null);
                definirInfo('');
              }}
            />
          )}
          <BoutonConfirme
            libelle="Retirer la clé de ce téléphone"
            question="Retirer la clé ? Il faudra la coller de nouveau pour reposer une question."
            oui="Oui, retirer"
            onConfirme={() => {
              controle.current?.abort();
              retirerCleChat(memoire);
              definirCle('');
              definirErreur(null);
            }}
          />
        </Repli>

        <div class="chat-fil" role="log" aria-busy={enCours} aria-label="Conversation avec Claude">
          {messages.length === 0 && !enCours && (
            <div class="chat-accueil">
              <p>Pose ta question, par exemple :</p>
              <div class="chat-suggestions">
                {SUGGESTIONS_CHAT.map((s) => (
                  <button
                    key={s}
                    type="button"
                    class="puce"
                    onClick={() => {
                      definirSaisie(s);
                      zoneSaisie.current?.focus();
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p class="discret">Claude peut se tromper : vérifie les horaires, les prix et les règles qui comptent.</p>
            </div>
          )}
          {messages.map((m) => (
            <Bulle key={m.id} role={m.role} texte={m.texte} sources={m.sources} />
          ))}
          {enCours && texteEnCours !== '' && <Bulle role="assistant" texte={texteEnCours} enCours />}
          {enCours && texteEnCours === '' && (
            <div class="bulle claude attente" role="status">
              <span class="points" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>{LIBELLE_ETAT[etat]}</span>
            </div>
          )}
          {info !== '' && <p class="message info">{info}</p>}
          {erreur && (
            <div class="message erreur" role="alert">
              <p>{erreur.message}</p>
              {erreur.cle && (
                <button type="button" class="bouton secondaire petit" onClick={() => definirChangerCle(true)}>
                  Changer la clé
                </button>
              )}
              {erreur.reessayer && derniereEstQuestion && !enCours && (
                <button type="button" class="bouton secondaire petit" onClick={() => void demander(messages)}>
                  Réessayer
                </button>
              )}
            </div>
          )}
        </div>

        <form
          class="chat-saisie"
          onSubmit={(e) => {
            e.preventDefault();
            envoyer(saisie);
          }}
        >
          <textarea
            ref={zoneSaisie}
            rows={1}
            value={saisie}
            placeholder="Ta question…"
            aria-label="Ta question"
            maxLength={MAX_CARACTERES_QUESTION}
            enterkeyhint="send"
            disabled={enCours}
            onInput={(e) => definirSaisie(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                envoyer(saisie);
              }
            }}
          />
          {enCours ? (
            <button type="button" class="chat-bouton arret" aria-label="Arrêter la réponse" onClick={() => controle.current?.abort()}>
              <span aria-hidden="true" />
            </button>
          ) : (
            <button type="submit" class="chat-bouton" aria-label="Envoyer" disabled={saisie.trim() === ''}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 19V5M5.5 11.5L12 5l6.5 6.5" />
              </svg>
            </button>
          )}
        </form>
      </div>
    </Page>
  );
}
