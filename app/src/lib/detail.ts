// Vue « Détail » d'une journée : tout ce qui rythme la journée, calculé à rebours à partir de ce qui est fixé
// (vols, trajets, événements, créneaux) : réveil, douche, petit-déjeuner, départs, repas, retour, coucher.
// Ce sont des SUGGESTIONS calculées (réglables dans Rythme), pas des faits : les durées de trajet sont des estimations.

import type { Donnees, Lieu, Periode } from '../data/types.ts';
import { dureeCreneauMin, elementsDuJour, zoneDuJour } from './creneaux.ts';
import { estimerDuree, libelleEstimation } from './estimation.ts';
import { pointDeDepart, type Point } from './lieux.ts';
import { HEURE_PERIODE } from './periodes.ts';
import type { CreneauImpose } from './planning.ts';
import { ajouterJours } from './sejour.ts';
import { momentsVides } from './suggestion.ts';
import { leverCoucherSoleil } from './soleil.ts';
import { formatHeureDansFuseau, instantLocal } from './temps.ts';
import { lienCreneauHash, lienSourceHash } from './liens.ts';

export type TypeLigneDetail = 'reveil' | 'douche' | 'petit-dejeuner' | 'trajet' | 'moment' | 'repas' | 'soleil' | 'retour' | 'coucher' | 'conflit';
export type LigneDetail = {
  cle: string;
  instant: number; // instant exact (ms) : sert à ranger les lignes, même quand la journée traverse plusieurs fuseaux ; Infinity = sans heure
  heure: string; // heure à afficher : l'heure locale du lieu de la ligne (« — » sans heure)
  minutes: number; // minutes depuis minuit dans le fuseau de départ de la journée ; peut dépasser 1 440 après minuit
  type: TypeLigneDetail;
  titre: string;
  detail: string;
  estime: boolean; // vrai = suggestion ou estimation calculée, pas une donnée saisie
  href: string; // écran où ouvrir l'élément, '' si aucun
  vide?: Periode; // un repas manquant : le moment libre où proposer une idée
};

const MARGE_MIN = 10; // marge avant de partir
const SOMMEIL_MIN = 480; // 8 h de sommeil
const LEVER_DEFAUT = '08:00';
const LEVER_CHILL = '09:30';

