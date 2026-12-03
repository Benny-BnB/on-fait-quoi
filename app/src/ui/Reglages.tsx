import { enregistrerReglages, useStore } from '../data/store.ts';
import { elementsACompleter } from '../lib/completer.ts';
import { formatHeureSecondes, formatHeureUtcSecondes } from '../lib/format.ts';
import { useMaintenant } from '../lib/horloge.ts';
import { debutVoyage, progression } from '../lib/taches.ts';
import { aujourdhuiIso, formatDateIso, formatDureeMin, formatUtc, fuseauTelephone } from '../lib/temps.ts';
import { LIBELLES_A_EVITER } from '../data/types.ts';
import { instantDepart, prochainVol } from '../lib/vols.ts';
import { Champ, Page, Rang } from './commun.tsx';
import { ChoixApparence } from './ChoixApparence.tsx';
import { EtatApp } from './EtatApp.tsx';
import { ImportExport } from './ImportExport.tsx';
import { lienACompleter, lienModifierAccueil, lienPratique } from './routeur.ts';

function DelaisAeroport() {
  const { donnees } = useStore();
  const delais = donnees.reglages.delaiAeroportMin;

  function changer(cle: 'international' | 'interieur', champ: HTMLInputElement) {
    const n = Number.parseInt(champ.value, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 1440) {
      void enregistrerReglages({ ...donnees.reglages, delaiAeroportMin: { ...delais, [cle]: n } });
    } else {
      champ.value = String(delais[cle]); // valeur refusée : on remet l'ancienne
    }
  }

  return (
    <section class="carte">
      <h2>Arrivée à l'aéroport</h2>
      <p class="discret">Combien de temps avant le décollage tu veux être à l'aéroport. Modifiable à tout moment.</p>
      <Champ etiquette="Vol international (minutes)" aide={`Aujourd'hui : ${formatDureeMin(delais.international)}`}>
        <input type="number" min="0" max="1440" step="5" inputMode="numeric" value={delais.international} onChange={(e) => changer('international', e.currentTarget)} />
      </Champ>
      <Champ etiquette="Vol intérieur (minutes)" aide={`Aujourd'hui : ${formatDureeMin(delais.interieur)}`}>
        <input type="number" min="0" max="1440" step="5" inputMode="numeric" value={delais.interieur} onChange={(e) => changer('interieur', e.currentTarget)} />
      </Champ>
    </section>
  );
}

// Pour vérifier les compteurs : l'heure exacte du prochain vol (en UTC) et l'heure de ton téléphone
function Verification() {
  const { donnees } = useStore();
  const maintenant = useMaintenant();
  const d = new Date(maintenant);
  const prochain = prochainVol(donnees.vols, maintenant);

  return (
    <section class="carte">
      <h2>Vérifier les heures</h2>
      <ul class="vol-lignes">
        <li>Fuseau de ton téléphone : {fuseauTelephone()}</li>
        <li>Heure de ton téléphone : {formatHeureSecondes(d)}</li>
        <li>Heure UTC : {formatHeureUtcSecondes(d)}</li>
        <li>
          Prochain vol, départ exact : {prochain ? `${prochain.numero} · ${formatUtc(instantDepart(prochain))}` : 'aucun vol à venir'}
        </li>
      </ul>
      <p class="discret">
        Les compteurs se calculent avec l'heure locale de chaque aéroport et son fuseau. Changer le fuseau de ton téléphone ne les modifie pas.
      </p>
    </section>
  );
}

