import type { ComponentChildren } from 'preact';
import type { Route } from './routeur.ts';

type Onglet = 'accueil' | 'programme' | 'idees' | 'plus';

function Icone(props: { children: ComponentChildren }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      {props.children}
    </svg>
  );
}

const ONGLETS: { cle: Onglet; href: string; libelle: string; icone: ComponentChildren }[] = [
  {
    cle: 'accueil',
    href: '#/',
    libelle: 'Accueil',
    icone: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  },
  {
    cle: 'programme',
    href: '#/planning',
    libelle: 'Programme',
    icone: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </>
    ),
  },
  {
    cle: 'idees',
    href: '#/quoi-faire',
    libelle: 'Idées',
    icone: (
      <>
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z" />
      </>
    ),
  },
  {
    cle: 'plus',
    href: '#/reglages',
    libelle: 'Plus',
    icone: (
      <>
        <circle cx="5" cy="12" r="1.4" />
        <circle cx="12" cy="12" r="1.4" />
        <circle cx="19" cy="12" r="1.4" />
      </>
    ),
  },
];

function ongletActif(route: Route): Onglet {
  if (route.nom === 'accueil' || route.nom === 'rentrer' || route.nom === 'boite' || route.nom === 'compteurs' || route.nom === 'compteur' || route.nom === 'a-completer') return 'accueil';
  if (route.nom === 'planning' || route.nom === 'jour' || route.nom === 'creneau') return 'programme';
  if (route.nom === 'quoi-faire' || route.nom === 'lieu' || route.nom === 'lieu-form') return 'idees';
  return 'plus';
}

export function Navigation(props: { route: Route }) {
  const actif = ongletActif(props.route);
  return (
    <nav class="navigation" aria-label="Navigation principale">
      {ONGLETS.map((o) => (
        <a key={o.cle} href={o.href} class={o.cle === actif ? 'actif' : ''} aria-current={o.cle === actif ? 'page' : undefined}>
          <Icone>{o.icone}</Icone>
          <span>{o.libelle}</span>
        </a>
      ))}
    </nav>
  );
}
