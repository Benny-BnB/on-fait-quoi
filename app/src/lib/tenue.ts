// L'outil « Tenue » : d'après le temps du jour et le programme, choisit dans la valise (liste « À emporter ») de quoi s'habiller.
// Ce sont des suggestions de bon sens (repères de confort courants), jamais des règles : le choix reste à la personne.
// L'app ne propose que des affaires qu'elle reconnaît dans la valise ; ce qui manque est dit, pas inventé.

import type { Donnees, Lieu } from '../data/types.ts';
import type { Conditions } from './conditions.ts';
import { elementsDuJour, periodeEffective } from './creneaux.ts';
import type { CreneauImpose } from './planning.ts';
import { normaliserTexte } from './texte.ts';
import { affairesPourRole, meilleureAffaire, valiseReconnue } from './valise.ts';
import type { Affaire, Role } from './valise.ts';

// ---------- Ce que le programme du jour demande ----------

export type ContexteJour = {
  plage: boolean; // un lieu de plage ou d'île est prévu
  marche: boolean; // sport, nature ou randonnée : de la marche
  nature: boolean; // nature ou promenade (insectes, terrain)
  soiree: boolean; // quelque chose est prévu le soir
  vol: boolean; // un vol part ce jour-là
  periodes: number; // nombre de moments de la journée occupés (matin, midi, après-midi, soir)
  couvrants: { lieu: string; texte: string }[]; // lieux dont la fiche demande une tenue qui couvre épaules ou genoux
};

export const CONTEXTE_VIDE: ContexteJour = { plage: false, marche: false, nature: false, soiree: false, vol: false, periodes: 0, couvrants: [] };

// « épaules et genoux couverts », « tenue modeste », « pantalon long »… dans le texte (sourcé) de la fiche du lieu
const MOTIF_COUVRANT = /(epaule|genou|couvert|couvrant|modeste|pudique|manches longues|pantalon long|jupe longue)/;

export function contexteDuJour(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[]): ContexteJour {
  const c: ContexteJour = { ...CONTEXTE_VIDE, couvrants: [] };
  const periodes = new Set<string>();
  for (const e of elementsDuJour(d, jour, imposes)) {
    if ('impose' in e) {
      if (e.impose.type === 'vol-depart' && !e.impose.secondaire) c.vol = true;
      continue;
    }
    const cr = e.libre;
    if (cr.statut === 'fait' || cr.statut === 'annule') continue;
    const p = periodeEffective(cr);
    if (p !== '') periodes.add(p === 'midi' ? 'matin' : p === 'nuit' ? 'soir' : p);
    if (p === 'soir' || p === 'nuit') c.soiree = true;
    const lieu = cr.lieuId !== '' ? lieux.find((l) => l.id === cr.lieuId) : undefined;
    if (!lieu) continue;
    if (lieu.categories.includes('plages')) c.plage = true;
    if (lieu.categories.some((x) => x === 'sport' || x === 'nature' || x === 'promenades')) c.marche = true;
    if (lieu.categories.some((x) => x === 'nature' || x === 'promenades')) c.nature = true;
    if (lieu.tenue && MOTIF_COUVRANT.test(normaliserTexte(lieu.tenue.texte))) c.couvrants.push({ lieu: lieu.nom, texte: lieu.tenue.texte });
  }
  c.periodes = periodes.size;
  return c;
}

// ---------- La tenue ----------

export type Quand = 'journee' | 'soir' | 'au-cas-ou';
export type PieceTenue = { role: Role; etiquette: string; choix: Affaire; quand: Quand; pourquoi: string };
export type ManqueTenue = { role: Role; etiquette: string; pourquoi: string; important: boolean };
export type Tenue = {
  etat: 'ok' | 'valise-vide' | 'rien-reconnu';
  pieces: PieceTenue[];
  manques: ManqueTenue[];
  notes: string[]; // consignes des fiches de lieux (avec leur nom) et rappels
};

// 0 très léger, 1 léger, 2 mi-saison, 3 chaud : la chaleur de vêtement qui convient à une température ressentie
export function chaleurCible(t: number): 0 | 1 | 2 | 3 {
  if (t >= 30) return 0;
  if (t >= 24) return 1;
  if (t >= 17) return 2;
  return 3;
}

const NOM_CHALEUR = ['très léger', 'léger', 'de mi-saison', 'chaud'] as const;

const degres = (c: Conditions, t: number): string => (c.source === 'horaire' ? `${t}° ressentis` : `environ ${t}°`);

