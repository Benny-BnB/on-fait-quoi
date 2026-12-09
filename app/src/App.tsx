import { useEffect, useRef, useState } from 'preact/hooks';
import { aujourdhuiIso } from './lib/temps.ts';
import { VILLE_PAR_DEFAUT, momentDeLaJournee, villeDuMoment } from './lib/villes.ts';
import { appliquerVille } from './ui/ambiance.ts';
import { chargerDonnees, useStore } from './data/store.ts';
import { demanderStockagePersistant } from './data/stockage.ts';
import { ACompleter } from './ui/ACompleter.tsx';
import { Accueil } from './ui/Accueil.tsx';
import { actualiserTauxSiBesoin } from './ui/actualiserTaux.ts';
import { Budget } from './ui/Budget.tsx';
import { Chat } from './ui/Chat.tsx';
import { Depenses } from './ui/Depenses.tsx';
import { actualiserMeteoSiBesoin } from './ui/meteo.ts';
import { actualiserVeilleSiBesoin } from './ui/veille.ts';
import { Controle } from './ui/Controle.tsx';
import { Partage } from './ui/Partage.tsx';
import { Recu } from './ui/Recu.tsx';
import { Groupes } from './ui/Groupes.tsx';
import { Rythme } from './ui/Rythme.tsx';
import { TauxChange } from './ui/TauxChange.tsx';
import { Page } from './ui/commun.tsx';
import { Compteurs } from './ui/Compteurs.tsx';
import { FormulaireCompteur } from './ui/FormulaireCompteur.tsx';
import { FormulaireCreneau } from './ui/FormulaireCreneau.tsx';
import { Jour } from './ui/Jour.tsx';
import { Personnes } from './ui/Personnes.tsx';
import { FichePratiqueEcran, Pratique } from './ui/Pratique.tsx';
import { FormulairePratique } from './ui/FormulairePratique.tsx';
import { FormulaireEtape } from './ui/FormulaireEtape.tsx';
import { FicheLieu } from './ui/FicheLieu.tsx';
import { FormulaireLieu } from './ui/FormulaireLieu.tsx';
import { FormulaireLogement } from './ui/FormulaireLogement.tsx';
import { FormulaireTache } from './ui/FormulaireTache.tsx';
import { FormulaireTrajet } from './ui/FormulaireTrajet.tsx';
import { FormulaireVol } from './ui/FormulaireVol.tsx';
import { Confettis } from './ui/Confettis.tsx';
import { Fond } from './ui/Fond.tsx';
import { Navigation } from './ui/Navigation.tsx';
import { Outils } from './ui/Outils.tsx';
import { Boite } from './ui/Boite.tsx';
import { Besoin } from './ui/Besoin.tsx';
import { OuSuisJe } from './ui/OuSuisJe.tsx';
import { QuePrendre } from './ui/QuePrendre.tsx';
import { Tenue } from './ui/Tenue.tsx';
import { Rentrer } from './ui/Rentrer.tsx';
import { Planning } from './ui/Planning.tsx';
import { QuoiFaire } from './ui/QuoiFaire.tsx';
import { DossierAccueil } from './ui/DossierAccueil.tsx';
import { EditerDossier, PersonnaliserAccueil } from './ui/PersonnaliserAccueil.tsx';
import { Reglages, SousReglage } from './ui/Reglages.tsx';
import { useRoute } from './ui/routeur.ts';
import { Sejour } from './ui/Sejour.tsx';
import { Taches } from './ui/Taches.tsx';
import { Trajets } from './ui/Trajets.tsx';
import { Vols } from './ui/Vols.tsx';

