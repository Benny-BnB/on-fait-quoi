import { useStore } from '../data/store.ts';
import { useBoite } from '../data/boite.ts';
import { aEnvoyer } from '../lib/boite.ts';
import type { IdContenu } from '../lib/accueil.ts';
import { aujourdhuiIso } from '../lib/temps.ts';
import { avantLeDepart } from '../lib/depart.ts';
import { debutVoyage, progression } from '../lib/taches.ts';
import type { Progression } from '../lib/taches.ts';
import { logementDuJour } from '../lib/rentrer.ts';
import { langueDuJour, urlTraduction } from '../lib/traduction.ts';
import { useControle } from './controle.ts';
import { PICTO_DE } from './contenusAccueil.ts';
import { IconeApp, Picto } from './Pictos.tsx';
import type { NomPicto } from './Pictos.tsx';
import { lienPratique } from './routeur.ts';

// Les icônes de l'accueil : un carré arrondi, un nom dessous, une pastille quand il y a quelque chose à voir.

export type RaccourciApp = { href: string; nom: string; picto: NomPicto; badge?: string | number; alerte?: boolean; externe?: boolean };

export function Raccourci(props: RaccourciApp) {
  return (
    <a class="app" href={props.href} {...(props.externe ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      <span class="app-carre">
        <IconeApp nom={props.picto} />
        {props.badge !== undefined && props.badge !== '' && <span class={`badge${props.alerte ? ' alerte' : ''}`}>{props.badge}</span>}
      </span>
      <span class="app-nom">{props.nom}</span>
    </a>
  );
}

// Un dossier : un carré qui montre en petit ce qu'il contient (jusqu'à neuf pictos)
export function RaccourciDossier(props: { href: string; nom: string; contenus: IdContenu[]; badge?: number; alerte?: boolean }) {
  return (
    <a class="app" href={props.href} aria-label={`Dossier ${props.nom}, ${props.contenus.length} contenus`}>
      <span class="app-carre">
        <span class="icone-app dossier" style="--teinte:#8e8e93" aria-hidden="true">
          {props.contenus.slice(0, 9).map((id) => (
            <Picto key={id} nom={PICTO_DE[id]} taille={14} />
          ))}
        </span>
        {props.badge !== undefined && props.badge > 0 && <span class={`badge${props.alerte ? ' alerte' : ''}`}>{props.badge}</span>}
      </span>
      <span class="app-nom">{props.nom}</span>
    </a>
  );
}

export type ContexteAccueil = {
  // L'icône d'un contenu, ou null s'il n'y a rien à montrer pour l'instant (pas de logement, pas de liste…)
  raccourciDe: (id: IdContenu) => RaccourciApp | null;
  valise: Progression;
  aFaire: Progression;
  aDesTachesValise: boolean;
  aDesTachesAFaire: boolean;
};

export function useRaccourcis(jourCible?: string): ContexteAccueil {
  const { donnees } = useStore();
  const dansLaBoite = aEnvoyer(useBoite()).length;
  const { aRegler } = useControle();
  const aujourdhui = aujourdhuiIso();
  const debut = debutVoyage(donnees);
  const valise = progression(donnees.taches.filter((t) => t.liste === 'a-emporter'), aujourdhui, debut);
  const aFaire = progression(donnees.taches.filter((t) => t.liste === 'reste-a-faire'), aujourdhui, debut);
  const aDesTachesValise = donnees.taches.some((t) => t.liste === 'a-emporter');
  const aDesTachesAFaire = donnees.taches.some((t) => t.liste === 'reste-a-faire');

  const raccourciDe = (id: IdContenu): RaccourciApp | null => {
    switch (id) {
      case 'programme':
        return { href: '#/planning', nom: 'Programme', picto: 'programme' };
      case 'idees':
        return { href: '#/quoi-faire', nom: 'Idées', picto: 'idees' };
      case 'chat':
        return { href: '#/chat', nom: 'Demander', picto: 'chat' };
      case 'ajouter':
        return { href: '#/boite', nom: 'Ajouter', picto: 'boite', badge: dansLaBoite > 0 ? dansLaBoite : undefined, alerte: true };
      case 'rentrer':
        return logementDuJour(donnees, aujourdhui) ? { href: '#/rentrer', nom: 'Rentrer', picto: 'rentrer' } : null;
      case 'besoin':
        return { href: '#/besoin', nom: 'Besoin de…', picto: 'besoin' };
      case 'position':
        return { href: '#/ou-suis-je', nom: 'Où suis-je ?', picto: 'position' };
      case 'tenue':
        return { href: '#/tenue', nom: 'Tenue', picto: 'tenue' };
      case 'sac':
        return { href: '#/que-prendre', nom: 'Que prendre', picto: 'sac' };
      case 'valise':
        return aDesTachesValise ? { href: '#/taches/emporter', nom: 'Valise', picto: 'valise', badge: valise.total > 0 ? `${valise.faites}/${valise.total}` : undefined } : null;
      case 'afaire':
        return aDesTachesAFaire
          ? { href: '#/taches', nom: 'À faire', picto: 'afaire', badge: aFaire.enRetard > 0 ? aFaire.enRetard : aFaire.restantes > 0 ? aFaire.restantes : undefined, alerte: aFaire.enRetard > 0 }
          : null;
      case 'change':
        return { href: '#/outils', nom: 'Change', picto: 'change' };
      case 'traduire':
        return { href: urlTraduction(langueDuJour(donnees, jourCible ?? aujourdhui).code), nom: 'Traduire', picto: 'traduire', externe: true };
      case 'vols':
        return { href: '#/vols', nom: 'Vols', picto: 'vol' };
      case 'logements':
        return { href: '#/sejour', nom: 'Logements', picto: 'lit' };
      case 'infos':
        return { href: lienPratique(), nom: 'Infos', picto: 'info' };
      case 'partager':
        return { href: '#/partage', nom: 'Partager', picto: 'partage' };
      case 'personnes':
        return { href: '#/personnes', nom: 'Personnes', picto: 'personnes' };
      case 'budget':
        return { href: '#/budget', nom: 'Budget', picto: 'budget' };
      case 'controle':
        return { href: '#/controle', nom: 'Contrôle', picto: 'controle', badge: aRegler > 0 ? aRegler : undefined, alerte: aRegler > 0 && avantLeDepart(donnees, Date.now()) };
      case 'plus':
        return { href: '#/reglages', nom: 'Plus', picto: 'reglages' };
      default:
        return null; // les widgets n'ont pas d'icône
    }
  };

  return { raccourciDe, valise, aFaire, aDesTachesValise, aDesTachesAFaire };
}

// Les pastilles d'un dossier : la somme de celles de ses contenus (rouge si l'une d'elles l'est)
export function pastilleDossier(contenus: IdContenu[], raccourciDe: (id: IdContenu) => RaccourciApp | null): { badge: number; alerte: boolean } {
  let badge = 0;
  let alerte = false;
  for (const id of contenus) {
    const r = raccourciDe(id);
    if (r && typeof r.badge === 'number') {
      badge += r.badge;
      if (r.alerte) alerte = true;
    }
  }
  return { badge, alerte };
}