export function composerTenue(c: Conditions, affaires: Affaire[], ctx: ContexteJour): Tenue {
  if (affaires.length === 0) return { etat: 'valise-vide', pieces: [], manques: [], notes: [] };
  if (!valiseReconnue(affaires)) return { etat: 'rien-reconnu', pieces: [], manques: [], notes: [] };

  const pieces: PieceTenue[] = [];
  const manques: ManqueTenue[] = [];
  const notes: string[] = [];
  const cible = chaleurCible(c.journee);
  const couvre = ctx.couvrants.length > 0;
  const ajouter = (role: Role, etiquette: string, choix: Affaire | null, quand: Quand, pourquoi: string, important = true, manquePourquoi = pourquoi) => {
    if (choix) pieces.push({ role, etiquette, choix, quand, pourquoi });
    else manques.push({ role, etiquette, pourquoi: manquePourquoi, important });
  };

  // Haut et bas (ou une robe). Quand un lieu demande d'avoir épaules et genoux couverts : pas de débardeur, pas de short.
  const pourquoiChaleur = `${degres(c, c.journee)} dans la journée : ${NOM_CHALEUR[cible]}.`;
  let haut = meilleureAffaire(affaires, 'haut', cible, couvre ? (a) => (a.roles.haut ?? 0) < 1 : undefined);
  let bas = meilleureAffaire(affaires, 'bas', cible, couvre ? (a) => (a.roles.bas ?? 0) < 2 : undefined);
  let basTropCourt = false;
  if (!bas && couvre) {
    bas = meilleureAffaire(affaires, 'bas', cible);
    basTropCourt = bas !== null;
  }
  if (!haut && couvre) haut = meilleureAffaire(affaires, 'haut', cible);
  const robe = meilleureAffaire(affaires, 'robe', cible);
  if (!haut && !bas && robe) {
    ajouter('robe', 'Robe', robe, 'journee', pourquoiChaleur);
  } else {
    ajouter('haut', 'Haut', haut, 'journee', pourquoiChaleur, true, 'Aucun haut (t-shirt, chemise…) reconnu dans ta valise.');
    ajouter('bas', 'Bas', bas, 'journee', basTropCourt ? `${pourquoiChaleur} Attention : pas de bas qui couvre les genoux dans ta valise.` : pourquoiChaleur, true, 'Aucun bas (short, pantalon, jupe…) reconnu dans ta valise.');
  }

  // Chaussures : de la marche = fermées si possible ; sous la pluie, pas de tongs ni de claquettes
  const voulues = ctx.marche ? 2 : cible <= 1 ? 1 : 2;
  const sansTongs = c.pluie === 'probable' || ctx.marche ? (a: Affaire) => a.roles.chaussures === 0 && affairesPourRole(affaires, 'chaussures').some((b) => (b.roles.chaussures ?? 0) > 0) : undefined;
  const raisonChaussures = ctx.marche ? 'De la marche est prévue : des chaussures qui tiennent bien le pied.' : c.pluie === 'probable' ? 'De la pluie est probable : évite les tongs et les claquettes.' : 'Pour la journée.';
  ajouter('chaussures', 'Chaussures', meilleureAffaire(affaires, 'chaussures', voulues, sansTongs), 'journee', raisonChaussures, true, 'Aucune chaussure reconnue dans ta valise.');

  // Une couche pour le soir ou le matin frais, ou pour l'avion
  const froidSoir = c.soir !== null && c.soir < 22;
  const froidMatin = c.matin !== null && c.matin < 20;
  if (froidSoir || froidMatin || ctx.vol) {
    const t = Math.min(c.soir ?? 99, c.matin ?? 99, 99);
    const chaleurCouche = t < 17 ? 3 : 1;
    const raison = ctx.vol && !froidSoir && !froidMatin ? "Jour de vol : il fait souvent frais dans l'avion." : `Il fera ${degres(c, t)} ${froidSoir ? 'le soir' : 'le matin'}.`;
    ajouter('couche', 'Couche chaude', meilleureAffaire(affaires, 'couche', chaleurCouche), froidSoir ? 'soir' : 'au-cas-ou', raison, true, `${raison} Aucune veste ni aucun pull reconnu dans ta valise.`);
  }

  // Pluie
  if (c.pluie !== 'non') {
    const probable = c.pluie === 'probable';
    ajouter('pluie', 'Pluie', meilleureAffaire(affaires, 'pluie', 1), probable ? 'journee' : 'au-cas-ou', probable ? 'De la pluie est probable.' : 'De la pluie est possible : au cas où.', probable, 'Rien reconnu dans ta valise contre la pluie (imperméable, k-way, poncho, parapluie).');
  }

  // Soleil : indice UV élevé, ou forte chaleur quand l'indice n'est pas connu, ou plage
  const soleil = (c.uvMax !== null && c.uvMax >= 6) || (c.uvMax === null && c.journee >= 28) || ctx.plage;
  if (soleil) {
    const pourquoiSoleil = c.uvMax !== null && c.uvMax >= 6 ? `Indice UV jusqu'à ${Math.round(c.uvMax)}.` : ctx.plage ? 'Une plage est prévue.' : 'Forte chaleur.';
    ajouter('tete', 'Casquette ou chapeau', meilleureAffaire(affaires, 'tete', 1), 'journee', pourquoiSoleil, false, pourquoiSoleil);
    ajouter('lunettes', 'Lunettes de soleil', meilleureAffaire(affaires, 'lunettes', 1), 'journee', pourquoiSoleil, false, pourquoiSoleil);
    ajouter('creme', 'Crème solaire', meilleureAffaire(affaires, 'creme', 1), 'journee', pourquoiSoleil, false, pourquoiSoleil);
  }

  // Plage
  if (ctx.plage) {
    ajouter('maillot', 'Maillot de bain', meilleureAffaire(affaires, 'maillot', 1), 'journee', 'Une plage ou une île est prévue.', false);
    ajouter('serviette', 'Serviette', meilleureAffaire(affaires, 'serviette', 1), 'journee', 'Une plage ou une île est prévue.', false);
  }

  // Lieux qui demandent de couvrir épaules ou genoux : la consigne vient de la fiche du lieu (avec sa source)
  if (couvre) {
    ajouter('couvrant', 'Foulard ou paréo', meilleureAffaire(affaires, 'couvrant', 1), 'au-cas-ou', 'Pour couvrir épaules ou genoux à l\'entrée.', false);
    for (const x of ctx.couvrants) notes.push(`${x.lieu} : ${x.texte}`);
  }
  return { etat: 'ok', pieces, manques, notes };
}
