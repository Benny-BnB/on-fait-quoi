import type { ComponentChildren } from 'preact';

// Les pictos de l'app : dessinés ici même (traits arrondis, 24 × 24), rien à télécharger.
// IconeApp les pose dans un carré arrondi comme une icône d'iPhone ; la matière du carré dépend du style choisi (graphite, clair, couleurs).

export type NomPicto =
  | 'accueil'
  | 'programme'
  | 'idees'
  | 'chat'
  | 'plus'
  | 'proposer'
  | 'valise'
  | 'afaire'
  | 'change'
  | 'heure'
  | 'traduire'
  | 'vol'
  | 'lit'
  | 'info'
  | 'boite'
  | 'partage'
  | 'personnes'
  | 'budget'
  | 'rentrer'
  | 'besoin'
  | 'position'
  | 'tenue'
  | 'sac'
  | 'reglages'
  | 'controle'
  | 'sauvegarde'
  | 'lieu'
  | 'trajet'
  | 'recherche'
  | 'rythme'
  | 'apparence'
  | 'compteur'
  | 'dossier'
  | 'crayon'
  | 'cat-incontournables'
  | 'cat-culture'
  | 'cat-nature'
  | 'cat-plages'
  | 'cat-promenades'
  | 'cat-sport'
  | 'cat-nourriture'
  | 'cat-nocturne'
  | 'cat-marches'
  | 'cat-bien-etre'
  | 'cat-spots'
  | 'cat-famille'
  | 'cat-cannabis'
  | 'meteo-soleil'
  | 'meteo-nuageux'
  | 'meteo-brouillard'
  | 'meteo-pluie'
  | 'meteo-orage'
  | 'meteo-neige';

