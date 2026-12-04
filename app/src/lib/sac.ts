// L'outil « Que prendre ? » : ce qu'il faut glisser dans le sac pour la journée, d'après le programme (lieux, vols, trains) et le temps.
// Chaque objet dit pourquoi il est proposé. Quand la liste « À emporter » est reconnue, on indique aussi si l'objet est dans la valise.
// Les consignes propres à un lieu (tenue, réservation) viennent des fiches, avec leur source ; le reste est du bon sens (repères, pas des règles).

import type { Donnees, Lieu } from '../data/types.ts';
import { aPrendreLe } from './apprendre.ts';
import type { Conditions } from './conditions.ts';
import type { CreneauImpose } from './planning.ts';
import type { ContexteJour } from './tenue.ts';
import { affairesPourRole, valiseReconnue } from './valise.ts';
import type { Affaire, Role } from './valise.ts';

export type EtatValise = { statut: 'oui'; titre: string } | { statut: 'non' };
export type ElementSac = { cle: string; texte: string; pourquoi: string; valise?: EtatValise };
export type Sac = {
  resume: string;
  dansLeSac: ElementSac[];
  avantDeSortir: ElementSac[];
  consignes: string[]; // consignes de tenue des fiches de lieux (avec le nom du lieu)
  valiseConnue: boolean; // la valise a été lue : les indications « dans ta valise » sont fiables
};

function etatDansLaValise(affaires: Affaire[], role: Role): EtatValise {
  const trouvees = affairesPourRole(affaires, role);
  return trouvees.length > 0 ? { statut: 'oui', titre: trouvees[0]?.titre ?? '' } : { statut: 'non' };
}

const pluriel = (n: number, un: string, plusieurs: string): string => `${n} ${n > 1 ? plusieurs : un}`;

function resumeDuJour(ctx: ContexteJour, c: Conditions | null): string {
  const prevus: string[] = [];
  if (ctx.vol) prevus.push('un vol');
  if (ctx.plage) prevus.push('la plage');
  if (ctx.marche) prevus.push('de la marche');
  if (ctx.soiree) prevus.push('une soirée');
  const programme = ctx.periodes === 0 && !ctx.vol ? 'Rien de prévu ce jour : voici les bases.' : `${pluriel(ctx.periodes, 'moment prévu', 'moments prévus')}${prevus.length > 0 ? ` (${prevus.join(', ')})` : ''}.`;
  return c ? `${programme} Météo : ${c.resume}.` : programme;
}

export function queFairePrendre(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[], c: Conditions | null, affaires: Affaire[], ctx: ContexteJour): Sac {
  const valiseConnue = valiseReconnue(affaires);
  const sac: ElementSac[] = [];
  const avant: ElementSac[] = [];
  const ajouter = (liste: ElementSac[], cle: string, texte: string, pourquoi: string, role?: Role) => {
    if (liste.some((x) => x.cle === cle)) return;
    const el: ElementSac = { cle, texte, pourquoi };
    if (role && valiseConnue) el.valise = etatDansLaValise(affaires, role);
    liste.push(el);
  };

  // L'eau s'achète sur place : on n'en cherche pas dans la valise, sauf une gourde si elle y est
  const ajouterEau = (pourquoi: string) => {
    ajouter(sac, 'eau', 'Eau', pourquoi);
    const gourde = affairesPourRole(affaires, 'gourde')[0];
    const el = sac.find((x) => x.cle === 'eau');
    if (el && gourde) el.valise = { statut: 'oui', titre: gourde.titre };
  };

  // Les rappels issus des lieux, vols et trains du jour (papiers, billet de train, espèces, réservations)
  for (const x of aPrendreLe(d, jour, imposes, lieux)) {
    if (x.cle === 'papiers') ajouter(sac, 'papiers', 'Passeport et carte d\'embarquement', 'Un vol part ce jour-là (garde-les aussi hors ligne).', 'passeport');
    else if (x.cle === 'train') ajouter(sac, 'train', 'Billet de train', 'Un train est prévu (dans l\'appli, hors ligne si possible).');
    else if (x.cle === 'especes') ajouter(sac, 'especes', x.texte.replace(/ \(.*\)$/, ''), 'Un prix est annoncé dans cette monnaie.');
    else if (x.cle.startsWith('resa:')) ajouter(avant, x.cle, x.texte, 'La fiche du lieu dit qu\'une réservation est nécessaire.');
  }

  const longue = ctx.periodes >= 3 || ctx.vol;
  ajouter(sac, 'batterie', 'Téléphone chargé et batterie externe', longue ? (ctx.vol ? 'Jour de vol.' : `Journée longue : ${ctx.periodes} moments prévus.`) : 'Pour la carte, les billets et les photos.', 'batterie');
  if (longue) ajouter(avant, 'recharge', 'Recharger le téléphone et la batterie externe', 'Avant de partir pour la journée.');

  if (c) {
    const chaud = c.journee >= 27;
    if (chaud || ctx.marche || ctx.plage) ajouterEau(chaud ? `Chaleur : ${c.journee}° dans la journée.` : ctx.plage ? 'Une plage est prévue.' : 'De la marche est prévue.');
    const soleil = (c.uvMax !== null && c.uvMax >= 6) || (c.uvMax === null && c.journee >= 28) || ctx.plage;
    if (soleil) ajouter(sac, 'creme', 'Crème solaire', c.uvMax !== null && c.uvMax >= 6 ? `Indice UV jusqu'à ${Math.round(c.uvMax)} : à remettre en cours de journée.` : 'Soleil et chaleur : à remettre en cours de journée.', 'creme');
    if (c.pluie !== 'non') ajouter(sac, 'pluie', 'Poncho, k-way ou parapluie', c.pluie === 'probable' ? 'De la pluie est probable.' : 'De la pluie est possible : au cas où.', 'pluie');
    const froid = (c.soir !== null && c.soir < 22) && (ctx.soiree || ctx.periodes >= 3);
    if (froid || ctx.vol) ajouter(sac, 'couche', 'Une couche chaude (veste, pull)', ctx.vol && !froid ? "Il fait souvent frais dans l'avion." : `Le soir, environ ${c.soir ?? c.journee}° : tu seras dehors à ce moment-là.`, 'couche');
  } else if (ctx.marche || ctx.plage) {
    ajouterEau(ctx.plage ? 'Une plage est prévue.' : 'De la marche est prévue.');
  }
  if (ctx.plage) {
    ajouter(sac, 'maillot', 'Maillot de bain', 'Une plage ou une île est prévue.', 'maillot');
    ajouter(sac, 'serviette', 'Serviette', 'Une plage ou une île est prévue.', 'serviette');
  }
  if (ctx.nature) ajouter(sac, 'repulsif', 'Anti-moustiques', 'Un lieu de nature ou de promenade est prévu.', 'repulsif');
  if (ctx.couvrants.length > 0) ajouter(sac, 'couvrant', 'Foulard ou paréo', 'Pour couvrir épaules ou genoux à l\'entrée (voir les consignes ci-dessous).', 'couvrant');

  return { resume: resumeDuJour(ctx, c), dansLeSac: sac, avantDeSortir: avant, consignes: ctx.couvrants.map((x) => `${x.lieu} : ${x.texte}`), valiseConnue };
}
