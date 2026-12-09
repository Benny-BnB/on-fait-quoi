import type { IdContenu } from '../lib/accueil.ts';
import type { NomPicto } from './Pictos.tsx';

// Le picto de chaque contenu de l'accueil (un Record : si un contenu s'ajoute, le compilateur oblige à lui en donner un)
export const PICTO_DE: Record<IdContenu, NomPicto> = {
  programme: 'programme',
  idees: 'idees',
  chat: 'chat',
  ajouter: 'boite',
  rentrer: 'rentrer',
  besoin: 'besoin',
  position: 'position',
  tenue: 'tenue',
  sac: 'sac',
  valise: 'valise',
  afaire: 'afaire',
  change: 'change',
  traduire: 'traduire',
  vols: 'vol',
  logements: 'lit',
  infos: 'info',
  partager: 'partage',
  personnes: 'personnes',
  budget: 'budget',
  controle: 'controle',
  plus: 'reglages',
  horloge: 'heure',
  maintenant: 'rythme',
  compteurs: 'compteur',
  heures: 'heure',
  recherche: 'recherche',
};