export function Reglages() {
  const { donnees } = useStore();
  const aujourdhui = aujourdhuiIso();
  const debut = debutVoyage(donnees);
  const aFaire = progression(donnees.taches.filter((t) => t.liste === 'reste-a-faire'), aujourdhui, debut);
  const valise = progression(donnees.taches.filter((t) => t.liste === 'a-emporter'), aujourdhui, debut);
  const aCompleter = elementsACompleter(donnees).length;
  const r = donnees.reglages;

  return (
    <Page titre="Plus">
      <p class="section-titre">Mon voyage</p>
      <div class="liste">
        <Rang href="#/vols" titre="Vols et trajets" valeur={donnees.vols.length} picto="vol" />
        <Rang href="#/sejour" titre="Logements et étapes" valeur={donnees.logements.length} picto="lit" />
        <Rang href="#/boite" titre="Ajouter une info" detail="Photo, lien, texte ou demande" picto="boite" />
        <Rang href="#/outils" titre="Outils" detail="Change, heures, traduction" picto="change" />
        <Rang href={lienPratique()} titre="Infos pratiques" detail="Papiers, argent, numéros utiles" picto="info" />
        {aCompleter > 0 && <Rang href={lienACompleter()} titre="À trouver" valeur={aCompleter} picto="recherche" />}
      </div>

      <p class="section-titre">Listes</p>
      <div class="liste">
        <Rang href="#/taches" titre="À faire" valeur={aFaire.enRetard > 0 ? `${aFaire.enRetard} en retard` : aFaire.restantes} alerte={aFaire.enRetard > 0} picto="afaire" />
        <Rang href="#/taches/emporter" titre="Valise" valeur={valise.total > 0 ? `${valise.faites}/${valise.total}` : ''} picto="valise" />
      </div>

      <p class="section-titre">Voyageurs</p>
      <div class="liste">
        <Rang href="#/personnes" titre="Personnes" valeur={donnees.personnes.length} picto="personnes" />
        <Rang href="#/groupes" titre="Groupes" valeur={donnees.groupes.length} picto="personnes" />
      </div>

      <p class="section-titre">Partager</p>
      <div class="liste">
        <Rang href="#/partage" titre="Partager et agenda" detail="Fichier .ics, lien ou code à scanner" picto="partage" />
        <Rang href="#/controle" titre="Avant le départ" detail="Dernière vérification" picto="controle" />
      </div>

      <p class="section-titre">Réglages</p>
      <div class="liste">
        <Rang href={lienModifierAccueil()} titre="Mon accueil" detail="Icônes, widgets, dossiers, ordre" picto="accueil" />
        <Rang href="#/reglages/apparence" titre="Apparence" detail="Style des icônes et fond d'écran" picto="apparence" />
        <Rang href="#/taux" titre="Taux de change" valeur={r.tauxChange.length > 0 ? r.tauxChange.map((t) => t.devise).join(', ') : 'aucun'} picto="change" />
        <Rang href="#/budget" titre="Budget" valeur={r.budget.length > 0 ? r.budget.length : 'aucun'} picto="budget" />
        <Rang
          href="#/rythme"
          titre="Rythme, à éviter, transports"
          detail={`${r.rythme.activitesMax !== null ? `${r.rythme.activitesMax} activités au plus par jour` : 'Pas de limite'} · À éviter : ${r.aEviter.length > 0 ? r.aEviter.map((a) => LIBELLES_A_EVITER[a].toLowerCase()).join(', ') : 'rien de particulier'}`}
          picto="rythme"
        />
        <Rang href="#/reglages/aeroport" titre="Arrivée à l'aéroport" valeur={`${formatDureeMin(r.delaiAeroportMin.international)}`} picto="vol" />
        <Rang href="#/compteurs" titre="Compteurs de l'accueil" picto="compteur" />
      </div>
      {r.tauxChange.length > 0 && <p class="note">Taux : {r.tauxChange.map((t) => `${t.devise} (${formatDateIso(t.date)})`).join(', ')}.</p>}

      <p class="section-titre">Données</p>
      <div class="liste">
        <Rang href="#/reglages/donnees" titre="Sauvegarde et import" detail="Garder une copie, restaurer, importer un fichier" picto="sauvegarde" />
        <Rang href="#/reglages/heures" titre="Vérifier les heures" picto="heure" />
        <Rang href="#/reglages/etat" titre="État de l'app" detail="Hors ligne, version" picto="info" />
      </div>
    </Page>
  );
}

// Les écrans « techniques » des réglages, un clic plus loin
export function SousReglage(props: { id: string }) {
  const retour = { href: '#/reglages', libelle: 'Plus' };
  switch (props.id) {
    case 'donnees':
      return (
        <Page titre="Sauvegarde et import" retour={retour}>
          <ImportExport />
        </Page>
      );
    case 'apparence':
      return (
        <Page titre="Apparence" retour={retour}>
          <ChoixApparence />
        </Page>
      );
    case 'aeroport':
      return (
        <Page titre="Arrivée à l'aéroport" retour={retour}>
          <DelaisAeroport />
        </Page>
      );
    case 'heures':
      return (
        <Page titre="Vérifier les heures" retour={retour}>
          <Verification />
        </Page>
      );
    case 'etat':
      return (
        <Page titre="État de l'app" retour={retour}>
          <EtatApp />
        </Page>
      );
    default:
      return (
        <Page titre="Page introuvable" retour={retour}>
          <section class="carte">
            <p>Cette page n'existe pas.</p>
          </section>
        </Page>
      );
  }
}
