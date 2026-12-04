import { useMemo } from 'preact/hooks';
import { basculerCompteur, useStore } from '../data/store.ts';
import { apercuJour } from '../lib/apercu.ts';
import type { IdContenu } from '../lib/accueil.ts';
import { useMaintenant } from '../lib/horloge.ts';
import { creneauxImposes, plageJours } from '../lib/planning.ts';
import { zoneDuJour } from '../lib/creneaux.ts';
import { FUSEAU_MAISON } from '../lib/horloges.ts';
import { donneesVidesQ, etatSauvegarde } from '../lib/sauvegarde.ts';
import { debutVoyage } from '../lib/taches.ts';
import { aujourdhuiIso } from '../lib/temps.ts';
import { numeroDeJour, villeDuJour } from '../lib/villes.ts';
import { CarteCompteur } from './CarteCompteur.tsx';
import { EtMaintenant } from './EtMaintenant.tsx';
import { Page } from './commun.tsx';
import { AvisOfficiels } from './AvisOfficiels.tsx';
import { AlertesAccueil } from './AirMer.tsx';
import { PluieProche } from './PluieProche.tsx';
import { Picto } from './Pictos.tsx';
import { Raccourci, RaccourciDossier, pastilleDossier, useRaccourcis } from './Raccourcis.tsx';
import { WidgetHorloge, WidgetJour, WidgetProgression } from './Widgets.tsx';
import { useAccueilRegle } from './accueil.ts';
import { HorlogesRapides } from './Outils.tsx';
import { lienDossierAccueil, lienJour, lienModifierAccueil } from './routeur.ts';