const GLYPHES: Record<NomPicto, ComponentChildren> = {
  chat: (
    <>
      <path d="M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v8a2.5 2.5 0 0 1-2.5 2.5H11L6.8 20.5v-4H6.5A2.5 2.5 0 0 1 4 14z" />
      <path d="M8.5 8.5h7M8.5 12h4.5" />
    </>
  ),
  accueil: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  programme: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2.5" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  idees: (
    <>
      <path d="M9 18h6M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z" />
    </>
  ),
  plus: (
    <>
      <circle cx="5" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="19" cy="12" r="1.4" />
    </>
  ),
  proposer: (
    <>
      <path d="M10 4l1.9 5.1L17 11l-5.1 1.9L10 18l-1.9-5.1L3 11l5.1-1.9z" />
      <path d="M18.5 3.5v3M17 5h3M18.5 16.5v3M17 18h3" />
    </>
  ),
  valise: (
    <>
      <rect x="3" y="7.5" width="18" height="12.5" rx="2.5" />
      <path d="M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3 13h18M10.5 13v1.6h3V13" />
    </>
  ),
  afaire: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.4l2.8 2.8 5.2-5.6" />
    </>
  ),
  change: <path d="M17.5 6.8A6.5 6.5 0 1 0 17.5 17.2M4.5 10.2h9M4.5 13.8h9" />,
  heure: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.4 2" />
    </>
  ),
  traduire: <path d="M3.5 5.5h9M8 3.5v2M5.5 5.5c.6 3.4 2.9 6 6 7.6M11.2 5.5c-.9 3.6-3.6 6.6-7.7 8.3M12.5 20.5l4.2-10 4.3 10M14.1 17h5.2" />,
  vol: <path d="M12 2.8c.9 0 1.5.9 1.5 2V9l7.3 4.4v1.9L13.5 13v3.9l2 1.5V20L12 19l-3.5 1v-1.6l2-1.5V13l-7.3 2.3v-1.9L10.5 9V4.8c0-1.1.6-2 1.5-2z" />,
  lit: (
    <>
      <path d="M3 6v13M3 15.5h18V19M21 15.5V13a3 3 0 0 0-3-3h-7v5.5" />
      <circle cx="7" cy="11.7" r="1.9" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.4" />
      <circle cx="12" cy="7.9" r="0.7" fill="currentColor" />
    </>
  ),
  boite: <path d="M4 13.5L6.6 6h10.8L20 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13.5h4.6l1 2.2h4.8l1-2.2H20" />,
  partage: <path d="M12 15V3.5M8.2 7.2L12 3.5l3.8 3.7M7 10.5H6A1.5 1.5 0 0 0 4.5 12v6.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V12A1.5 1.5 0 0 0 18 10.5h-1" />,
  personnes: (
    <>
      <circle cx="9" cy="8.2" r="3.2" />
      <path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <circle cx="17" cy="9.2" r="2.4" />
      <path d="M16.6 14c2.9-.2 4.9 1.6 4.9 4.4" />
    </>
  ),
  budget: (
    <>
      <path d="M19 7.5V6a1.5 1.5 0 0 0-1.5-1.5h-12A2 2 0 0 0 3.5 6.5v11a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H5.5" />
      <circle cx="16.3" cy="13.5" r="1.1" fill="currentColor" />
    </>
  ),
  rentrer: <path d="M4 11l8-7 8 7v9H4zM10 20v-5.5h4V20" />,
  position: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <circle cx="12" cy="12" r="7.4" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
    </>
  ),
  tenue: <path d="M8.6 4L3.5 7l1.9 3.9 2.6-1.1V20h8V9.8l2.6 1.1L20.5 7l-5.1-3c-.5 1.4-1.9 2.3-3.4 2.3S9.1 5.4 8.6 4z" />,
  sac: (
    <>
      <path d="M9.2 6.2V5.5a2.8 2.8 0 0 1 5.6 0v.7M7 6.2h10a2 2 0 0 1 2 2V19a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19V8.2a2 2 0 0 1 2-2z" />
      <path d="M8.5 14h7M9.5 14v-2.2h5V14" />
    </>
  ),
  besoin: <path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.4 15.4L20 20M10.5 7.8v5.4M7.8 10.5h5.4" />,
  reglages: (
    <>
      <path d="M4 7h9.5M18 7h2M4 17h2M10.5 17H20" />
      <circle cx="15.7" cy="7" r="2.2" />
      <circle cx="8.3" cy="17" r="2.2" />
    </>
  ),
  controle: <path d="M12 3l7 3v5.4c0 4.4-3 7.6-7 9.6-4-2-7-5.2-7-9.6V6zM8.8 12l2.4 2.4 4-4.4" />,
  sauvegarde: <path d="M12 4v11M7.6 10.8L12 15.2l4.4-4.4M5 19.5h14" />,
  lieu: (
    <>
      <path d="M12 21s7-5.6 7-11a7 7 0 0 0-14 0c0 5.4 7 11 7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  trajet: (
    <>
      <rect x="4.5" y="3.5" width="15" height="14" rx="3" />
      <path d="M4.5 11h15M7.5 17.5V20M16.5 17.5V20" />
      <circle cx="8.3" cy="14.2" r="0.9" fill="currentColor" />
      <circle cx="15.7" cy="14.2" r="0.9" fill="currentColor" />
    </>
  ),
  recherche: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  rythme: <path d="M3 12h4l2.6-7 4.8 14 2.6-7H21" />,
  apparence: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 0 0 18z" fill="currentColor" />
    </>
  ),
  compteur: (
    <>
      <circle cx="12" cy="13.5" r="7.5" />
      <path d="M12 9.5v4l2.2 1.4M9.5 3h5" />
    </>
  ),
  dossier: <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.2l2 2.5h8.8A1.5 1.5 0 0 1 21 10v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z" />,
  crayon: (
    <>
      <path d="M4 20l1-4.2L16.5 4.3a1.6 1.6 0 0 1 2.2 0l1 1a1.6 1.6 0 0 1 0 2.2L8.2 19z" />
      <path d="M14.5 6.3l3.2 3.2" />
    </>
  ),
  'cat-incontournables': <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />,
  'cat-culture': <path d="M3 9.5L12 4l9 5.5M5.5 10.5v7.5M9.8 10.5v7.5M14.2 10.5v7.5M18.5 10.5v7.5M3.5 20.5h17" />,
  'cat-nature': <path d="M2.5 19.5l6-10.5 4 6.5 2.5-3.5 6.5 7.5z" />,
  'cat-plages': (
    <>
      <circle cx="12" cy="8.5" r="3.4" />
      <path d="M3 15.5c1.8 0 1.8-1.4 3.5-1.4S8.3 15.5 10 15.5s1.8-1.4 3.5-1.4 1.8 1.4 3.5 1.4 1.8-1.4 4-1.4M3 20c1.8 0 1.8-1.4 3.5-1.4S8.3 20 10 20s1.8-1.4 3.5-1.4 1.8 1.4 3.5 1.4 1.8-1.4 4-1.4" />
    </>
  ),
  'cat-promenades': (
    <>
      <path d="M7 20.5c0-3.2 10-3 10-7.2S9 10 9 7" />
      <circle cx="9" cy="4.8" r="1.6" />
    </>
  ),
  'cat-sport': <path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z" />,
  'cat-nourriture': <path d="M6 3v5a3 3 0 0 0 6 0V3M9 3v18M17.5 21V3.5C15.2 4.8 14 7.5 14 10.5h3.5" />,
  'cat-nocturne': <path d="M5 4h14l-7 8zM12 12v8M8 20h8" />,
  'cat-marches': <path d="M5 8h14l-1 12H6zM9 8V6.5a3 3 0 0 1 6 0V8" />,
  'cat-bien-etre': <path d="M12 3.5c3.5 4.2 6 7 6 10.3a6 6 0 0 1-12 0c0-3.3 2.5-6.1 6-10.3z" />,
  'cat-spots': (
    <>
      <path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />
      <circle cx="12" cy="13.2" r="3.3" />
    </>
  ),
  'cat-famille': <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C10.5 4 7 4 8 6.5M12 7c1.5-3 5-3 4-.5" />,
  'cat-cannabis': <path d="M12 21v-9M12 12c-3.6 0-5.8-2.4-6.2-6.2 3.8.1 6.2 2.5 6.2 6.2zM12 12c3.6 0 5.8-2.4 6.2-6.2-3.8.1-6.2 2.5-6.2 6.2z" />,
  'meteo-soleil': (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8" />
    </>
  ),
  'meteo-nuageux': <path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10.5a4 4 0 0 1-.5 8z" />,
  'meteo-brouillard': <path d="M4 8h16M3 12h18M5 16h14M8 20h8" />,
  'meteo-pluie': (
    <>
      <path d="M7 15.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 7.5a4 4 0 0 1-.5 8z" />
      <path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2" />
    </>
  ),
  'meteo-orage': (
    <>
      <path d="M7 15.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 7.5a4 4 0 0 1-.5 8z" />
      <path d="M12.5 13l-2.5 4h3l-2 4" />
    </>
  ),
  'meteo-neige': (
    <>
      <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9" />
    </>
  ),
};

