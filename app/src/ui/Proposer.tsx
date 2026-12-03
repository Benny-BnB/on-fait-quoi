import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { nouvelId } from '../data/defauts.ts';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { enregistrerCreneau, useStore } from '../data/store.ts';
import type { Periode, TauxChange } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { libelleEuro } from '../lib/budget.ts';
import { deviseDuJour } from '../lib/creneaux.ts';
import { dureeEstimee, libelleDureeEstimee } from '../lib/dureeEstimee.ts';
import { creneauDepuisLieu, pointDeDepart } from '../lib/lieux.ts';
import type { Proposition } from '../lib/lieux.ts';
import { aleatoireAvecGraine, classerSuggestions, correspondAuType, humeurDesTypes, melanger, raisonsDeLaProposition, TYPES_ENVIE } from '../lib/suggestion.ts';
import { libelleDuree, libellePrix } from './AffichageLieu.tsx';
import { lienLieu } from './routeur.ts';

const DISTANCE_PROCHE_KM = 3;
const LIBELLE_INTERIEUR = { interieur: 'Intérieur', exterieur: 'Extérieur', mixte: 'Intérieur et extérieur', '': '' } as const;

type Filtres = { types: string[]; interieur: '' | 'interieur' | 'exterieur'; gratuit: boolean; proche: boolean };
const AUCUN_FILTRE: Filtres = { types: [], interieur: '', gratuit: false, proche: false };

