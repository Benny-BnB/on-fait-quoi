import type { Route } from './routeur.ts';
import { Picto } from './Pictos.tsx';
import type { NomPicto } from './Pictos.tsx';

type Onglet = 'accueil' | 'programme' | 'idees' | 'plus';

const ONGLETS: { cle: Onglet; href: string; libelle: string; picto: NomPicto }[] = [
  { cle: 'accueil', href: '#/', libelle: 'Accueil', picto: 'accueil' },
  { cle: 'programme', href: '#/planning', libelle: 'Programme', picto: 'programme' },
  { cle: 'idees', href: '#/quoi-faire', libelle: 'Idées', picto: 'idees' },
  { cle: 'plus', href: '#/reglages', libelle: 'Plus', picto: 'plus' },
];

function ongletActif(route: Route): Onglet {
  if (route.nom === 'accueil' || route.nom === 'accueil-dossier' || route.nom === 'accueil-modifier' || route.nom === 'accueil-dossier-modifier' || route.nom === 'rentrer' || route.nom === 'besoin' || route.nom === 'position' || route.nom === 'tenue' || route.nom === 'sac' || route.nom === 'boite' || route.nom === 'chat' || route.nom === 'compteurs' || route.nom === 'compteur' || route.nom === 'a-completer') return 'accueil';
  if (route.nom === 'planning' || route.nom === 'jour' || route.nom === 'creneau') return 'programme';
  if (route.nom === 'quoi-faire' || route.nom === 'lieu' || route.nom === 'lieu-form') return 'idees';
  return 'plus';
}

export function Navigation(props: { route: Route }) {
  // Le chat prend tout l'écran : la zone de saisie remplace la barre du bas, que le clavier recouvrirait de toute façon
  if (props.route.nom === 'chat') return null;
  const actif = ongletActif(props.route);
  return (
    <nav class="navigation" aria-label="Navigation principale">
      {ONGLETS.map((o) => (
        <a key={o.cle} href={o.href} class={o.cle === actif ? 'actif' : ''} aria-current={o.cle === actif ? 'page' : undefined}>
          <Picto nom={o.picto} taille={26} />
          <span>{o.libelle}</span>
        </a>
      ))}
    </nav>
  );
}
