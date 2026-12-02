import { useMemo } from 'preact/hooks';
import { basculerCompteur, useStore } from '../data/store.ts';
import { apercuJour } from '../lib/apercu.ts';
import { useMaintenant } from '../lib/horloge.ts';
import { creneauxImposes, etapesDuJour, plageJours } from '../lib/planning.ts';
import { zoneDuJour } from '../lib/creneaux.ts';
import { donneesVidesQ, etatSauvegarde } from '../lib/sauvegarde.ts';
import { jourSemaine } from '../lib/sejour.ts';
import { debutVoyage, progression } from '../lib/taches.ts';
import { logementDuJour } from '../lib/rentrer.ts';
import { langueDuJour, urlTraduction } from '../lib/traduction.ts';
import { aujourdhuiIso, formatDateIso } from '../lib/temps.ts';
import { VILLE_PAR_DEFAUT, momentDeLaJournee, numeroDeJour, villeDuJour, villeDuMoment } from '../lib/villes.ts';
import { CarteCompteur } from './CarteCompteur.tsx';
import { EtMaintenant } from './EtMaintenant.tsx';
import { Page, Rang } from './commun.tsx';
import { Paysage } from './Paysage.tsx';
import { useBoite } from '../data/boite.ts';
import { aEnvoyer } from '../lib/boite.ts';
import { HorlogesRapides } from './Outils.tsx';
import { lienJour, lienPratique } from './routeur.ts';

const MAX_LIGNES = 4;