// Une idée = une fiche. Les idées se suivent comme des cartes : on fait glisser vers la droite pour la suivante, vers la gauche
// pour revenir à la précédente. Rien ne se perd : « Ajouter » garde la fiche affichée, le reste du paquet reste là.
export function Proposer(props: { jour: string; periode: Periode; onFini: () => void; onEcrire?: () => void }) {
  const { donnees } = useStore();
  const lieux = useMemo(() => tousLesLieux(donnees), [donnees.lieuxPerso]);
  const chill = donnees.reglages.rythme.joursChill.includes(props.jour);
  const depart = pointDeDepart(donnees, props.jour);
  const [filtres, definirFiltres] = useState<Filtres>(AUCUN_FILTRE);
  const [filtresOuverts, definirFiltresOuverts] = useState(false);
  const [graine, definirGraine] = useState(0); // 0 = l'ordre conseillé ; sinon un tirage « au hasard »
  const [index, definirIndex] = useState(0);
  const piste = useRef<HTMLDivElement>(null);

  const classees = useMemo(
    () =>
      classerSuggestions(donnees, lieux, props.jour, props.periode, {
        types: filtres.types,
        interieur: filtres.interieur,
        gratuit: filtres.gratuit,
        procheKm: filtres.proche && depart ? DISTANCE_PROCHE_KM : null,
        chill,
      }),
    [donnees.creneaux, donnees.suiviLieux, donnees.etapes, donnees.logements, donnees.personnes, donnees.reglages, lieux, props.jour, props.periode, filtres, chill, depart?.nom],
  );
  const paquet = useMemo(() => (graine === 0 ? classees : melanger(classees, aleatoireAvecGraine(graine))), [classees, graine]);
  const cle = paquet.map((x) => x.lieu.id).join('|');
  const total = paquet.length;

  // Un nouveau paquet (autre envie, autre filtre, au hasard) repart de la première carte
  useEffect(() => {
    piste.current?.scrollTo({ left: 0 });
    definirIndex(0);
  }, [cle]);

  // La distance entre deux cartes, mesurée sur les cartes elles-mêmes (leur largeur plus l'espace entre elles)
  const pas = (el: HTMLElement): number => {
    const premiere = el.children[0];
    const deuxieme = el.children[1];
    return premiere && deuxieme ? deuxieme.getBoundingClientRect().left - premiere.getBoundingClientRect().left : el.clientWidth;
  };
  const aller = (i: number) => {
    const el = piste.current;
    if (!el) return;
    const n = Math.max(0, Math.min(total, i));
    el.scrollTo({ left: n * pas(el), behavior: 'smooth' });
  };
  const auDefilement = () => {
    const el = piste.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / Math.max(1, pas(el)));
    if (i !== index) definirIndex(i);
  };
  const basculerType = (id: string) => definirFiltres((f) => ({ ...f, types: f.types.includes(id) ? f.types.filter((t) => t !== id) : [...f.types, id] }));
  const nbFiltres = filtres.types.length + (filtres.interieur !== '' ? 1 : 0) + (filtres.gratuit ? 1 : 0) + (filtres.proche ? 1 : 0);

  async function ajouter(x: Proposition) {
    const l = x.lieu;
    const c = creneauDepuisLieu(l, nouvelId('creneau'), props.jour, props.periode, '', l.prix?.devise ?? deviseDuJour(donnees, props.jour));
    await enregistrerCreneau({ ...c, statut: 'prevu', humeur: humeurDesTypes(filtres.types) });
    props.onFini();
  }
  return (
    <section class="proposer" aria-label={`Idées pour ${LIBELLES_PERIODE[props.periode].toLowerCase()}`}>
      <header class="proposer-entete">
        <span class="etiquette">
          {LIBELLES_PERIODE[props.periode]}
          {chill ? ' · journée chill' : ''}
        </span>
        <button type="button" class="bouton lien petit" onClick={props.onFini} aria-label="Fermer les suggestions">
          Fermer
        </button>
      </header>

      {total === 0 ? (
        <>
          <p>Aucune idée ne convient à ce moment{nbFiltres > 0 ? ' avec ces filtres' : ' (lieux fermés, déjà prévus ou hors de la zone)'}.</p>
          {nbFiltres > 0 && (
            <button type="button" class="bouton secondaire" onClick={() => definirFiltres(AUCUN_FILTRE)}>
              Retirer les filtres
            </button>
          )}
        </>
      ) : (
        <>
          <div class="deck" ref={piste} onScroll={auDefilement} role="region" aria-roledescription="carrousel" aria-label="Idées, une fiche à la fois">
            {paquet.map((x, i) => (
              <CarteIdee key={x.lieu.id} x={x} rang={i + 1} total={total} periode={props.periode} taux={donnees.reglages.tauxChange} onAjouter={() => void ajouter(x)} />
            ))}
            <article class="fiche-idee fiche-idee-fin" aria-label="Fin des idées">
              <h3 class="proposer-titre">Tu as vu toutes les idées</h3>
              <p class="discret">Elles restent toutes là : reviens au début, change d'envie, ou écris ton idée.</p>
              <button type="button" class="bouton" onClick={() => aller(0)}>
                Revenir à la première
              </button>
            </article>
          </div>

          <div class="deck-barre" aria-label="Navigation entre les idées">
            <button type="button" class="bouton secondaire petit" onClick={() => aller(index - 1)} disabled={index <= 0} aria-label="Idée précédente">
              ‹
            </button>
            <span class="discret" aria-live="polite">
              {index >= total ? 'Fin du paquet' : `Idée ${index + 1} sur ${total}`}
            </span>
            <button type="button" class="bouton secondaire petit" onClick={() => aller(index + 1)} disabled={index >= total} aria-label="Idée suivante">
              ›
            </button>
          </div>
          <button type="button" class="bouton secondaire" onClick={() => definirGraine((g) => (g === 0 ? 1 : g) + 1)}>
            Au hasard
          </button>
        </>
      )}

      <div class="envies">
        <button type="button" class="bouton lien petit" aria-expanded={filtresOuverts} onClick={() => definirFiltresOuverts((o) => !o)}>
          {filtresOuverts ? 'Masquer les envies' : nbFiltres > 0 ? `Envies et filtres (${nbFiltres}) ›` : 'Une autre envie ? ›'}
        </button>
        {filtresOuverts && (
          <>
            <div class="chips defilant" role="group" aria-label="Type de lieu">
              {TYPES_ENVIE.map((t) => (
                <button type="button" key={t.id} class={`chip${filtres.types.includes(t.id) ? ' choisi' : ''}`} aria-pressed={filtres.types.includes(t.id)} onClick={() => basculerType(t.id)}>
                  {t.libelle}
                </button>
              ))}
            </div>
            <div class="chips" role="group" aria-label="Filtres">
              <button type="button" class={`chip${filtres.interieur === 'interieur' ? ' choisi' : ''}`} aria-pressed={filtres.interieur === 'interieur'} onClick={() => definirFiltres((f) => ({ ...f, interieur: f.interieur === 'interieur' ? '' : 'interieur' }))}>
                Intérieur
              </button>
              <button type="button" class={`chip${filtres.interieur === 'exterieur' ? ' choisi' : ''}`} aria-pressed={filtres.interieur === 'exterieur'} onClick={() => definirFiltres((f) => ({ ...f, interieur: f.interieur === 'exterieur' ? '' : 'exterieur' }))}>
                Extérieur
              </button>
              <button type="button" class={`chip${filtres.gratuit ? ' choisi' : ''}`} aria-pressed={filtres.gratuit} onClick={() => definirFiltres((f) => ({ ...f, gratuit: !f.gratuit }))}>
                Gratuit
              </button>
              {depart && (
                <button type="button" class={`chip${filtres.proche ? ' choisi' : ''}`} aria-pressed={filtres.proche} onClick={() => definirFiltres((f) => ({ ...f, proche: !f.proche }))}>
                  À moins de {DISTANCE_PROCHE_KM} km
                </button>
              )}
              {nbFiltres > 0 && (
                <button type="button" class="chip" onClick={() => definirFiltres(AUCUN_FILTRE)}>
                  Tout retirer
                </button>
              )}
            </div>
          </>
        )}
      </div>

      {props.onEcrire && (
        <button type="button" class="bouton lien petit" onClick={props.onEcrire}>
          Écrire moi-même ›
        </button>
      )}
    </section>
  );
}