export function App() {
  const route = useRoute();
  const { charge, donnees } = useStore();
  // Les couleurs suivent la ville du moment ; le Programme et la page d'un jour choisissent eux-mêmes (ils montrent d'autres jours)
  const [aujourdhui, definirAujourdhui] = useState(aujourdhuiIso());
  const [moment, definirMoment] = useState(() => momentDeLaJournee(new Date()));
  useEffect(() => {
    // Le jour change (minuit, ou on rouvre l'app le lendemain) : la ville du moment peut changer avec lui ; la lumière aussi, d'heure en heure
    const maj = () => {
      definirAujourdhui(aujourdhuiIso());
      definirMoment(momentDeLaJournee(new Date()));
    };
    const minuteur = window.setInterval(maj, 60_000);
    document.addEventListener('visibilitychange', maj);
    return () => {
      window.clearInterval(minuteur);
      document.removeEventListener('visibilitychange', maj);
    };
  }, []);
  const villeActuelle = villeDuMoment(donnees.etapes, aujourdhui) ?? VILLE_PAR_DEFAUT;
  const choisitSaVille = route.nom === 'planning' || route.nom === 'jour';
  useEffect(() => {
    if (!choisitSaVille) appliquerVille(villeActuelle);
  }, [choisitSaVille, villeActuelle.cle, villeActuelle.couleur]);

  useEffect(() => {
    void chargerDonnees();
    void demanderStockagePersistant(); // demande au téléphone de ne pas effacer les données tout seul
  }, []);

  // Le taux de change du jour et la météo des prochains jours sont préparés à l'ouverture, pour être là sans Internet
  const donneesRef = useRef(donnees);
  donneesRef.current = donnees;
  useEffect(() => {
    if (!charge) return;
    const essayer = () => {
      void actualiserTauxSiBesoin(donneesRef.current);
      void actualiserMeteoSiBesoin(donneesRef.current);
      void actualiserVeilleSiBesoin();
    };
    essayer();
    const siVisible = () => {
      if (document.visibilityState === 'visible') essayer();
    };
    document.addEventListener('visibilitychange', siVisible);
    // Tant que l'app reste ouverte, on revérifie tous les quarts d'heure (la prévision n'est rechargée que si elle a plus de 30 minutes)
    const minuteur = window.setInterval(siVisible, 15 * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', siVisible);
      window.clearInterval(minuteur);
    };
  }, [charge]);

  let page;
  if (!charge) {
    page = (
      <Page titre="On fait quoi ?">
        <p class="note">Chargement…</p>
      </Page>
    );
  } else {
    switch (route.nom) {
      case 'accueil-dossier':
        page = <DossierAccueil id={route.id} />;
        break;
      case 'accueil-modifier':
        page = <PersonnaliserAccueil />;
        break;
      case 'accueil-dossier-modifier':
        page = <EditerDossier id={route.id} />;
        break;
      case 'vols':
        page = <Vols />;
        break;
      case 'vol':
        page = <FormulaireVol id={route.id} />;
        break;
      case 'compteurs':
        page = <Compteurs />;
        break;
      case 'compteur':
        page = <FormulaireCompteur id={route.id} cle={route.cle} />;
        break;
      case 'taches':
        page = <Taches liste="reste-a-faire" />;
        break;
      case 'emporter':
        page = <Taches liste="a-emporter" />;
        break;
      case 'tache':
        page = <FormulaireTache id={route.id} liste={route.liste} />;
        break;
      case 'planning':
        page = <Planning jourInitial={route.jour} />;
        break;
      case 'jour':
        page = <Jour jour={route.jour} />;
        break;
      case 'creneau':
        page = <FormulaireCreneau id={route.id} mode={route.mode} reference={route.ref} periode={route.periode} />;
        break;
      case 'personnes':
        page = <Personnes />;
        break;
      case 'trajets':
        page = <Trajets />;
        break;
      case 'trajet':
        page = <FormulaireTrajet id={route.id} volId={route.volId} />;
        break;
      case 'sejour':
        page = <Sejour />;
        break;
      case 'etape':
        page = <FormulaireEtape id={route.id} />;
        break;
      case 'logement':
        page = <FormulaireLogement id={route.id} etapeId={route.etapeId} />;
        break;
      case 'quoi-faire':
        page = <QuoiFaire jour={route.jour} periode={route.periode} planbDe={route.planbDe} />;
        break;
      case 'lieu':
        page = <FicheLieu id={route.id} />;
        break;
      case 'lieu-form':
        page = <FormulaireLieu id={route.id} />;
        break;
      case 'a-completer':
        page = <ACompleter />;
        break;
      case 'pratique':
        page = <Pratique etapeId={route.etapeId} />;
        break;
      case 'pratique-fiche':
        page = <FichePratiqueEcran id={route.id} />;
        break;
      case 'pratique-form':
        page = <FormulairePratique id={route.id} />;
        break;
      case 'groupes':
        page = <Groupes />;
        break;
      case 'taux':
        page = <TauxChange />;
        break;
      case 'budget':
        page = <Budget />;
        break;
      case 'rythme':
        page = <Rythme />;
        break;
      case 'partage':
        page = <Partage />;
        break;
      case 'recu':
        page = <Recu code={route.code} />;
        break;
      case 'controle':
        page = <Controle />;
        break;
      case 'outils':
        page = <Outils />;
        break;
      case 'depenses':
        page = <Depenses />;
        break;
      case 'rentrer':
        page = <Rentrer />;
        break;
      case 'besoin':
        page = <Besoin />;
        break;
      case 'position':
        page = <OuSuisJe />;
        break;
      case 'tenue':
        page = <Tenue jour={route.jour} />;
        break;
      case 'sac':
        page = <QuePrendre jour={route.jour} />;
        break;
      case 'boite':
        page = <Boite />;
        break;
      case 'chat':
        page = <Chat />;
        break;
      case 'reglages':
        page = <Reglages />;
        break;
      case 'reglage':
        page = <SousReglage id={route.id} />;
        break;
      default:
        page = <Accueil />;
    }
  }

  return (
    <>
      <Fond ville={villeActuelle} moment={moment} />
      {page}
      <Navigation route={route} />
      <Confettis />
    </>
  );
}
