// Ce que Claude apprend du voyage quand on lui pose une question : la date et l'heure, l'étape du moment, les étapes, les vols, les logements
// et le programme des trois prochains jours. Rien d'autre : ni références de réservation, ni numéros de téléphone, ni adresses exactes,
// ni notes, ni prénoms. Le tout part chez Anthropic avec la question, seulement si le réglage « Donner mon programme à Claude » est activé.

import type { Donnees, Lieu } from '../data/types.ts';
import { creneauxImposes, plageJours } from './planning.ts';
import { planDuJourTexte } from './planTexte.ts';
import { ajouterJours, etapesTriees, jourSemaine } from './sejour.ts';
import { formatDateIso, formatHeureDansFuseau, fuseauValide } from './temps.ts';
import { etapeDuJour } from './villes.ts';

const MAX_ETAPES = 15;
const MAX_VOLS = 20;
const MAX_LOGEMENTS = 25;
const JOURS_DE_PROGRAMME = 3;
const MAX_CARACTERES = 7000;

const propre = (t: string): string => t.replace(/\s+/g, ' ').trim();
const jourLisible = (iso: string): string => `${jourSemaine(iso)} ${formatDateIso(iso)}`;

export function contexteVoyage(d: Donnees, lieux: Lieu[], aujourdhui: string, maintenantMs: number, fuseauTelephone: string): string {
  const lignes: string[] = [];
  const etapeIci = etapeDuJour(aujourdhui, d.etapes);
  const fuseau = etapeIci && fuseauValide(etapeIci.fuseau) ? etapeIci.fuseau : fuseauTelephone;

  lignes.push(`Date et heure : ${jourLisible(aujourdhui)}, ${formatHeureDansFuseau(maintenantMs, fuseau)} (heure de ${fuseau}).`);
  if (etapeIci) lignes.push(`Étape du moment : ${propre(etapeIci.nom)}${etapeIci.pays !== '' ? ` (${propre(etapeIci.pays)})` : ''}, du ${formatDateIso(etapeIci.debut)} au ${formatDateIso(etapeIci.fin)}. Devise : ${etapeIci.devise}.`);
  else lignes.push('Étape du moment : aucune étape prévue aujourd\'hui dans le programme.');

  const etapes = etapesTriees(d.etapes).slice(0, MAX_ETAPES);
  if (etapes.length > 0) {
    lignes.push('', 'Étapes du voyage :');
    for (const e of etapes) lignes.push(`- ${propre(e.nom)}${e.pays !== '' ? ` (${propre(e.pays)})` : ''} : du ${formatDateIso(e.debut)} au ${formatDateIso(e.fin)}`);
  }

  const vols = d.vols
    .filter((v) => v.statut !== 'annule')
    .sort((a, b) => `${a.depart.date}${a.depart.heure}`.localeCompare(`${b.depart.date}${b.depart.heure}`))
    .slice(0, MAX_VOLS);
  if (vols.length > 0) {
    lignes.push('', 'Vols (heures locales des aéroports) :');
    for (const v of vols) {
      const nom = propre(`${v.compagnie} ${v.numero}`);
      lignes.push(`- ${nom !== '' ? `${nom} : ` : ''}${v.depart.code} ${formatDateIso(v.depart.date)} ${v.depart.heure} → ${v.arrivee.code} ${formatDateIso(v.arrivee.date)} ${v.arrivee.heure}`);
    }
  }

  const logements = [...d.logements].sort((a, b) => a.arrivee.date.localeCompare(b.arrivee.date)).slice(0, MAX_LOGEMENTS);
  if (logements.length > 0) {
    lignes.push('', 'Logements :');
    for (const l of logements) {
      const etape = d.etapes.find((e) => e.id === l.etapeId);
      lignes.push(`- ${propre(l.nom) || 'Logement'}${etape ? ` (${propre(etape.nom)})` : ''} : du ${formatDateIso(l.arrivee.date)} au ${formatDateIso(l.depart.date)}`);
    }
  }

  const imposes = creneauxImposes(d);
  const jours = plageJours(d, imposes);
  const jourDeProgramme: string[] = [];
  for (let i = 0; i < JOURS_DE_PROGRAMME; i++) jourDeProgramme.push(ajouterJours(aujourdhui, i));
  const plans = jourDeProgramme.filter((j) => jours.includes(j)).map((j) => planDuJourTexte(d, j, imposes, lieux, jours, fuseau));
  if (plans.length > 0) lignes.push('', 'Programme des prochains jours :', ...plans);

  const texte = lignes.join('\n');
  return texte.length <= MAX_CARACTERES ? texte : `${texte.slice(0, MAX_CARACTERES)}\n[…]`;
}

// Quand le réglage est coupé, Claude ne reçoit que la date et l'heure du téléphone : pas de lieu, pas de programme
export function contexteMinimal(aujourdhui: string, maintenantMs: number, fuseauTelephone: string): string {
  return `Date et heure : ${jourLisible(aujourdhui)}, ${formatHeureDansFuseau(maintenantMs, fuseauTelephone)} (heure de ${fuseauTelephone}). Le programme du voyage n'est pas communiqué.`;
}