// La teinte de chaque icône dans le style « Couleurs » (les autres styles n'en tiennent pas compte)
export const TEINTES: Record<NomPicto, string> = {
  accueil: '#3b82f6',
  programme: '#ef5b4c',
  idees: '#f2a516',
  chat: '#7c6cf0',
  plus: '#8e8e93',
  proposer: '#a259f0',
  valise: '#2fa564',
  afaire: '#0e9ea8',
  change: '#e9a21b',
  heure: '#5b6bdf',
  traduire: '#2f9fe0',
  vol: '#3b82f6',
  lit: '#8b5cf6',
  info: '#4f8cff',
  boite: '#ec6a3c',
  partage: '#14a37f',
  personnes: '#e0568f',
  budget: '#3a9d5d',
  rentrer: '#d8683a',
  besoin: '#2a9d8f',
  position: '#3b82f6',
  tenue: '#9b5de5',
  sac: '#c9862b',
  reglages: '#8e8e93',
  controle: '#2f9a6a',
  sauvegarde: '#4a7fd6',
  lieu: '#e0534a',
  trajet: '#d98324',
  recherche: '#8e8e93',
  rythme: '#e0568f',
  apparence: '#6366f1',
  compteur: '#d8683a',
  dossier: '#8e8e93',
  crayon: '#8e8e93',
  'cat-incontournables': '#e8a317',
  'cat-culture': '#b07a4a',
  'cat-nature': '#2fa564',
  'cat-plages': '#2f9fe0',
  'cat-promenades': '#6f9a3a',
  'cat-sport': '#ef5b4c',
  'cat-nourriture': '#e0782a',
  'cat-nocturne': '#7b61d6',
  'cat-marches': '#d9568a',
  'cat-bien-etre': '#14a3a0',
  'cat-spots': '#4f8cff',
  'cat-famille': '#a259f0',
  'cat-cannabis': '#3f8f4a',
  'meteo-soleil': '#ff9f0a',
  'meteo-nuageux': '#8e8e93',
  'meteo-brouillard': '#8e8e93',
  'meteo-pluie': '#0a84ff',
  'meteo-orage': '#5e5ce6',
  'meteo-neige': '#64d2ff',
};

export function Picto(props: { nom: NomPicto; taille?: number }) {
  const t = props.taille ?? 24;
  return (
    <svg class="picto" viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      {GLYPHES[props.nom]}
    </svg>
  );
}

// Un carré arrondi comme une icône d'iPhone ; « petite » pour les lignes de liste (comme les Réglages d'iOS)
export function IconeApp(props: { nom: NomPicto; petite?: boolean }) {
  return (
    <span class={`icone-app${props.petite ? ' petite' : ''}`} style={`--teinte:${TEINTES[props.nom]}`} aria-hidden="true">
      <Picto nom={props.nom} taille={props.petite ? 18 : 30} />
    </span>
  );
}