// La fiche d'une idée : de quoi décider sans ouvrir autre chose
function CarteIdee(props: { x: Proposition; rang: number; total: number; periode: Periode; taux: TauxChange[]; onAjouter: () => void }) {
  const { x } = props;
  const l = x.lieu;
  const types = TYPES_ENVIE.filter((t) => correspondAuType(l, t.id)).slice(0, 3);
  const euro = l.prix && l.prix.max > 0 ? libelleEuro(l.prix.min, l.prix.devise, props.taux) : null;
  const alertes = x.signalements.filter((s) => s.fort);
  const lieuInterieur = LIBELLE_INTERIEUR[l.interieur];
  return (
    <article class="fiche-idee" aria-label={`${l.nom}, idée ${props.rang} sur ${props.total}`}>
      <div class="fiche-idee-etiquettes">
        {types.map((t) => (
          <span class="etiquette" key={t.id}>
            {t.libelle}
          </span>
        ))}
        {lieuInterieur !== '' && <span class="etiquette neutre">{lieuInterieur}</span>}
      </div>
      <h3 class="proposer-titre">
        <a href={lienLieu(l.id)}>{l.nom}</a>
      </h3>
      {l.quartier !== '' && <p class="discret">{l.quartier}</p>}
      <p class={`fiche-idee-ouverture ${x.ouvert.etat}`}>{x.ouvert.etat === 'oui' ? x.ouvert.detail : 'Horaires à vérifier'}</p>
      <p class="proposer-chiffres">
        {l.duree ? `Durée ${libelleDuree(l.duree)}` : dureeEstimee(l) ? `Durée ${libelleDureeEstimee(dureeEstimee(l)!)} (estimée)` : 'Durée à vérifier'}
        {' · '}
        {l.prix ? `${libellePrix(l.prix)}${euro ? ` (${euro})` : ''}` : 'Prix à vérifier'}
      </p>
      {l.description !== '' && <p class="fiche-idee-texte">{l.description}</p>}
      <ul class="raisons">
        {raisonsDeLaProposition(x, props.periode)
          .filter((r) => !r.startsWith('Ouvert') && r !== 'Horaires à vérifier' && !r.startsWith('Durée'))
          .slice(0, 3)
          .map((r) => (
            <li key={r}>{r}</li>
          ))}
      </ul>
      {alertes.map((a) => (
        <p class="attention-texte" key={a.cle}>
          ⚠ {a.texte}
        </p>
      ))}
      <div class="rangee">
        <button type="button" class="bouton petit" onClick={props.onAjouter}>
          Ajouter
        </button>
        <a class="bouton lien petit" href={lienLieu(l.id)}>
          Voir la fiche ›
        </a>
      </div>
    </article>
  );
}
