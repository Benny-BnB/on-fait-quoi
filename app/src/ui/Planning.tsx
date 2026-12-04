import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { basculerCreneauFait, basculerJourChill, useStore } from '../data/store.ts';
import { tousLesLieux } from '../data/lieux-publics.ts';
import type { Donnees, Periode } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { HEURE_PERIODE } from '../lib/periodes.ts';
import { momentsVides, prochainMomentVide } from '../lib/suggestion.ts';
import { aPrendreLe } from '../lib/apprendre.ts';
import { planDuJourTexte } from '../lib/planTexte.ts';
import { detailDuJour, type LigneDetail } from '../lib/detail.ts';
import { historique, totauxSejour } from '../lib/creneaux.ts';
import type { ElementJour } from '../lib/creneaux.ts';
import { deviseDuJour, elementsDuJour, periodeEffective, zoneDuJour } from '../lib/creneaux.ts';
import { toutesLesAlertes } from '../lib/alertes.ts';
import { creneauxImposes, etapesDuJour, plageJours } from '../lib/planning.ts';
import { etapesTriees, jourSemaine } from '../lib/sejour.ts';
import { aujourdhuiIso, formatDateIso, fuseauTelephone, instantLocal } from '../lib/temps.ts';
import { AjoutRapide } from './AjoutRapide.tsx';
import { Page, Repli } from './commun.tsx';
import { Proposer } from './Proposer.tsx';
import { ResumeTotaux, montant } from './LignesPlanning.tsx';
import { lienCreneau, lienJour, lienNouveauCreneau, lienProgramme, lienSource } from './routeur.ts';
import { VILLE_PAR_DEFAUT, numeroDeJour, villeDeNom, villeDuJour } from '../lib/villes.ts';
import { useVille } from './ambiance.ts';

// Une couleur par étape du voyage : on voit d'un coup d'œil où l'on est
const COULEURS = ['#0e7c86', '#d9822b', '#7a5ac8', '#d6516b', '#3f8f4f', '#3b73c9'];
// La couleur de la ville quand on la reconnaît (Bangkok est toujours de la même couleur, même au retour) ; sinon la couleur du rang
const couleurEtape = (nom: string, rang: number): string => {
  const v = villeDeNom(nom);
  return v.cle !== 'voyage' ? v.couleur : (COULEURS[rang % COULEURS.length] ?? COULEURS[0] ?? '#0e7c86');
};
const LETTRES = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const lettreJour = (jour: string): string => LETTRES[new Date(`${jour}T12:00:00Z`).getUTCDay()] ?? '';
type Ligne = ElementJour | { cle: string; tri: number; vide: Periode };

// Un moment de la journée : une carte avec l'heure à gauche, qu'on touche pour l'ouvrir
function Moment(props: { e: ElementJour; donnees: Donnees }) {
  const e = props.e;
  if ('impose' in e) {
    const c = e.impose;
    const detail = c.details.find((d) => d !== 'À trouver' && d !== 'À vérifier');
    return (
      <a class={`moment moment-${c.genre}${c.secondaire ? ' estompee' : ''}`} href={lienSource(c.genre, c.id)}>
        <span class="moment-heure">{c.heure !== '' ? c.heure : '—'}</span>
        <span class="moment-corps">
          <strong>{c.titre}</strong>
          {detail && <span class="discret une-ligne">{detail}</span>}
        </span>
        {c.attention && <span class="etiquette attention">À vérifier</span>}
      </a>
    );
  }
  const c = e.libre;
  const periode = periodeEffective(c);
  const heure = c.debut !== '' ? c.debut : periode !== '' ? LIBELLES_PERIODE[periode] : '—';
  const fait = c.statut === 'fait';
  return (
    <div class={`moment moment-libre${fait ? ' moment-fait' : ''}${c.statut === 'annule' ? ' estompee' : ''}`}>
      <a class="moment-lien" href={lienCreneau(c.id)}>
        <span class="moment-heure">{heure}</span>
        <span class="moment-corps">
          <strong>{c.titre}</strong>
          {c.note !== '' && <span class="discret une-ligne">{c.note}</span>}
          {c.statut === 'idee' && <span class="etiquette attention">Idée</span>}
        </span>
      </a>
      <button type="button" class="case" role="checkbox" aria-checked={fait} aria-label={fait ? `Remettre à faire : ${c.titre}` : `Marquer comme fait : ${c.titre}`} onClick={() => void basculerCreneauFait(c.id)}>
        {fait ? '✓' : ''}
      </button>
    </div>
  );
}

