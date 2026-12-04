import { useMemo, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { useStore } from '../data/store.ts';
import type { Lieu } from '../data/types.ts';
import { CHALEURS, LIBELLES_CHALEUR, conditionsDepuisMeteo, conditionsManuelles } from '../lib/conditions.ts';
import type { Chaleur, Conditions, RisquePluie } from '../lib/conditions.ts';
import { pointMeteoDeLEtape } from '../lib/meteo.ts';
import { creneauxImposes, plageJours } from '../lib/planning.ts';
import { ajouterJours, jourSemaine } from '../lib/sejour.ts';
import { contexteDuJour } from '../lib/tenue.ts';
import type { ContexteJour } from '../lib/tenue.ts';
import { aujourdhuiIso, dateValide, formatDateIso } from '../lib/temps.ts';
import { affairesDeLaValise } from '../lib/valise.ts';
import type { Affaire } from '../lib/valise.ts';
import { etapeDuJour } from '../lib/villes.ts';
import { Page } from './commun.tsx';
import { useMeteo } from './meteo.ts';
import { lienJour } from './routeur.ts';

export type ContexteOutil = {
  jour: string;
  conditions: Conditions | null; // null : pas de prévision et rien choisi à la main
  contexte: ContexteJour;
  affaires: Affaire[];
  lieux: Lieu[];
  imposes: ReturnType<typeof creneauxImposes>;
};

const LIBELLES_PLUIE: Record<RisquePluie, string> = { non: 'Pas de pluie', possible: 'Pluie possible', probable: 'Pluie probable' };

// Le jour à montrer quand l'adresse n'en donne pas : aujourd'hui s'il est dans le voyage, sinon le premier jour du voyage (s'il est à venir)
function jourDeDepart(jours: string[], aujourdhui: string): string {
  if (jours.length === 0 || (aujourdhui >= (jours[0] ?? '') && aujourdhui <= (jours[jours.length - 1] ?? ''))) return aujourdhui;
  return aujourdhui < (jours[0] ?? '') ? (jours[0] ?? aujourdhui) : (jours[jours.length - 1] ?? aujourdhui);
}

function Contenu(props: { jour: string; racine: string; jours: string[]; children: (c: ContexteOutil) => ComponentChildren }) {
  const { donnees } = useStore();
  const cacheMeteo = useMeteo();
  const [chaleur, definirChaleur] = useState<Chaleur | null>(null);
  const [pluie, definirPluie] = useState<RisquePluie>('non');
  const [aLaMain, definirALaMain] = useState(false);
  const { jour } = props;
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const lieux = useMemo(() => tousLesLieux(donnees), [donnees]);
  const affaires = useMemo(() => affairesDeLaValise(donnees), [donnees]);
  const contexte = useMemo(() => contexteDuJour(donnees, jour, imposes, lieux), [donnees, jour, imposes, lieux]);

  const nomEtape = etapeDuJour(jour, donnees.etapes)?.nom;
  const point = nomEtape ? pointMeteoDeLEtape(nomEtape) : null;
  const prevue = conditionsDepuisMeteo(point ? cacheMeteo[point.cle] : undefined, jour);
  const manuel = chaleur !== null ? conditionsManuelles(jour, chaleur, pluie) : null;
  const conditions = aLaMain || !prevue ? manuel : prevue;

  const precedent = props.jours.includes(ajouterJours(jour, -1)) ? ajouterJours(jour, -1) : null;
  const suivant = props.jours.includes(ajouterJours(jour, 1)) ? ajouterJours(jour, 1) : null;

  return (
    <>
      <nav class="jour-choix" aria-label="Jour">
        {precedent ? (
          <a class="bouton secondaire petit" href={`#/${props.racine}/${precedent}`} aria-label="Jour précédent">
            ‹
          </a>
        ) : (
          <span />
        )}
        <a class="jour-choix-date" href={lienJour(jour)}>
          {jourSemaine(jour)} {formatDateIso(jour)}
          {nomEtape ? ` · ${nomEtape}` : ''}
        </a>
        {suivant ? (
          <a class="bouton secondaire petit" href={`#/${props.racine}/${suivant}`} aria-label="Jour suivant">
            ›
          </a>
        ) : (
          <span />
        )}
      </nav>

      <section class="carte" aria-label="Météo du jour">
        <h2>Le temps</h2>
        {conditions && !aLaMain && prevue ? (
          <p>
            {prevue.source === 'horaire' ? 'Prévision heure par heure' : 'Prévision du jour'} : {prevue.resume}.
          </p>
        ) : conditions ? (
          <p>{conditions.resume}.</p>
        ) : (
          <p class="discret">
            {point ? "Pas de prévision pour ce jour : elle couvre 16 jours à l'avance, et l'app doit avoir été ouverte avec du réseau." : "Je ne connais pas la ville de ce jour pour la météo (étape inconnue)."} Choisis le temps attendu :
          </p>
        )}
        {(aLaMain || !prevue) && (
          <>
            <div class="chips" role="group" aria-label="Chaleur">
              {CHALEURS.map((c) => (
                <button type="button" key={c} class={`chip${c === chaleur ? ' choisi' : ''}`} aria-pressed={c === chaleur} onClick={() => definirChaleur(c)}>
                  {LIBELLES_CHALEUR[c]}
                </button>
              ))}
            </div>
            <div class="chips" role="group" aria-label="Pluie">
              {(['non', 'possible', 'probable'] as const).map((r) => (
                <button type="button" key={r} class={`chip${r === pluie ? ' choisi' : ''}`} aria-pressed={r === pluie} onClick={() => definirPluie(r)}>
                  {LIBELLES_PLUIE[r]}
                </button>
              ))}
            </div>
          </>
        )}
        {prevue && (
          <button
            type="button"
            class="bouton secondaire petit"
            onClick={() => {
              if (!aLaMain && chaleur === null) definirChaleur('chaud');
              definirALaMain(!aLaMain);
            }}
          >
            {aLaMain ? 'Revenir à la prévision' : 'Régler le temps à la main'}
          </button>
        )}
      </section>

      {props.children({ jour, conditions, contexte, affaires, lieux, imposes })}
    </>
  );
}

// Le cadre commun de « Tenue » et de « Que prendre ? » : le jour (avec ‹ ›), le temps, puis le contenu de l'outil
export function OutilDuJour(props: { titre: string; racine: 'tenue' | 'que-prendre'; jour?: string; children: (c: ContexteOutil) => ComponentChildren }) {
  const { donnees } = useStore();
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const jours = useMemo(() => plageJours(donnees, imposes), [donnees, imposes]);
  const aujourdhui = aujourdhuiIso();
  const jour = props.jour && dateValide(props.jour) ? props.jour : jourDeDepart(jours, aujourdhui);
  return (
    <Page titre={props.titre} retour={{ href: '#/outils', libelle: 'Outils' }}>
      <Contenu key={jour} jour={jour} racine={props.racine} jours={jours}>
        {props.children}
      </Contenu>
    </Page>
  );
}
