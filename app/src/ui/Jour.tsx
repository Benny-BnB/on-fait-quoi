import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { nouvelId } from '../data/defauts.ts';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { basculerCreneauFait, definirParticipantsJour, enregistrerCreneau, useStore } from '../data/store.ts';
import type { Creneau, Periode } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import type { ElementJour } from '../lib/creneaux.ts';
import { deviseDuJour, elementsDuJour, estPrincipal, HEURE_PERIODE, idsParticipantsJour, periodeEffective, totauxJour, zoneDuJour } from '../lib/creneaux.ts';
import type { Alerte } from '../lib/planning.ts';
import { creneauxImposes, etapesDuJour } from '../lib/planning.ts';
import { toutesLesAlertes } from '../lib/alertes.ts';
import { ajouterJours, jourSemaine } from '../lib/sejour.ts';
import { dateValide, formatDateIso, fuseauTelephone, instantLocal } from '../lib/temps.ts';
import { ChoixParticipants } from './ChoixParticipants.tsx';
import { Page, Repli } from './commun.tsx';
import { LigneImpose, LigneLibre, ResumeTotaux } from './LignesPlanning.tsx';
import { lienJour, lienNouveauCreneau, lienQuoiFaire, lienSource } from './routeur.ts';

const PERIODES_RAPIDES: Periode[] = ['matin', 'midi', 'apres-midi', 'soir'];
const IDEES = ['Petit-déjeuner', 'Déjeuner', 'Dîner', 'Plage', 'Piscine', 'Marché', 'Visite', 'Balade', 'Shopping', 'Spa', 'Repos', 'Soirée'];

// Ajout en quelques secondes : on tape (ou on touche une idée), on valide
function AjoutRapide(props: { jour: string; periode: Periode; zone: string; devise: string; onFini: () => void }) {
  const [titre, definirTitre] = useState('');
  const champ = useRef<HTMLInputElement>(null);
  useEffect(() => champ.current?.focus(), []);

  async function ajouter(ev: Event) {
    ev.preventDefault();
    const t = titre.trim();
    if (t === '') return;
    const creneau: Creneau = {
      id: nouvelId('creneau'),
      jour: props.jour,
      periode: props.periode,
      debut: '',
      fin: '',
      fuseau: props.zone,
      titre: t,
      note: '',
      statut: 'prevu',
      humeur: '',
      participants: [],
      budgetEstime: null,
      budgetReel: null,
      devise: props.devise,
      dureeMin: null,
      planBDe: '',
      fixe: false,
      typeEvenement: '',
      lieuId: '',
    };
    await enregistrerCreneau(creneau);
    props.onFini();
  }

  return (
    <form class="ajout-rapide" onSubmit={ajouter}>
      <input ref={champ} type="text" value={titre} placeholder={`${LIBELLES_PERIODE[props.periode]} : quoi ?`} autocomplete="off" onInput={(e) => definirTitre(e.currentTarget.value)} />
      <div class="rangee-boutons">
        {IDEES.map((i) => (
          <button type="button" class="bouton secondaire petit" key={i} onClick={() => definirTitre(i)}>
            {i}
          </button>
        ))}
      </div>
      <div class="rangee">
        <button type="submit" class="bouton" disabled={titre.trim() === ''}>
          Ajouter
        </button>
        <button type="button" class="bouton secondaire" onClick={props.onFini}>
          Annuler
        </button>
      </div>
      <a class="bouton secondaire petit" href={lienQuoiFaire(props.jour, props.periode)}>
        Que faire ? Des idées de lieux ›
      </a>
      <a class="discret" href={lienNouveauCreneau(props.jour, props.periode)}>
        Plus de détails (heure, participants, budget…) ›
      </a>
    </form>
  );
}

type Ligne = ElementJour | { cle: string; tri: number; vide: Periode };

