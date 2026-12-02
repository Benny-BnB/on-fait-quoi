import { useEffect, useRef, useState } from 'preact/hooks';
import { lancerConfettis } from '../lib/confettis.ts';
import { basculerTache, enregistrerTache, useStore } from '../data/store.ts';
import type { ListeTache, Tache } from '../data/types.ts';
import { aDesRubriques, descriptionDates, debutVoyage, grouperParRubrique, grouperTaches, LIBELLES_GROUPE, progression, proposerEcheances, tachesFaites } from '../lib/taches.ts';
import type { PropositionEcheance } from '../lib/taches.ts';
import { aujourdhuiIso, formatDateIso } from '../lib/temps.ts';
import { Page } from './commun.tsx';
import { lienNouvelleTache, lienTache } from './routeur.ts';

// Bascule entre les deux listes
function SegmentsListes(props: { actif: ListeTache }) {
  return (
    <div class="segments" role="group" aria-label="Listes">
      <a href="#/taches" class={props.actif === 'reste-a-faire' ? 'actif' : ''} aria-current={props.actif === 'reste-a-faire' ? 'page' : undefined}>
        Reste à faire
      </a>
      <a href="#/taches/emporter" class={props.actif === 'a-emporter' ? 'actif' : ''} aria-current={props.actif === 'a-emporter' ? 'page' : undefined}>
        À emporter
      </a>
    </div>
  );
}

function LigneTache(props: { tache: Tache; aujourdhui: string; sansDates?: boolean }) {
  const t = props.tache;
  const d = props.sansDates ? { lignes: [], retard: null } : descriptionDates(t, props.aujourdhui);
  return (
    <div class={`tache${t.fait ? ' faite' : ''}`}>
      <button
        type="button"
        class="case"
        role="checkbox"
        aria-checked={t.fait}
        aria-label={t.fait ? `Remettre à faire : ${t.titre}` : `Marquer comme fait : ${t.titre}`}
        onClick={() => void basculerTache(t.id)}
      >
        {t.fait ? '✓' : ''}
      </button>
      <a class="tache-corps" href={lienTache(t.id)}>
        <strong>{t.titre}</strong>
        {d.retard && <span class="etiquette alerte">{d.retard}</span>}
        {!props.sansDates && !t.fait && t.echeance !== '' && !d.retard && <span class="discret">Avant le {formatDateIso(t.echeance)}</span>}
      </a>
    </div>
  );
}