const CLE_VUE = 'vue-programme';
function vueMemorisee(): 'lignes' | 'detail' {
  try {
    return window.localStorage.getItem(CLE_VUE) === 'detail' ? 'detail' : 'lignes';
  } catch {
    return 'lignes';
  }
}

// Une ligne de la vue Détail : l'heure, ce qu'il faut faire, et (en plus clair) ce qui est calculé plutôt que saisi
function LigneDuDetail(props: { l: LigneDetail; onProposer?: () => void }) {
  const { l } = props;
  const contenu = (
    <>
      <span class="detail-heure">
        {l.estime && l.type !== 'moment' && l.type !== 'repas' ? '≈ ' : ''}
        {l.heure}
      </span>
      <span class="detail-corps">
        <strong>{l.titre}</strong>
        {l.detail !== '' && <span class="discret">{l.detail}</span>}
      </span>
    </>
  );
  return (
    <div class={`detail-ligne detail-${l.type}${l.estime ? ' calcule' : ''}`}>
      {l.href !== '' ? (
        <a class="detail-lien" href={l.href}>
          {contenu}
        </a>
      ) : (
        <div class="detail-lien">{contenu}</div>
      )}
      {props.onProposer && (
        <button type="button" class="bouton petit" onClick={props.onProposer}>
          Proposer
        </button>
      )}
    </div>
  );
}

// Un moment de la journée sans rien de prévu : une idée en une touche, ou on écrit soi-même
function MomentVide(props: { periode: Periode; onProposer: () => void; onEcrire: () => void }) {
  return (
    <div class="moment moment-vide">
      <span class="moment-heure">{LIBELLES_PERIODE[props.periode]}</span>
      <span class="moment-corps">
        <span class="discret">Libre</span>
      </span>
      <button type="button" class="bouton petit" onClick={props.onProposer}>
        Proposer
      </button>
      <button type="button" class="bouton lien petit" onClick={props.onEcrire}>
        Écrire
      </button>
    </div>
  );
}