export function Jour(props: { jour: string }) {
  const { donnees } = useStore();
  const [ouvert, definirOuvert] = useState<Periode | null>(null);
  const jour = props.jour;
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const alertes = useMemo<Alerte[]>(() => toutesLesAlertes(donnees, tousLesLieux(donnees)), [donnees]);

  if (!dateValide(jour)) {
    return (
      <Page titre="Jour introuvable" retour={{ href: '#/planning', libelle: 'Programme' }}>
        <section class="carte">
          <p>Ce jour n'existe pas.</p>
        </section>
      </Page>
    );
  }

  const zone = zoneDuJour(jour, donnees.etapes, fuseauTelephone());
  const devise = deviseDuJour(donnees, jour);
  const etapes = etapesDuJour(jour, donnees.etapes);

  const elements = elementsDuJour(donnees, jour, imposes);
  const actifs = elements.filter((e) => !('libre' in e) || e.libre.statut !== 'fait');
  const faits = donnees.creneaux.filter((c) => c.jour === jour && estPrincipal(c) && c.statut === 'fait');

  // Les moments de la journée encore vides, proposés à l'ajout rapide
  const couvertes = new Set(donnees.creneaux.filter((c) => c.jour === jour && estPrincipal(c) && c.statut !== 'annule').map(periodeEffective));
  const vides: Ligne[] = PERIODES_RAPIDES.filter((p) => !couvertes.has(p)).map((p) => {
    const t = instantLocal(jour, HEURE_PERIODE[p], zone);
    return { cle: `vide:${p}`, tri: Number.isNaN(t) ? Infinity : t, vide: p };
  });
  const lignes: Ligne[] = [...actifs, ...vides].sort((a, b) => (a.tri === b.tri ? a.cle.localeCompare(b.cle) : a.tri < b.tri ? -1 : 1));

  const clesImposesDuJour = new Set(imposes.filter((s) => s.jour === jour).map((s) => `${s.genre}:${s.id}`));
  const alertesJour = alertes.filter((a) => a.jour === jour || (a.genre !== undefined && a.id !== undefined && clesImposesDuJour.has(`${a.genre}:${a.id}`)));

  const totaux = totauxJour(donnees, jour, imposes);
  const idsJour = idsParticipantsJour(donnees, jour);
  const nomsJour = donnees.personnes.filter((p) => idsJour.includes(p.id)).map((p) => p.prenom);

  return (
    <Page titre={`${jourSemaine(jour)} ${formatDateIso(jour)}`} retour={{ href: '#/planning', libelle: 'Programme' }}>
      {etapes.length > 0 && <p class="discret">{etapes.map((e) => e.nom).join(' → ')}</p>}

      {alertesJour.length > 0 && (
        <details class="message attention" aria-label="À surveiller ce jour">
          <summary>
            <strong>À surveiller ({alertesJour.length})</strong>
          </summary>
          <ul>
            {alertesJour.map((a) => (
              <li key={a.cle}>
                {a.message}
                {a.genre && a.id && (
                  <>
                    {' '}
                    <a href={lienSource(a.genre, a.id)}>Ouvrir</a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      <section class="carte jour">
        {lignes.filter((l) => !('vide' in l)).length === 0 && <p class="discret">Rien de prévu ce jour.</p>}
        {lignes.map((l) => {
          if ('vide' in l) return null;
          if ('impose' in l) return <LigneImpose key={l.cle} c={l.impose} />;
          return <LigneLibre key={l.cle} c={l.libre} alternatif={l.alternatif} donnees={donnees} onFait={() => void basculerCreneauFait(l.libre.id)} />;
        })}
        {ouvert !== null ? (
          <AjoutRapide jour={jour} periode={ouvert} zone={zone} devise={devise} onFini={() => definirOuvert(null)} />
        ) : (
          <div class="ajout-moments">
            <span class="discret">Ajouter :</span>
            {lignes.map((l) =>
              'vide' in l ? (
                <button type="button" class="chip" key={l.cle} onClick={() => definirOuvert(l.vide)}>
                  {LIBELLES_PERIODE[l.vide]}
                </button>
              ) : null,
            )}
          </div>
        )}
      </section>

      <a class="lien-discret" href={lienNouveauCreneau(jour)}>
        Ajouter avec une heure précise ›
      </a>

      <div class="rangee">
        <a class="bouton secondaire petit" href={lienJour(ajouterJours(jour, -1))}>
          ‹ Veille
        </a>
        <a class="bouton secondaire petit" href={lienJour(ajouterJours(jour, 1))}>
          Lendemain ›
        </a>
      </div>

      {donnees.personnes.length > 0 && (
        <Repli titre="Qui est là ?" detail={nomsJour.length > 3 ? `${nomsJour.length} personnes` : nomsJour.join(', ')}>
          <ChoixParticipants
            personnes={donnees.personnes}
            valeur={idsJour}
            onChange={(ids) => void definirParticipantsJour(jour, ids.length === donnees.personnes.length ? null : ids)}
          />
          {donnees.joursPlan.some((j) => j.jour === jour) && (
            <button type="button" class="bouton secondaire petit" onClick={() => void definirParticipantsJour(jour, null)}>
              Tout le monde
            </button>
          )}
        </Repli>
      )}

      <Repli titre="Résumé de la journée">
        <ResumeTotaux totaux={totaux} />
      </Repli>

      {faits.length > 0 && (
        <details class="carte details-faites">
          <summary>Fait ({faits.length})</summary>
          {faits.map((c) => (
            <LigneLibre key={c.id} c={c} donnees={donnees} onFait={() => void basculerCreneauFait(c.id)} />
          ))}
        </details>
      )}
    </Page>
  );
}