// « Proposer des échéances » : les tâches en retard ou sans date reçoivent une date entre aujourd'hui et la veille du départ ; on accepte tout ou on corrige une par une
function EcheancesProposees(props: { propositions: PropositionEcheance[] }) {
  const [ouvert, definirOuvert] = useState(false);
  const [message, definirMessage] = useState('');
  const n = props.propositions.length;
  async function accepter(liste: PropositionEcheance[]) {
    for (const p of liste) await enregistrerTache({ ...p.tache, dateSouhaitee: p.dateSouhaitee, echeance: p.echeance });
    definirMessage(liste.length === 1 ? 'Échéance enregistrée.' : `${liste.length} échéances enregistrées.`);
  }
  if (n === 0 && message === '') return null;
  return (
    <section class="carte">
      <div class="carte-entete">
        <h2>Échéances</h2>
        {n > 0 && <span class="discret">{n} à dater</span>}
      </div>
      {message !== '' && <p class="message ok">{message}</p>}
      {n > 0 && !ouvert && (
        <button type="button" class="bouton secondaire" onClick={() => definirOuvert(true)}>
          Proposer des échéances
        </button>
      )}
      {n > 0 && ouvert && (
        <>
          <p class="discret">Entre aujourd'hui et la veille du départ : les démarches qui prennent du temps (santé, papiers) d'abord.</p>
          {props.propositions.map((p) => (
            <div class="tache" key={p.tache.id}>
              <div class="tache-corps">
                <strong>{p.tache.titre}</strong>
                <span class="discret">
                  Avant le {formatDateIso(p.echeance)} · {p.raison}
                </span>
              </div>
              <button type="button" class="bouton secondaire petit" onClick={() => void accepter([p])}>
                OK
              </button>
            </div>
          ))}
          <div class="rangee">
            <button type="button" class="bouton" onClick={() => void accepter(props.propositions)}>
              Tout accepter
            </button>
            <button type="button" class="bouton secondaire" onClick={() => definirOuvert(false)}>
              Plus tard
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export function Taches(props: { liste: ListeTache }) {
  const { donnees } = useStore();
  const aujourdhui = aujourdhuiIso();
  const debut = debutVoyage(donnees);
  const toutes = donnees.taches.filter((t) => t.liste === props.liste);
  const p = progression(toutes, aujourdhui, debut);
  const groupes = grouperTaches(toutes, aujourdhui, debut);
  const faites = tachesFaites(toutes);
  const pourcentage = p.total === 0 ? 0 : Math.round((p.faites / p.total) * 100);
  const aEmporter = props.liste === 'a-emporter';
  const propositions = aEmporter ? [] : proposerEcheances(toutes, aujourdhui, debut);
  // La valise est rangée par rubrique quand les affaires en ont (sinon, par urgence comme les autres tâches)
  const parRubriques = aEmporter && aDesRubriques(toutes);
  const rubriques = parRubriques ? grouperParRubrique(toutes) : [];

  // La dernière case d'une liste cochée : une pluie de confettis (pas à l'ouverture d'une liste déjà finie, pas en changeant de liste)
  const dernier = useRef({ liste: props.liste, faites: p.faites });
  useEffect(() => {
    const d = dernier.current;
    if (d.liste === props.liste && p.total > 0 && p.faites === p.total && d.faites < p.total) lancerConfettis();
    dernier.current = { liste: props.liste, faites: p.faites };
  }, [props.liste, p.faites, p.total]);

  return (
    <Page titre="Check-lists" retour={{ href: '#/reglages', libelle: 'Plus' }}>
      <SegmentsListes actif={props.liste} />

      <section class="carte">
        <div class="carte-entete">
          <h2>{aEmporter ? 'Valise' : 'Progression'}</h2>
          <span class="discret">
            {p.faites}/{p.total}
          </span>
        </div>
        <div class="barre" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.faites} aria-label="Progression">
          <span style={{ width: `${pourcentage}%` }} />
        </div>
        {p.enRetard > 0 && <p class="alerte-texte">{p.enRetard} en retard</p>}
      </section>

      <EcheancesProposees propositions={propositions} />

      <a class={parRubriques ? 'bouton secondaire' : 'bouton'} href={lienNouvelleTache(props.liste)}>
        {aEmporter ? 'Ajouter une affaire' : 'Ajouter une tâche'}
      </a>

      {p.total === 0 && (
        <section class="carte">
          <p>Aucune tâche dans cette liste. Ajoute-en une, ou importe ton fichier de voyage (Plus, puis « Sauvegarde et import »).</p>
        </section>
      )}
      {p.total > 0 && p.restantes === 0 && (
        <section class="carte">
          <p>
            <strong>Tout est fait ✓</strong>
          </p>
        </section>
      )}

      {parRubriques &&
        rubriques.map((r) => (
          <details class="carte rubrique" key={r.nom}>
            <summary>
              <span class="rubrique-nom">{r.nom}</span>
              <span class={`rubrique-compte${r.faites === r.taches.length ? ' complete' : ''}`}>
                {r.faites}/{r.taches.length}
              </span>
            </summary>
            {r.taches.map((t) => (
              <LigneTache key={t.id} tache={t} aujourdhui={aujourdhui} sansDates />
            ))}
          </details>
        ))}

      {!parRubriques && groupes.map((g) => (
        <section class="carte" key={g.groupe}>
          <h2 class={g.groupe === 'en-retard' ? 'titre-retard' : ''}>
            {LIBELLES_GROUPE[g.groupe]} ({g.taches.length})
          </h2>
          {g.groupe === 'semaine' && <p class="discret">Les 7 prochains jours</p>}
          {g.taches.map((t) => (
            <LigneTache key={t.id} tache={t} aujourdhui={aujourdhui} />
          ))}
        </section>
      ))}

      {!parRubriques && faites.length > 0 && (
        <details class="carte details-faites">
          <summary>Fait ({faites.length})</summary>
          {faites.map((t) => (
            <LigneTache key={t.id} tache={t} aujourdhui={aujourdhui} />
          ))}
        </details>
      )}
    </Page>
  );
}