export function Accueil() {
  const { donnees, meta } = useStore();
  const maintenant = useMaintenant();
  const aujourdhui = aujourdhuiIso();
  const debut = debutVoyage(donnees);
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const visibles = donnees.compteurs.filter((c) => c.visible);
  const dansLaBoite = aEnvoyer(useBoite()).length;

  // Le jour à montrer : aujourd'hui si le voyage le couvre, sinon le prochain jour du programme
  const jours = plageJours(donnees, imposes);
  const jourCible = jours.includes(aujourdhui) ? aujourdhui : jours.find((j) => j > aujourdhui);
  const lignes = jourCible ? apercuJour(donnees, jourCible, imposes) : [];
  const etapes = jourCible ? etapesDuJour(jourCible, donnees.etapes) : [];

  const aFaire = progression(donnees.taches.filter((t) => t.liste === 'reste-a-faire'), aujourdhui, debut);
  const valise = progression(donnees.taches.filter((t) => t.liste === 'a-emporter'), aujourdhui, debut);
  const langue = langueDuJour(donnees, jourCible ?? aujourdhui);
  const sauvegarde = etatSauvegarde(meta, donneesVidesQ(donnees), aujourdhui, debut);

  // Le paysage : la ville du jour montré (sinon la prochaine étape), à la lumière de l'heure qu'il est
  const villeDuJourCible = jourCible ? villeDuJour(jourCible, donnees.etapes) : null;
  const ville = villeDuJourCible ?? villeDuMoment(donnees.etapes, aujourdhui) ?? VILLE_PAR_DEFAUT;
  const moment = jourCible === aujourdhui ? momentDeLaJournee(new Date(maintenant)) : 'matin';
  const numero = jourCible ? numeroDeJour(jourCible, jours) : 0;

  if (donnees.vols.length === 0 && donnees.etapes.length === 0) {
    return (
      <Page titre="On fait quoi ?">
        <section class="carte">
          <h2>Bienvenue</h2>
          <p class="discret">Il n'y a rien dans l'app pour l'instant. Importe ton fichier de voyage, ou ajoute un premier vol.</p>
          <a class="bouton" href="#/reglages/donnees">
            Importer mes données
          </a>
          <a class="bouton secondaire" href="#/vols/nouveau">
            Ajouter un vol
          </a>
        </section>
      </Page>
    );
  }

  return (
    <Page titre="On fait quoi ?">
      <Paysage ville={ville} moment={moment}>
        <span class="autocollant ville">{villeDuJourCible || ville.cle === 'voyage' ? ville.nom : `Cap sur ${ville.nom}`}</span>
        {numero > 0 && <span class="autocollant jour">Jour {numero}</span>}
      </Paysage>

      <EtMaintenant donnees={donnees} maintenant={maintenant} imposes={imposes} jours={jours} zone={zoneDuJour(jourCible ?? aujourdhui, donnees.etapes, '')} />

      {visibles.map((c) => (
        <CarteCompteur
          key={c.id}
          compteur={c}
          donnees={donnees}
          maintenant={maintenant}
          imposes={imposes}
          compact={{ href: c.cible.type === 'creneau' ? '#/planning' : '#/vols' }}
          onMasquer={() => void basculerCompteur(c.id)}
        />
      ))}

      {jourCible && (
        <a class={`billet carte-lien${jourCible === aujourdhui ? ' avec-tampon' : ''}`} href={lienJour(jourCible)}>
          <div class="billet-souche">
            <strong>{ville.code}</strong>
            {numero > 0 && <small>JOUR {numero}</small>}
          </div>
          <div class="billet-corps">
            <div class="carte-entete">
              <h2>{jourCible === aujourdhui ? "Aujourd'hui" : 'Prochain jour'}</h2>
              <span class="discret">
                {jourSemaine(jourCible)} {formatDateIso(jourCible)}
              </span>
            </div>
            {etapes.length > 0 && <p class="discret">{etapes.map((e) => e.nom).join(' → ')}</p>}
            {lignes.length === 0 ? (
              <p class="discret">Rien de prévu pour l'instant.</p>
            ) : (
              <ul class="apercu">
                {lignes.slice(0, MAX_LIGNES).map((l) => (
                  <li key={l.cle}>
                    <span class="apercu-heure">{l.heure !== '' ? l.heure : '—'}</span>
                    <span class="apercu-titre">{l.titre}</span>
                  </li>
                ))}
              </ul>
            )}
            <span class="lien-carte">{lignes.length > MAX_LIGNES ? `Voir les ${lignes.length} choses ›` : 'Ouvrir la journée ›'}</span>
            {jourCible === aujourdhui && <span class="tampon">AUJOURD'HUI</span>}
          </div>
        </a>
      )}

      <HorlogesRapides donnees={donnees} maintenant={maintenant} />

      <div class="tuiles">
        {donnees.taches.some((t) => t.liste === 'a-emporter') && (
          <a class="tuile t-valise" href="#/taches/emporter">
            <span class="tuile-titre">Valise</span>
            <span class="tuile-valeur">
              {valise.faites}
              <small>/{valise.total}</small>
            </span>
            <div class="barre" aria-hidden="true">
              <span style={{ width: `${valise.total === 0 ? 0 : Math.round((valise.faites / valise.total) * 100)}%` }} />
            </div>
          </a>
        )}
        {donnees.taches.some((t) => t.liste === 'reste-a-faire') && (
          <a class={`tuile t-afaire${aFaire.enRetard > 0 ? ' alerte' : ''}`} href="#/taches">
            <span class="tuile-titre">À faire</span>
            <span class="tuile-valeur">{aFaire.restantes}</span>
            {aFaire.enRetard > 0 && <span class="tuile-note">{aFaire.enRetard} en retard</span>}
          </a>
        )}
        <a class="tuile t-change" href="#/outils">
          <span class="tuile-titre">Change</span>
          <span class="tuile-note">€ ⇄ monnaie locale</span>
        </a>
        <a class="tuile t-traduire" href={urlTraduction(langue.code)} target="_blank" rel="noopener noreferrer">
          <span class="tuile-titre">Traduire</span>
          <span class="tuile-note">{langue.nom}</span>
        </a>
      </div>

      <div class="liste">
        <Rang href="#/boite" titre="Ajouter une info" detail="Photo, lien, texte ou demande : gardé tout de suite, envoyé en Wi-Fi" valeur={dansLaBoite > 0 ? `${dansLaBoite} à envoyer` : ''} principal />
        {logementDuJour(donnees, aujourdhui) && <Rang href="#/rentrer" titre="Rentrer au logement" detail="Nom et adresse à montrer au chauffeur" />}
        <Rang href={lienPratique()} titre="Infos pratiques" detail="Papiers, argent, urgences" />
      </div>

      {(sauvegarde.niveau === 'rappel' || sauvegarde.niveau === 'urgent') && (
        <a class="message attention carte-lien" href="#/reglages/donnees" aria-label="Rappel de sauvegarde">
          <strong>{sauvegarde.titre}</strong>
          <span>Touche ici pour sauvegarder tes données.</span>
        </a>
      )}
    </Page>
  );
}
