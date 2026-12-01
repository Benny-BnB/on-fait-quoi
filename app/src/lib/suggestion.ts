// Suggestions pour un moment libre : « Proposer » donne tout de suite UNE idée adaptée (lieu ouvert, proche, pour le groupe),
// « Autre idée » passe à la suivante, et l'envie du moment (calme, actif, gourmand, festif) ne sert qu'à réorienter après un refus.
// Les lieux refusés reviennent quand toute la liste a été parcourue. Rien n'est inventé : tout vient des fiches de la base,
// et ce qui n'a pas de source reste « à vérifier ».

import type { Categorie, Donnees, Humeur, Lieu, Periode } from '../data/types.ts';
import type { Proposition } from './lieux.ts';
import { demandeVide, fenetresVols, filtrerLieux, pointDeDepart } from './lieux.ts';
import { estPrincipal, periodeEffective, zoneDuJour } from './creneaux.ts';
import { jourDans, etapesDuJour } from './planning.ts';
import { idsPresentsLe, personnesDe } from './profils.ts';
import { etapesTriees } from './sejour.ts';
import { formatHeureDansFuseau, instantLocal } from './temps.ts';

export type Envie = Humeur | 'surprise';
export const PERIODES_SUGGESTION: Periode[] = ['matin', 'midi', 'apres-midi', 'soir'];

// Heure à laquelle on vérifie qu'un lieu est ouvert pour ce moment (un musée qui ouvre à 10:00 convient pour « le matin »)
export const HEURE_SUGGESTION: Record<'matin' | 'midi' | 'apres-midi' | 'soir', string> = { matin: '10:00', midi: '12:30', 'apres-midi': '15:00', soir: '19:00' };
// Durée au plus que peut tenir un moment : un lieu qui demande plus de temps ne lui convient pas
const DUREE_MAX_MIN: Record<'matin' | 'midi' | 'apres-midi' | 'soir', number> = { matin: 240, midi: 120, 'apres-midi': 270, soir: 180 };
const DUREE_MAX_CHILL_MIN = 150;

const ACTIVITES: Categorie[] = ['culture', 'nature', 'promenades', 'plages', 'famille', 'incontournables', 'sport', 'spots', 'bien-etre', 'marches'];
const ENVIE_ACTIVITE: Record<Humeur, Categorie[]> = {
  calme: ['nature', 'promenades', 'bien-etre', 'culture', 'plages'],
  actif: ['sport', 'nature', 'promenades', 'incontournables', 'famille', 'spots'],
  gourmand: ['nourriture', 'marches'],
  festif: ['nocturne', 'spots', 'marches'],
};

const estRepas = (p: Periode): boolean => p === 'midi' || p === 'soir';

// Les catégories de lieux adaptées à un moment : un repas à midi et le soir, une activité ailleurs ; une journée « chill » reste calme
export function categoriesPour(periode: Periode, envie: Humeur | null, chill: boolean): Categorie[] {
  if (estRepas(periode)) {
    if (envie === 'festif' && !chill) return periode === 'soir' ? ['nocturne', 'spots'] : ['nourriture'];
    if (envie === 'actif') return ['nourriture', 'marches'];
    return periode === 'soir' ? ['nourriture', 'nocturne'] : ['nourriture'];
  }
  if (chill) return ENVIE_ACTIVITE.calme;
  return envie !== null ? ENVIE_ACTIVITE[envie] : ACTIVITES;
}

// Les moments de la journée (matin, midi, après-midi, soir) sans rien de prévu et où l'on est libre :
// un moment qui tombe pendant un de mes vols (trajet vers l'aéroport compris) n'est pas proposé.
export function momentsVides(d: Donnees, jour: string): Periode[] {
  const couverts = new Set(d.creneaux.filter((c) => c.jour === jour && estPrincipal(c) && c.statut !== 'annule').map(periodeEffective));
  const zone = zoneDuJour(jour, d.etapes, '') || d.vols.find((v) => v.depart.date === jour)?.depart.fuseau || 'UTC';
  const fenetres = fenetresVols(d);
  return PERIODES_SUGGESTION.filter((p) => {
    if (couverts.has(p)) return false;
    const t = instantLocal(jour, HEURE_SUGGESTION[p as 'matin' | 'midi' | 'apres-midi' | 'soir'], zone);
    return Number.isNaN(t) || !fenetres.some((f) => t >= f.debutMs && t < f.finMs);
  });
}

// Le moment de la journée qui correspond à une heure « HH:MM »
export function periodeDeLHeure(hhmm: string): Periode {
  if (hhmm < '11:00') return 'matin';
  if (hhmm < '14:30') return 'midi';
  if (hhmm < '18:00') return 'apres-midi';
  return 'soir';
}

export type Moment = { jour: string; periode: Periode };

