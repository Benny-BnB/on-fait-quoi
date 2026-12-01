import { useMemo, useState } from 'preact/hooks';
import { nouvelId } from '../data/defauts.ts';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { enregistrerCreneau, useStore } from '../data/store.ts';
import type { Humeur, Periode } from '../data/types.ts';
import { LIBELLES_CATEGORIE, LIBELLES_HUMEUR, LIBELLES_PERIODE } from '../data/types.ts';
import { libelleEuro } from '../lib/budget.ts';
import { deviseDuJour } from '../lib/creneaux.ts';
import { creneauDepuisLieu } from '../lib/lieux.ts';
import { choisirProposition, classerSuggestions, raisonsDeLaProposition } from '../lib/suggestion.ts';
import { libelleDuree, libellePrix } from './AffichageLieu.tsx';
import { lienLieu } from './routeur.ts';

const ENVIES: Humeur[] = ['calme', 'actif', 'gourmand', 'festif'];

type Etat = { envie: Humeur | null; refuses: string[]; courantId: string | null; recommence: boolean; autres: number };

// Une idée toute prête pour un moment libre. Elle s'affiche tout de suite, sans question : « Ajouter » la garde,
// « Autre idée » passe à la suivante. L'envie du moment ne se demande qu'après un refus.
export function Proposer(props: { jour: string; periode: Periode; onFini: () => void; onEcrire?: () => void }) {
  const { donnees } = useStore();
  const lieux = useMemo(() => tousLesLieux(donnees), [donnees.lieuxPerso]);
  const chill = donnees.reglages.rythme.joursChill.includes(props.jour);
  const [etat, definirEtat] = useState<Etat>({ envie: null, refuses: [], courantId: null, recommence: false, autres: 0 });

  const classees = useMemo(
    () => classerSuggestions(donnees, lieux, props.jour, props.periode, { envie: etat.envie, chill }),
    [donnees.creneaux, donnees.suiviLieux, donnees.etapes, donnees.logements, donnees.personnes, donnees.reglages, lieux, props.jour, props.periode, etat.envie, chill],
  );
  const courant = (etat.courantId !== null ? classees.find((x) => x.lieu.id === etat.courantId) : undefined) ?? choisirProposition(classees, etat.refuses).proposition;

  function suivante(hasard: boolean, envie: Humeur | null = etat.envie) {
    const refuses = [...etat.refuses, ...(courant ? [courant.lieu.id] : [])];
    const tirage = choisirProposition(classees, refuses, hasard);
    definirEtat({ envie, refuses: tirage.recommence ? [] : refuses, courantId: tirage.proposition?.lieu.id ?? null, recommence: tirage.recommence, autres: etat.autres + 1 });
  }
  const choisirEnvie = (envie: Humeur) => definirEtat({ envie, refuses: [], courantId: null, recommence: false, autres: etat.autres });

  async function ajouter() {
    if (!courant) return;
    const l = courant.lieu;
    const c = creneauDepuisLieu(l, nouvelId('creneau'), props.jour, props.periode, '', l.prix?.devise ?? deviseDuJour(donnees, props.jour));
    await enregistrerCreneau({ ...c, statut: 'prevu', humeur: etat.envie ?? '' });
    props.onFini();
  }

  const l = courant?.lieu;
  const euro = l?.prix ? libelleEuro(l.prix.min, l.prix.devise, donnees.reglages.tauxChange) : null;
  const alertes = courant?.signalements.filter((s) => s.fort) ?? [];

  return (
    <section class="proposer" aria-label={`Idée pour ${LIBELLES_PERIODE[props.periode].toLowerCase()}`}>
      <header class="proposer-entete">
        <span class="etiquette">
          {LIBELLES_PERIODE[props.periode]}
          {chill ? ' · journée chill' : ''}
        </span>
        <button type="button" class="bouton lien petit" onClick={props.onFini} aria-label="Fermer la suggestion">
          Fermer
        </button>
      </header>

      {!courant || !l ? (
        <>
          <p>Aucune idée ne convient à ce moment (lieux fermés, déjà prévus ou hors de la zone).</p>
          {props.onEcrire && (
            <button type="button" class="bouton secondaire" onClick={props.onEcrire}>
              Écrire moi-même
            </button>
          )}
        </>
      ) : (
        <>
          <h3 class="proposer-titre">
            <a href={lienLieu(l.id)}>{l.nom}</a>
          </h3>
          <p class="discret">{[...l.categories.slice(0, 2).map((c) => LIBELLES_CATEGORIE[c]), l.quartier].filter((x) => x !== '').join(' · ')}</p>
          <p class="proposer-chiffres">
            {l.duree ? `Durée ${libelleDuree(l.duree)}` : 'Durée à vérifier'}
            {' · '}
            {l.prix ? `${libellePrix(l.prix)}${euro ? ` (${euro})` : ''}` : 'Prix à vérifier'}
          </p>
          <ul class="raisons">
            {raisonsDeLaProposition(courant, props.periode).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          {alertes.map((a) => (
            <p class="attention-texte" key={a.cle}>
              ⚠ {a.texte}
            </p>
          ))}
          {etat.recommence && <p class="discret">Tu as fait le tour des idées : je repars du début (les lieux écartés reviennent).</p>}
          <div class="rangee">
            <button type="button" class="bouton" onClick={() => void ajouter()}>
              Ajouter
            </button>
            <button type="button" class="bouton secondaire" onClick={() => suivante(false)}>
              Autre idée
            </button>
          </div>
          {etat.autres > 0 && (
            <div class="envies">
              <span class="discret">Plutôt…</span>
              <div class="chips defilant">
                {ENVIES.map((e) => (
                  <button type="button" key={e} class={`chip${etat.envie === e ? ' choisi' : ''}`} onClick={() => choisirEnvie(e)}>
                    {LIBELLES_HUMEUR[e]}
                  </button>
                ))}
                <button type="button" class="chip" onClick={() => suivante(true, null)}>
                  Surprends-moi
                </button>
              </div>
            </div>
          )}
          {props.onEcrire && (
            <button type="button" class="bouton lien petit" onClick={props.onEcrire}>
              Écrire moi-même ›
            </button>
          )}
        </>
      )}
    </section>
  );
}
