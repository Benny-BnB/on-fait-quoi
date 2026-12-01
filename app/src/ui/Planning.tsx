import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { basculerCreneauFait, useStore } from '../data/store.ts';
import { tousLesLieux } from '../data/lieux-publics.ts';
import type { Donnees, Periode } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { historique, totauxSejour } from '../lib/creneaux.ts';
import type { ElementJour } from '../lib/creneaux.ts';
import { deviseDuJour, elementsDuJour, periodeEffective, zoneDuJour } from '../lib/creneaux.ts';
import { toutesLesAlertes } from '../lib/alertes.ts';
import { creneauxImposes, etapesDuJour, plageJours } from '../lib/planning.ts';
import { etapesTriees, jourSemaine } from '../lib/sejour.ts';
import { aujourdhuiIso, formatDateIso, fuseauTelephone } from '../lib/temps.ts';
import { AjoutRapide } from './AjoutRapide.tsx';
import { Page, Repli } from './commun.tsx';
import { ResumeTotaux, montant } from './LignesPlanning.tsx';
import { lienCreneau, lienJour, lienNouveauCreneau, lienProgramme, lienSource } from './routeur.ts';

// Une couleur par étape du voyage : on voit d'un coup d'œil où l'on est
const COULEURS = ['#0e7c86', '#d9822b', '#7a5ac8', '#d6516b', '#3f8f4f', '#3b73c9'];
const LETTRES = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const lettreJour = (jour: string): string => LETTRES[new Date(`${jour}T12:00:00Z`).getUTCDay()] ?? '';
const PERIODES_AJOUT: Periode[] = ['matin', 'midi', 'apres-midi', 'soir'];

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

export function Planning(props: { jourInitial?: string }) {
  const { donnees } = useStore();
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const alertes = useMemo(() => toutesLesAlertes(donnees, tousLesLieux(donnees)), [donnees]);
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
  const [ajout, definirAjout] = useState<Periode | null>(null);
  const bandeau = useRef<HTMLDivElement>(null);
  const bandeauEtapes = useRef<HTMLDivElement>(null);
  const toucher = useRef<{ x: number; y: number } | null>(null);

  const index = jours.indexOf(choisi);
  // L'étape d'un jour : celle où l'on dort ce soir-là ; le dernier jour du voyage, celle que l'on quitte
  const etapeDuJour = (jour: string) => etapes.find((e) => e.debut <= jour && jour < e.fin) ?? etapes.find((e) => e.debut <= jour && jour <= e.fin);
  const couleurDe = (jour: string): string | null => {
    const e = etapeDuJour(jour);
    const i = e ? etapes.findIndex((x) => x.id === e.id) : -1;
    return i < 0 ? null : (COULEURS[i % COULEURS.length] ?? null);
  };

  function choisir(jour: string) {
    if (jour === choisi) return;
    definirSens(jour > choisi ? 'suivant' : 'precedent');
    definirAjout(null);
    definirChoisi(jour);
    try {
      window.history.replaceState(null, '', lienProgramme(jour)); // le bouton « retour » ramène à ce jour
    } catch {
      // adresse non modifiable : sans importance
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

  return (
    <Page titre="Programme">
      {etapes.length > 1 && (
        <div class="chips defilant" ref={bandeauEtapes} aria-label="Étapes du voyage">
          {etapes.map((e, i) => {
            const premier = jours.find((j) => j >= e.debut && j <= e.fin) ?? jours.find((j) => j >= e.debut);
            const actif = etapeDuJour(choisi)?.id === e.id;
            return (
              <button type="button" key={e.id} class={`pastille-etape${actif ? ' actif' : ''}`} style={{ '--etape': COULEURS[i % COULEURS.length] }} onClick={() => premier && choisir(premier)}>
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
          toucher.current = t ? { x: t.clientX, y: t.clientY } : null;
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
        <header class="panneau-entete">
          <div>
            <h2>
              {jourSemaine(choisi)} {formatDateIso(choisi)}
            </h2>
            <p class="discret">{etapesJour.length > 0 ? etapesJour.map((e) => e.nom).join(' → ') : 'Voyage'}</p>
          </div>
          {choisi !== aujourdhui && jours.includes(aujourdhui) && (
            <button type="button" class="bouton secondaire petit" onClick={() => choisir(aujourdhui)}>
              Aujourd'hui
            </button>
          )}
        </header>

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

        {elements.length === 0 && <p class="vide-jour">Rien de prévu ce jour. Touche un moment pour ajouter une idée.</p>}
        <div class="moments">
          {elements.map((e) => (
            <Moment key={e.cle} e={e} donnees={donnees} />
          ))}
        </div>

        {ajout !== null ? (
          <AjoutRapide jour={choisi} periode={ajout} zone={zone} devise={devise} onFini={() => definirAjout(null)} />
        ) : (
          <div class="ajout-moments">
            <span class="discret">Ajouter :</span>
            {PERIODES_AJOUT.map((p) => (
              <button type="button" class="chip" key={p} onClick={() => definirAjout(p)}>
                {LIBELLES_PERIODE[p]}
              </button>
            ))}
          </div>
        )}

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