// Le prochain moment libre à proposer : aujourd'hui à partir de maintenant, sinon le premier moment libre du prochain jour du voyage
export function prochainMomentVide(d: Donnees, maintenantMs: number, jours: string[]): Moment | null {
  const zone = jours.length > 0 ? zoneDuJour(jours[0] ?? '', d.etapes, '') : '';
  const aujourdhui = jourDans(maintenantMs, zone !== '' ? zone : 'UTC');
  for (const jour of jours) {
    if (jour < aujourdhui) continue;
    let vides = momentsVides(d, jour);
    if (jour === aujourdhui) {
      const zoneJour = zoneDuJour(jour, d.etapes, zone);
      const heure = formatHeureDansFuseau(maintenantMs, zoneJour !== '' ? zoneJour : 'UTC');
      // Après 21:30, la soirée est finie : on propose la suite le lendemain
      const actuelle = heure >= '21:30' ? PERIODES_SUGGESTION.length : PERIODES_SUGGESTION.indexOf(periodeDeLHeure(heure));
      vides = vides.filter((p) => PERIODES_SUGGESTION.indexOf(p) >= actuelle);
    }
    const premier = vides[0];
    if (premier) return { jour, periode: premier };
  }
  return null;
}

// L'étape où l'on est ce jour-là (celle où l'on dort ce soir-là ; le dernier jour, celle que l'on quitte)
function etapeDuJour(d: Donnees, jour: string) {
  const etapes = etapesTriees(d.etapes);
  return etapes.find((e) => e.debut <= jour && jour < e.fin) ?? etapesDuJour(jour, d.etapes)[0];
}

export type OptionsSuggestion = { envie?: Humeur | null; chill?: boolean };

// Tous les lieux qui conviennent à ce moment, du plus adapté au moins adapté. Jamais un lieu fermé, déjà prévu ou déjà fait.
export function classerSuggestions(d: Donnees, lieux: Lieu[], jour: string, periode: Periode, options: OptionsSuggestion = {}): Proposition[] {
  const p = periode === 'nuit' ? 'soir' : periode;
  const chill = options.chill === true;
  const etape = etapeDuJour(d, jour);
  const personnes = personnesDe(d, [], idsPresentsLe(d, jour));
  const deja = new Set<string>([...d.creneaux.filter((c) => c.lieuId !== '' && c.statut !== 'annule').map((c) => c.lieuId), ...d.suiviLieux.filter((s) => s.fait).map((s) => s.lieuId)]);
  const demande = {
    ...demandeVide(),
    zone: etape?.nom ?? '',
    jour,
    debut: HEURE_SUGGESTION[p],
    periode,
    categories: categoriesPour(periode, options.envie ?? null, chill),
    dureeMax: chill ? Math.min(DUREE_MAX_MIN[p], DUREE_MAX_CHILL_MIN) : DUREE_MAX_MIN[p],
    seulementOuverts: true,
    depuis: pointDeDepart(d, jour)?.point ?? null,
    tri: chill ? ('distance' as const) : ('pertinence' as const),
    personnes,
    aEviter: d.reglages.aEviter,
    transports: d.reglages.transports,
    trajetLongKm: d.reglages.trajetLongKm,
  };
  const trouves = filtrerLieux(lieux, demande, d.suiviLieux, fenetresVols(d)).filter((x) => x.ouvert.etat !== 'non' && !deja.has(x.lieu.id));
  // Les lieux qui contredisent une contrainte du groupe passent après les autres (sans disparaître)
  const fort = (x: Proposition): number => (x.signalements.some((s) => s.fort) ? 1 : 0);
  return trouves.map((x, i) => ({ x, i })).sort((a, b) => fort(a.x) - fort(b.x) || a.i - b.i).map(({ x }) => x);
}

export type Tirage = { proposition: Proposition | null; recommence: boolean };

// Choisit la prochaine idée : la première de la liste qui n'a pas été refusée, ou une au hasard (« Surprends-moi »).
// Quand tout a été refusé, la liste recommence : les lieux refusés reviennent.
export function choisirProposition(classees: Proposition[], refuses: string[], hasard = false, aleatoire: () => number = Math.random): Tirage {
  if (classees.length === 0) return { proposition: null, recommence: false };
  let restantes = classees.filter((x) => !refuses.includes(x.lieu.id));
  const recommence = restantes.length === 0;
  if (recommence) restantes = classees;
  const choisie = hasard ? restantes[Math.min(restantes.length - 1, Math.floor(aleatoire() * restantes.length))] : restantes[0];
  return { proposition: choisie ?? null, recommence };
}

// Pourquoi cette idée : les raisons, en toutes lettres (jamais un avis)
export function raisonsDeLaProposition(x: Proposition, periode: Periode): string[] {
  const raisons: string[] = [];
  if (x.ouvert.etat === 'oui') raisons.push(`Ouvert à ce moment (${x.ouvert.detail})`);
  else raisons.push('Horaires à vérifier');
  if (x.distanceKm !== null) raisons.push(x.distanceKm < 1 ? 'À moins de 1 km du logement (à vol d\'oiseau)' : `À ${x.distanceKm.toFixed(1).replace('.', ',')} km du logement (à vol d'oiseau)`);
  if (x.souhait !== '') raisons.push(x.souhait === 'prioritaire' ? 'Dans tes envies prioritaires' : 'Dans tes envies');
  if (x.pourTous) raisons.push('Convient à un groupe mélangé');
  else if (x.affinites.length > 0) raisons.push('Plutôt adapté à une partie du groupe');
  if (x.lieu.duree) raisons.push(`Durée ${x.lieu.duree.minMin === x.lieu.duree.maxMin ? `${x.lieu.duree.minMin} min` : `${x.lieu.duree.minMin} à ${x.lieu.duree.maxMin} min`}`);
  void periode;
  return raisons;
}