// L'accueil, tel que chacun le règle (voir « Mon accueil ») : des icônes, des widgets, des dossiers, dans l'ordre choisi.
export function Accueil() {
  const { donnees, meta } = useStore();
  const maintenant = useMaintenant();
  const aujourdhui = aujourdhuiIso();
  const debut = debutVoyage(donnees);
  const imposes = useMemo(() => creneauxImposes(donnees), [donnees]);
  const visibles = donnees.compteurs.filter((c) => c.visible);
  const regle = useAccueilRegle();

  // Le jour à montrer : aujourd'hui si le voyage le couvre, sinon le prochain jour du programme
  const jours = plageJours(donnees, imposes);
  const jourCible = jours.includes(aujourdhui) ? aujourdhui : jours.find((j) => j > aujourdhui);
  const lignes = jourCible ? apercuJour(donnees, jourCible, imposes) : [];
  const { raccourciDe, valise, aFaire, aDesTachesValise, aDesTachesAFaire } = useRaccourcis(jourCible);
  const sauvegarde = etatSauvegarde(meta, donneesVidesQ(donnees), aujourdhui, debut);

  const villeDuJourCible = jourCible ? villeDuJour(jourCible, donnees.etapes) : null;
  const numero = jourCible ? numeroDeJour(jourCible, jours) : 0;

  // L'horloge : l'heure là où l'on est pendant le voyage, chez soi avant
  const zoneIci = zoneDuJour(aujourdhui, donnees.etapes, '');
  const villeIci = zoneIci !== '' ? villeDuJour(aujourdhui, donnees.etapes) : null;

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

  // Un widget : rien (null) s'il n'y a rien à montrer pour l'instant
  const widget = (id: IdContenu, grand = false) => {
    const g = grand ? ' grand' : '';
    switch (id) {
      case 'programme':
        return (
          <div class={`widget-groupe${g}`} key={id}>
            {jourCible ? (
              <WidgetJour jour={jourCible} enCours={jourCible === aujourdhui} numero={numero} lieu={villeDuJourCible?.nom ?? ''} lignes={lignes} href={lienJour(jourCible)} grand={grand} />
            ) : (
              <a class="widget widget-jour" href="#/planning">
                <span class="widget-jour-suite">Programme</span>
                <span class="widget-jour-ligne vide">Rien de prévu</span>
              </a>
            )}
            <span class="widget-nom">Programme</span>
          </div>
        );
      case 'horloge':
        return (
          <div class={`widget-groupe${g}`} key={id}>
            <WidgetHorloge
              maintenant={maintenant}
              fuseau={villeIci ? zoneIci : FUSEAU_MAISON}
              code={villeIci ? villeIci.code : 'BRU'}
              lieu={villeIci ? villeIci.nom : 'chez toi'}
              href="#/outils"
            />
            <span class="widget-nom">Horloge</span>
          </div>
        );
      case 'valise':
        return aDesTachesValise ? (
          <div class={`widget-groupe${g}`} key={id}>
            <WidgetProgression picto="valise" nombre={valise.faites} sur={valise.total} legende="prêtes dans la valise" ratio={valise.total > 0 ? valise.faites / valise.total : 0} href="#/taches/emporter" />
            <span class="widget-nom">Valise</span>
          </div>
        ) : null;
      case 'afaire':
        return aDesTachesAFaire ? (
          <div class={`widget-groupe${g}`} key={id}>
            <WidgetProgression
              picto="afaire"
              nombre={aFaire.enRetard > 0 ? aFaire.enRetard : aFaire.restantes}
              legende={aFaire.enRetard > 0 ? 'en retard' : aFaire.restantes > 1 ? 'restantes à faire' : 'reste à faire'}
              ratio={aFaire.total > 0 ? aFaire.faites / aFaire.total : 0}
              alerte={aFaire.enRetard > 0}
              href="#/taches"
            />
            <span class="widget-nom">À faire</span>
          </div>
        ) : null;
      case 'maintenant':
        return (
          <div class="bloc-large" key={id}>
            <EtMaintenant donnees={donnees} maintenant={maintenant} imposes={imposes} jours={jours} zone={zoneDuJour(jourCible ?? aujourdhui, donnees.etapes, '')} />
          </div>
        );
      case 'compteurs':
        return (
          <div class="bloc-large" key={id}>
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
          </div>
        );
      case 'heures':
        return (
          <div class="bloc-large" key={id}>
            <HorlogesRapides donnees={donnees} maintenant={maintenant} />
          </div>
        );
      case 'recherche':
        return (
          <div class="bloc-large centre" key={id}>
            <a class="recherche-pilule" href="#/quoi-faire">
              <Picto nom="recherche" taille={17} />
              <span>Recherche</span>
            </a>
          </div>
        );
      default:
        return null;
    }
  };

  const blocs = regle.elements.map((e) => {
    if (e.type === 'dossier') {
      const presents = e.contenus.filter((id) => raccourciDe(id) !== null);
      if (presents.length === 0) return null;
      const p = pastilleDossier(presents, raccourciDe);
      return <RaccourciDossier key={e.id} href={lienDossierAccueil(e.id)} nom={e.nom} contenus={presents} badge={p.badge} alerte={p.alerte} />;
    }
    if (e.mode === 'icone') {
      const r = raccourciDe(e.id);
      return r ? <Raccourci key={e.id} {...r} /> : null;
    }
    return widget(e.id, e.grand === true);
  });
  const vide = blocs.every((b) => b === null);

  return (
    <Page titre="On fait quoi ?" titreCache>
      <AvisOfficiels compact />
      {jours.includes(aujourdhui) && <PluieProche donnees={donnees} maintenant={maintenant} jour={aujourdhui} />}
      {jours.includes(aujourdhui) && <AlertesAccueil donnees={donnees} jour={aujourdhui} />}
      <div class="ecran-accueil">{blocs}</div>
      {vide && <p class="note">Il n'y a rien à afficher pour l'instant. Touche « Personnaliser l'accueil » pour choisir ce que tu veux voir.</p>}

      {(sauvegarde.niveau === 'rappel' || sauvegarde.niveau === 'urgent') && (
        <a class="message attention carte-lien" href="#/reglages/donnees" aria-label="Rappel de sauvegarde">
          <strong>{sauvegarde.titre}</strong>
          <span>Touche ici pour sauvegarder tes données.</span>
        </a>
      )}

      <a class="personnaliser" href={lienModifierAccueil()}>
        <Picto nom="crayon" taille={16} />
        <span>Personnaliser l'accueil</span>
      </a>
    </Page>
  );
}