export function Planning(props: { jourInitial?: string }) {
  const { donnees } = useStore();
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const lieuxTous = useMemo(() => tousLesLieux(donnees), [donnees.lieuxPerso]);
  const alertes = useMemo(() => toutesLesAlertes(donnees, lieuxTous), [donnees]);
  const jours = plageJours(donnees, imposes);
  const aujourdhui = aujourdhuiIso();
  const etapes = etapesTriees(donnees.etapes);
  const totaux = totauxSejour(donnees, imposes);
  const faits = historique(donnees);

  // Jour affiché au départ : celui de l'adresse, sinon aujourd'hui, sinon le prochain jour du programme
  const [choisi, definirChoisi] = useState<string>(() => {
    if (props.jourInitial && jours.includes(props.jourInitial)) return props.jourInitial;
    if (jours.includes(aujourdhui)) return aujourdhui;
    return jours.find((j) => j > aujourdhui) ?? jours[0] ?? '';
  });
  const [sens, definirSens] = useState<'suivant' | 'precedent'>('suivant');
  const [ouvert, definirOuvert] = useState<{ periode: Periode; mode: 'proposer' | 'ecrire' } | null>(null);
  const [vue, definirVue] = useState<'lignes' | 'detail'>(vueMemorisee);
  const changerVue = (v: 'lignes' | 'detail') => {
    definirVue(v);
    try {
      window.localStorage.setItem(CLE_VUE, v);
    } catch {
      // sans importance : la vue n'est simplement pas retenue
    }
  };
  const bandeau = useRef<HTMLDivElement>(null);
  const bandeauEtapes = useRef<HTMLDivElement>(null);
  const toucher = useRef<{ x: number; y: number } | null>(null);
  const [messagePlan, definirMessagePlan] = useState('');

  const index = jours.indexOf(choisi);
  // L'étape d'un jour : celle où l'on dort ce soir-là ; le dernier jour du voyage, celle que l'on quitte
  const etapeDuJour = (jour: string) => etapes.find((e) => e.debut <= jour && jour < e.fin) ?? etapes.find((e) => e.debut <= jour && jour <= e.fin);
  const couleurDe = (jour: string): string | null => {
    const e = etapeDuJour(jour);
    const i = e ? etapes.findIndex((x) => x.id === e.id) : -1;
    return e && i >= 0 ? couleurEtape(e.nom, i) : null;
  };
  // Les couleurs de toute l'app suivent la ville du jour affiché
  const villeChoisie = villeDuJour(choisi, etapes);
  useVille(villeChoisie);

  function choisir(jour: string) {
    if (jour === choisi) return;
    definirSens(jour > choisi ? 'suivant' : 'precedent');
    definirOuvert(null);
    definirChoisi(jour);
    try {
      window.history.replaceState(null, '', lienProgramme(jour)); // le bouton « retour » ramène à ce jour
    } catch {
      // adresse non modifiable : sans importance
    }
  }
  // Envoyer le plan du jour : la feuille de partage de l'iPhone, ou à défaut une copie à coller dans un message
  async function envoyerPlan() {
    const texte = planDuJourTexte(donnees, choisi, imposes, lieuxTous, jours, fuseauTelephone());
    definirMessagePlan('');
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ text: texte });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // l'utilisateur a refermé la feuille
    }
    try {
      await navigator.clipboard.writeText(texte);
      definirMessagePlan('Plan copié : colle-le dans un message.');
    } catch {
      definirMessagePlan("Impossible de partager ou de copier le plan ici.");
    }
  }
  const aller = (decalage: number) => {
    const suivant = jours[index + decalage];
    if (suivant) choisir(suivant);
  };

  // Une nouvelle adresse (#/planning/AAAA-MM-JJ) pendant que l'écran est ouvert change le jour affiché
  useEffect(() => {
    if (props.jourInitial && jours.includes(props.jourInitial) && props.jourInitial !== choisi) choisir(props.jourInitial);
  }, [props.jourInitial]);

  // La bande des jours se recentre sur le jour choisi
  useEffect(() => {
    const zone = bandeau.current;
    const puce = zone?.querySelector<HTMLElement>(`[data-jour="${choisi}"]`);
    if (zone && puce) zone.scrollTo({ left: puce.offsetLeft - zone.clientWidth / 2 + puce.clientWidth / 2, behavior: 'smooth' });
    // la pastille de l'étape du jour reste visible elle aussi
    const etapes = bandeauEtapes.current;
    const pastille = etapes?.querySelector<HTMLElement>('.pastille-etape.actif');
    if (etapes && pastille) etapes.scrollTo({ left: pastille.offsetLeft - etapes.clientWidth / 2 + pastille.clientWidth / 2, behavior: 'smooth' });
  }, [choisi]);

  if (jours.length === 0) {
    return (
      <Page titre="Programme">
        <section class="carte">
          <p>Aucun jour pour l'instant. Importe ton fichier de voyage (Plus, puis « Sauvegarde et import »), ou ajoute des vols, des logements et des trajets.</p>
          <a class="bouton" href={lienNouveauCreneau(aujourdhui)}>
            Ajouter un créneau
          </a>
        </section>
      </Page>
    );
  }

  const elements = elementsDuJour(donnees, choisi, imposes);
  const etapesJour = etapesDuJour(choisi, donnees.etapes);
  const zone = zoneDuJour(choisi, donnees.etapes, fuseauTelephone());
  const devise = deviseDuJour(donnees, choisi);
  const alertesJour = alertes.filter((a) => a.jour === choisi);
  const chill = donnees.reglages.rythme.joursChill.includes(choisi);
  // Les moments libres se rangent avec le reste de la journée, dans l'ordre des heures
  const lignes: Ligne[] = [
    ...elements,
    ...momentsVides(donnees, choisi).map((p) => {
      const t = instantLocal(choisi, HEURE_PERIODE[p], zone);
      return { cle: `vide:${p}`, tri: Number.isNaN(t) ? Infinity : t, vide: p };
    }),
  ].sort((a, b) => (a.tri === b.tri ? a.cle.localeCompare(b.cle) : a.tri < b.tri ? -1 : 1));
  // Grandes lignes : sans les petits trajets (taxi, voiture, à pied…) ; Détail : toute la journée, heure par heure
  const grandesLignes = lignes.filter((l) => 'vide' in l || !('impose' in l) || l.impose.genre !== 'trajet' || /train|bateau/i.test(l.impose.details[0] ?? ''));
  const detail = vue === 'detail' ? detailDuJour(donnees, choisi, imposes, lieuxTous, jours, fuseauTelephone()) : [];
  const aPrendre = aPrendreLe(donnees, choisi, imposes, lieuxTous);
  // Un tampon sur le billet : le jour en cours, ou un jour déjà passé
  const tampon = choisi === aujourdhui ? "AUJOURD'HUI" : choisi < aujourdhui ? 'PASSÉ' : '';
  // « Proposer » en tête : le prochain moment libre (aujourd'hui, à partir de maintenant)
  const prochainVide = ouvert === null ? prochainMomentVide(donnees, Date.now(), [choisi]) : null;

  return (
    <Page titre="Programme">
      {etapes.length > 1 && (
        <div class="chips defilant" ref={bandeauEtapes} aria-label="Étapes du voyage">
          {etapes.map((e, i) => {
            const premier = jours.find((j) => j >= e.debut && j <= e.fin) ?? jours.find((j) => j >= e.debut);
            const actif = etapeDuJour(choisi)?.id === e.id;
            return (
              <button type="button" key={e.id} class={`pastille-etape${actif ? ' actif' : ''}`} style={{ '--etape': couleurEtape(e.nom, i) }} onClick={() => premier && choisir(premier)}>
                <i aria-hidden="true" />
                {e.nom}
              </button>
            );
          })}
        </div>
      )}

      <div class="jours-bandeau" ref={bandeau} role="tablist" aria-label="Jours du voyage">
        {jours.map((j) => {
          const c = couleurDe(j);
          const aDuContenu = donnees.creneaux.some((x) => x.jour === j) || imposes.some((x) => x.jour === j);
          return (
            <button
              type="button"
              role="tab"
              key={j}
              data-jour={j}
              aria-selected={j === choisi}
              aria-label={`${jourSemaine(j)} ${formatDateIso(j)}`}
              class={`jour-puce${j === choisi ? ' actif' : ''}${j === aujourdhui ? ' aujourdhui' : ''}`}
              style={c ? { '--etape': c } : undefined}
              onClick={() => choisir(j)}
            >
              <small>{lettreJour(j)}</small>
              <strong>{j.slice(8, 10)}</strong>
              <i class={aDuContenu ? 'point plein' : 'point'} aria-hidden="true" />
            </button>
          );
        })}
      </div>

      <section
        key={choisi}
        class={`panneau-jour sens-${sens}`}
        aria-live="polite"
        onTouchStart={(ev: TouchEvent) => {
          const t = ev.touches[0];
          // Un geste qui commence sur une bande à faire défiler (envies de « Proposer », puces…), sur la carte d'idée ou dans un champ
          // sert à cette bande, pas à changer de jour
          const cible = ev.target instanceof Element ? ev.target : null;
          const reserve = cible?.closest('.defilant, .proposer, input, textarea, select, [data-sans-glisse]') ?? null;
          toucher.current = t && !reserve ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchEnd={(ev: TouchEvent) => {
          const debut = toucher.current;
          const t = ev.changedTouches[0];
          toucher.current = null;
          if (!debut || !t) return;
          const dx = t.clientX - debut.x;
          const dy = t.clientY - debut.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) aller(dx < 0 ? 1 : -1); // glisser vers la gauche = jour suivant
        }}
      >
        <header class={`panneau-entete billet${tampon ? ' avec-tampon' : ''}`}>
          <div class="billet-souche">
            <strong>{(villeChoisie ?? VILLE_PAR_DEFAUT).code}</strong>
            {numeroDeJour(choisi, jours) > 0 && <small>JOUR {numeroDeJour(choisi, jours)}</small>}
          </div>
          <div class="billet-corps">
            <h2>
              {jourSemaine(choisi)} {formatDateIso(choisi)}
            </h2>
            <p class="discret">{etapesJour.length > 0 ? etapesJour.map((e) => e.nom).join(' → ') : 'Voyage'}</p>
            {choisi !== aujourdhui && jours.includes(aujourdhui) && (
              <button type="button" class="bouton secondaire petit" onClick={() => choisir(aujourdhui)}>
                Aujourd'hui
              </button>
            )}
            {tampon && <span class={`tampon${tampon === 'PASSÉ' ? ' passe' : ''}`}>{tampon}</span>}
          </div>
        </header>

        {prochainVide && (
          <button type="button" class="bouton proposer-rapide" onClick={() => definirOuvert({ periode: prochainVide.periode, mode: 'proposer' })}>
            Proposer une idée · {LIBELLES_PERIODE[prochainVide.periode].toLowerCase()}
          </button>
        )}
        <button type="button" class={`chip chip-chill${chill ? ' choisi' : ''}`} aria-pressed={chill} onClick={() => void basculerJourChill(choisi)}>
          Journée chill
        </button>
        <div class="segments segments-vue" role="tablist" aria-label="Affichage de la journée">
          <button type="button" role="tab" aria-selected={vue === 'lignes'} class={vue === 'lignes' ? 'actif' : ''} onClick={() => changerVue('lignes')}>
            Grandes lignes
          </button>
          <button type="button" role="tab" aria-selected={vue === 'detail'} class={vue === 'detail' ? 'actif' : ''} onClick={() => changerVue('detail')}>
            Détail
          </button>
        </div>

        {alertesJour.length > 0 && (
          <details class="message attention">
            <summary>
              <strong>À surveiller ({alertesJour.length})</strong>
            </summary>
            <ul>
              {alertesJour.map((a) => (
                <li key={a.cle}>{a.message}</li>
              ))}
            </ul>
          </details>
        )}

        {vue === 'lignes' ? (
          <div class="moments">
            {grandesLignes.map((l) => {
              if (!('vide' in l)) return <Moment key={l.cle} e={l} donnees={donnees} />;
              if (ouvert?.periode === l.vide) {
                return ouvert.mode === 'proposer' ? (
                  <Proposer key={l.cle} jour={choisi} periode={l.vide} onFini={() => definirOuvert(null)} onEcrire={() => definirOuvert({ periode: l.vide, mode: 'ecrire' })} />
                ) : (
                  <AjoutRapide key={l.cle} jour={choisi} periode={l.vide} zone={zone} devise={devise} onFini={() => definirOuvert(null)} />
                );
              }
              return <MomentVide key={l.cle} periode={l.vide} onProposer={() => definirOuvert({ periode: l.vide, mode: 'proposer' })} onEcrire={() => definirOuvert({ periode: l.vide, mode: 'ecrire' })} />;
            })}
          </div>
        ) : (
          <div class="detail-jour">
            {detail.map((l) => (
              <div key={l.cle}>
                <LigneDuDetail l={l} onProposer={l.vide && ouvert?.periode !== l.vide ? () => definirOuvert({ periode: l.vide as Periode, mode: 'proposer' }) : undefined} />
                {l.vide && ouvert?.periode === l.vide && (
                  <Proposer jour={choisi} periode={l.vide} onFini={() => definirOuvert(null)} />
                )}
              </div>
            ))}
            <p class="discret detail-note">
              Les heures marquées ≈ sont calculées : réveil, douche et petit-déjeuner d'après ton rythme, trajets estimés (jamais une certitude), soleil à quelques minutes près. <a href="#/rythme">Régler mon rythme</a>
            </p>
          </div>
        )}

        {aPrendre.length > 0 && (
          <details class="plus-detail">
            <summary>À prendre aujourd'hui ({aPrendre.length})</summary>
            <ul class="raisons">
              {aPrendre.map((x) => (
                <li key={x.cle}>{x.texte}</li>
              ))}
            </ul>
          </details>
        )}

        <a class="bouton lien" href={`#/tenue/${choisi}`}>
          Quelle tenue ce jour-là ? ›
        </a>
        <a class="bouton lien" href={`#/que-prendre/${choisi}`}>
          Que prendre dans le sac ? ›
        </a>
        <a class="bouton lien" href={lienNouveauCreneau(choisi)}>
          Ajouter avec une heure précise ›
        </a>
        <button type="button" class="bouton lien" onClick={() => void envoyerPlan()}>
          Envoyer le plan du jour ›
        </button>
        {messagePlan !== '' && <p class="discret">{messagePlan}</p>}

        <a class="bouton lien" href={lienJour(choisi)}>
          Détails de la journée (qui est là, budget…) ›
        </a>
      </section>

      {alertes.length > 0 && (
        <details class="message attention" aria-label="À surveiller sur tout le voyage">
          <summary>
            <strong>À surveiller sur le voyage ({alertes.length})</strong>
          </summary>
          <ul>
            {alertes.map((a) => (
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

      <Repli titre="Résumé du séjour">
        <ResumeTotaux totaux={totaux} />
      </Repli>

      {faits.length > 0 && (
        <details class="carte details-faites">
          <summary>Historique ({faits.length})</summary>
          {faits.map((c) => (
            <a class="sous-carte" key={c.id} href={lienCreneau(c.id)}>
              <strong>{c.titre}</strong>
              <span class="discret">
                {jourSemaine(c.jour)} {formatDateIso(c.jour)}
                {c.debut !== '' && ` à ${c.debut}`}
              </span>
              {c.budgetReel !== null && <span class="discret">Dépensé {montant(c.budgetReel, c.devise)}</span>}
            </a>
          ))}
        </details>
      )}
    </Page>
  );
}
