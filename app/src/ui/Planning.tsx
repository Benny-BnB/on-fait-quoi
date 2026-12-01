import { useEffect, useMemo } from 'preact/hooks';
import { useStore } from '../data/store.ts';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { apercuJour } from '../lib/apercu.ts';
import { historique, totauxSejour } from '../lib/creneaux.ts';
import { toutesLesAlertes } from '../lib/alertes.ts';
import { creneauxImposes, etapesDuJour, plageJours } from '../lib/planning.ts';
import { jourSemaine } from '../lib/sejour.ts';
import { aujourdhuiIso, formatDateIso } from '../lib/temps.ts';
import { Page, Repli } from './commun.tsx';
import { ResumeTotaux, montant } from './LignesPlanning.tsx';
import { lienCreneau, lienJour, lienNouveauCreneau, lienSource } from './routeur.ts';

// Mois abrégé d'un jour (« déc. »), sans dépendre d'un fuseau
const mois = (jour: string): string => new Date(`${jour}T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' });

export function Planning() {
  const { donnees } = useStore();
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const alertes = useMemo(() => toutesLesAlertes(donnees, tousLesLieux(donnees)), [donnees]);
  const jours = plageJours(donnees, imposes);
  const aujourdhui = aujourdhuiIso();
  const totaux = totauxSejour(donnees, imposes);
  const faits = historique(donnees);

  // Pendant le voyage, la liste s'ouvre sur aujourd'hui
  useEffect(() => {
    if (jours.includes(aujourdhui)) document.getElementById(`jour-${aujourdhui}`)?.scrollIntoView({ block: 'center' });
  }, []);

  return (
    <Page titre="Programme">
      {alertes.length > 0 && (
        <details class="message attention" aria-label="À surveiller">
          <summary>
            <strong>À surveiller ({alertes.length})</strong>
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

      {jours.length === 0 ? (
        <section class="carte">
          <p>Aucun jour pour l'instant. Importe ton fichier de voyage (Plus, puis « Sauvegarde et import »), ou ajoute des vols, des logements et des trajets.</p>
          <a class="bouton" href={lienNouveauCreneau(aujourdhui)}>
            Ajouter un créneau
          </a>
        </section>
      ) : (
        <div class="liste">
          {jours.map((jour) => {
            const etapes = etapesDuJour(jour, donnees.etapes);
            const lignes = apercuJour(donnees, jour, imposes);
            return (
              <a class={`rang jour-ligne${jour === aujourdhui ? ' aujourdhui' : ''}`} id={`jour-${jour}`} key={jour} href={lienJour(jour)}>
                <span class="date-bloc" aria-hidden="true">
                  <small>{jourSemaine(jour).replace('.', '')}</small>
                  <strong>{jour.slice(8, 10)}</strong>
                  <small>{mois(jour).replace('.', '')}</small>
                </span>
                <span class="rang-texte">
                  <span class="rang-titre">{etapes.length > 0 ? etapes.map((e) => e.nom).join(' → ') : 'Voyage'}</span>
                  <span class="rang-detail une-ligne">{lignes.length > 0 ? lignes.map((l) => l.titre).join(' · ') : 'Rien de prévu'}</span>
                  <span class="sr-seulement">
                    {jourSemaine(jour)} {formatDateIso(jour)}
                  </span>
                </span>
                {jour === aujourdhui && <span class="etiquette">Aujourd'hui</span>}
              </a>
            );
          })}
        </div>
      )}

      {jours.length > 0 && (
        <Repli titre="Résumé du séjour">
          <ResumeTotaux totaux={totaux} />
        </Repli>
      )}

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