export const enMinutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export function heureMinutes(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

type LigneBrute = Omit<LigneDetail, 'instant' | 'heure'> & Partial<Pick<LigneDetail, 'instant' | 'heure'>>;
type Piece = { instant?: number; heure?: string; cle: string; minutes: number; fin: number; titre: string; detail: string; href: string; point: Point | null; repas: boolean; apresEffort: boolean; approximatif: boolean; arrivee: boolean };

const RE_REPAS = /d[ée]jeuner|d[îi]ner|brunch|repas|restaurant|souper/i;

// Le fuseau dans lequel on lit la journée : celui de l'étape ; sans étape (jour de vol), celui du premier élément imposé ; sinon celui du téléphone
function zoneDeLaJour(d: Donnees, jour: string, imposes: CreneauImpose[], fuseauDefaut: string): string {
  // Le fuseau du premier élément imposé de la journée (là où l'on se réveille) ; sans élément imposé, celui de l'étape
  const premier = imposes
    .filter((c) => c.jour === jour && c.debutMs !== null && c.fuseau !== '' && !c.secondaire && c.type !== 'logement-arrivee')
    .sort((a, b) => (a.debutMs ?? 0) - (b.debutMs ?? 0))[0];
  if (premier) return premier.fuseau;
  const zone = zoneDuJour(jour, d.etapes, '');
  return zone !== '' ? zone : fuseauDefaut;
}

function pieces(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[], zone: string): { liste: Piece[]; sansHeure: LigneBrute[] } {
  const liste: Piece[] = [];
  const sansHeure: LigneBrute[] = [];
  const minuit = instantLocal(jour, '00:00', zone);
  const minutesDe = (ms: number): number => Math.round((ms - minuit) / 60000);
  for (const e of elementsDuJour(d, jour, imposes)) {
    if ('impose' in e) {
      const c = e.impose;
      if (c.type === 'logement-arrivee') continue;
      if (c.debutMs === null || Number.isNaN(minuit)) {
        sansHeure.push({ cle: c.cle, minutes: 99999, instant: Infinity, heure: '—', type: 'trajet', titre: c.titre, detail: 'Heure à définir', estime: false, href: lienSourceHash(c.genre, c.id) });
        continue;
      }
      const m = minutesDe(c.debutMs);
      const arrivee = c.type === 'vol-arrivee';
      if (c.type === 'vol-depart' && !c.secondaire) {
        const vol = d.vols.find((v) => v.id === c.id);
        if (vol) {
          const limite = m - d.reglages.delaiAeroportMin[vol.portee];
          const instantLimite = c.debutMs - d.reglages.delaiAeroportMin[vol.portee] * 60000;
          liste.push({ cle: `${c.cle}:aeroport`, instant: instantLimite, heure: formatHeureDansFuseau(instantLimite, c.fuseau), minutes: limite, fin: limite + 5, titre: `Être à l'aéroport (${c.zone})`, detail: `${d.reglages.delaiAeroportMin[vol.portee]} min avant le décollage`, href: '', point: null, repas: false, apresEffort: false, approximatif: false, arrivee: false });
        }
      }
      liste.push({ cle: c.cle, instant: c.debutMs, heure: formatHeureDansFuseau(c.debutMs, c.fuseau), minutes: m, fin: m + (c.dureeMin ?? 20), titre: c.titre, detail: [c.details[0] ?? ''].filter((x) => x !== '').join(' · '), href: lienSourceHash(c.genre, c.id), point: null, repas: false, apresEffort: false, approximatif: false, arrivee });
      continue;
    }
    const c = e.libre;
    if (c.statut === 'fait' || c.statut === 'annule') continue;
    const precis = c.debut !== '';
    const heure = precis ? c.debut : c.periode !== '' ? HEURE_PERIODE[c.periode] : '';
    if (heure === '') continue;
    const lieu = c.lieuId !== '' ? lieux.find((x) => x.id === c.lieuId) : undefined;
    const repas = (lieu?.categories.includes('nourriture') ?? false) || RE_REPAS.test(c.titre);
    const debut = enMinutes(heure);
    const duree = dureeCreneauMin(c) ?? lieu?.duree?.maxMin ?? (repas ? 75 : 90);
    liste.push({
      cle: `creneau:${c.id}`, minutes: debut, fin: c.fin !== '' ? enMinutes(c.fin) : debut + duree, titre: c.titre, detail: c.note, href: lienCreneauHash(c.id),
      point: lieu?.gps ?? null, repas, apresEffort: (lieu?.categories.some((x) => x === 'plages' || x === 'sport') ?? false), approximatif: !precis, arrivee: false,
    });
  }
  return { liste: liste.sort((a, b) => a.minutes - b.minutes), sansHeure };
}

type Resultat = { lignes: LigneDetail[]; reveil: number | null; zone: string; minuit: number };

function construire(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[], fuseauDefaut: string): Resultat {
  const zone = zoneDeLaJour(d, jour, imposes, fuseauDefaut);
  const rythme = d.reglages.rythme;
  const chill = rythme.joursChill.includes(jour);
  const prep = rythme.preparation;
  const base = pointDeDepart(d, jour)?.point ?? null;
  const { liste: ps, sansHeure } = pieces(d, jour, imposes, lieux, zone);
  const lignes: LigneBrute[] = [...sansHeure];
  const minuit = instantLocal(jour, '00:00', zone);
  // Une journée qui traverse un fuseau (vol long-courrier) : pas de repas, de soleil ni de retour calculés pour l'autre bout
  const changeDeFuseau = imposes.some((c) => c.jour === jour && !c.secondaire && c.debutMs !== null && c.fuseau !== '' && c.fuseau !== zone && c.type !== 'logement-arrivee');

  // Les moments, avec le trajet estimé entre deux lieux dont on connaît la position
  let precedent: { point: Point | null; fin: number } = { point: base, fin: -Infinity };
  let premierDepart: number | null = null;
  for (const p of ps) {
    let depart = p.minutes;
    if (p.point && precedent.point) {
      const est = estimerDuree(precedent.point, p.point, 'taxi');
      if (est) {
        depart = p.minutes - est.maxMin;
        lignes.push({ cle: `trajet:${p.cle}`, minutes: depart, type: 'trajet', titre: `Partir pour ${p.titre}`, detail: `${libelleEstimation(est)} · départ calé sur le haut de la fourchette`, estime: true, href: '', });
        if (depart < precedent.fin) lignes.push({ cle: `conflit:${p.cle}`, minutes: depart, type: 'conflit', titre: 'Trop juste', detail: `Le moment précédent finit vers ${heureMinutes(precedent.fin)} : il faut partir avant.`, estime: true, href: '' });
      }
    }
    if (premierDepart === null && !p.arrivee) premierDepart = depart;
    lignes.push({ cle: p.cle, instant: p.instant, heure: p.heure, minutes: p.minutes, type: p.repas ? 'repas' : 'moment', titre: p.titre, detail: [p.approximatif ? 'Heure indicative' : '', p.detail].filter((x) => x !== '').join(' · '), estime: p.approximatif, href: p.href });
    if (p.apresEffort) lignes.push({ cle: `douche-apres:${p.cle}`, minutes: p.fin + 10, type: 'douche', titre: 'Douche, se changer', detail: 'Après la plage ou le sport', estime: true, href: '' });
    precedent = { point: p.point, fin: p.fin };
  }

  // Réveil : l'heure de lever habituelle, ou plus tôt si le premier départ l'exige
  const leverDefaut = enMinutes(rythme.heureLever !== '' ? rythme.heureLever : LEVER_DEFAUT);
  const lever = chill ? Math.max(leverDefaut, enMinutes(LEVER_CHILL)) : leverDefaut;
  const totalPrep = prep.douche + prep.habillage + prep.petitDejeuner + MARGE_MIN;
  const besoin = premierDepart !== null ? premierDepart - totalPrep : Infinity;
  const reveil = Math.min(lever, besoin);
  const commenceParUneArrivee = ps[0]?.arrivee === true; // atterrissage de nuit : pas de réveil à calculer
  if (commenceParUneArrivee) {
    // rien : on arrive, on se repose
  } else if (reveil < 0) {
    lignes.push({ cle: 'reveil', minutes: 0, type: 'reveil', titre: 'Départ de nuit', detail: `Se lever vers ${heureMinutes(reveil)} (la veille au soir ou la nuit précédente)`, estime: true, href: '' });
  } else {
    const detailReveil = besoin < lever ? `Pour partir à ${heureMinutes(premierDepart ?? 0)}` : chill ? 'Journée chill : on prend son temps' : 'Heure de lever habituelle';
    lignes.push({ cle: 'reveil', minutes: reveil, type: 'reveil', titre: 'Réveil', detail: detailReveil, estime: true, href: '' });
    lignes.push({ cle: 'douche', minutes: reveil, type: 'douche', titre: 'Douche et habillage', detail: `${prep.douche + prep.habillage} min`, estime: true, href: '' });
    lignes.push({ cle: 'petit-dejeuner', minutes: reveil + prep.douche + prep.habillage, type: 'petit-dejeuner', titre: 'Petit-déjeuner', detail: `${prep.petitDejeuner} min`, estime: true, href: '' });
  }

  // Repas : si rien n'est prévu dans la plage du déjeuner ou du dîner, on place un repas là où la journée est libre
  const vides = momentsVides(d, jour);
  for (const r of changeDeFuseau ? [] : [{ nom: 'Déjeuner', debut: 12 * 60, fin: 14 * 60 + 30, cible: 12 * 60 + 30, duree: 60, periode: 'midi' as const }, { nom: 'Dîner', debut: 19 * 60, fin: 21 * 60 + 30, cible: 19 * 60 + 30, duree: 75, periode: 'soir' as const }]) {
    if (ps.some((p) => p.repas && p.minutes >= r.debut - 30 && p.minutes <= r.fin)) continue;
    let debut = r.cible;
    for (const p of ps) if (p.minutes < debut + r.duree && p.fin > debut) debut = p.fin;
    if (debut > r.fin) continue;
    lignes.push({ cle: `repas:${r.periode}`, minutes: debut, type: 'repas', titre: r.nom, detail: 'Rien de prévu', estime: true, href: '', vide: vides.includes(r.periode) ? r.periode : undefined });
  }

  // Soleil
  const point = base ?? ps.find((p) => p.point)?.point ?? null;
  if (point && !changeDeFuseau) {
    const s = leverCoucherSoleil(jour, point.lat, point.lng);
    if (s) {
      const l = enMinutes(formatHeureDansFuseau(s.leverMs, zone));
      const c = enMinutes(formatHeureDansFuseau(s.coucherMs, zone));
      lignes.push({ cle: 'soleil-lever', minutes: l, type: 'soleil', titre: 'Lever du soleil', detail: 'Calculé, à quelques minutes près', estime: true, href: '' });
      lignes.push({ cle: 'soleil-coucher', minutes: c, type: 'soleil', titre: 'Coucher du soleil', detail: 'Calculé, à quelques minutes près', estime: true, href: '' });
    }
  }

  // Retour au logement après le dernier moment dont on connaît le lieu
  const dernier = ps[ps.length - 1];
  if (dernier?.point && base && !changeDeFuseau) {
    const est = estimerDuree(dernier.point, base, 'taxi');
    if (est) lignes.push({ cle: 'retour', minutes: dernier.fin + est.maxMin, type: 'retour', titre: 'Retour au logement', detail: libelleEstimation(est), estime: true, href: '' });
  }
  const completes: LigneDetail[] = lignes.map((l) => ({ ...l, instant: l.instant ?? minuit + l.minutes * 60000, heure: l.heure ?? heureMinutes(l.minutes) }));
  return { lignes: completes, reveil: reveil < 0 || commenceParUneArrivee ? null : reveil, zone, minuit };
}

const ORDRE: Record<TypeLigneDetail, number> = { conflit: 0, reveil: 1, douche: 2, 'petit-dejeuner': 3, trajet: 4, soleil: 5, moment: 6, repas: 6, retour: 7, coucher: 8 };

// Le détail d'une journée, dans l'ordre des heures. Le coucher conseillé laisse 8 h de sommeil avant le réveil du lendemain.
export function detailDuJour(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[], jours: string[], fuseauDefaut = ''): LigneDetail[] {
  const { lignes, minuit } = construire(d, jour, imposes, lieux, fuseauDefaut);
  const lendemain = ajouterJours(jour, 1);
  if (jours.includes(lendemain)) {
    const suite = construire(d, lendemain, imposes, lieux, fuseauDefaut);
    if (suite.reveil !== null && !Number.isNaN(suite.minuit)) {
      const instant = suite.minuit + (suite.reveil - SOMMEIL_MIN) * 60000;
      lignes.push({
        cle: 'coucher', instant, heure: formatHeureDansFuseau(instant, suite.zone), minutes: Math.round((instant - minuit) / 60000), type: 'coucher', titre: 'Coucher conseillé',
        detail: `Pour 8 h de sommeil avant le réveil de ${heureMinutes(suite.reveil)}`, estime: true, href: '',
      });
    }
  }
  return lignes.sort((a, b) => (a.instant === b.instant ? ORDRE[a.type] - ORDRE[b.type] || a.cle.localeCompare(b.cle) : a.instant < b.instant ? -1 : 1));
}
