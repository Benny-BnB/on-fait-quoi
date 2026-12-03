// Import « par fusion » : on AJOUTE et on MET À JOUR élément par élément (même identifiant),
// sans jamais rien supprimer de ce qu'il y a dans le téléphone.
//
// Pourquoi : un import normal remplace des sections entières. Pour ajouter une personne ou une tâche
// sans perdre les cases cochées et les modifications faites depuis dans l'app, on fusionne.
//
// Règles :
// - un élément du fichier qui a le même identifiant qu'un élément du téléphone le remplace (même place) ;
// - un élément nouveau est ajouté à la fin ;
// - une tâche déjà cochée dans le téléphone reste cochée (la fusion ne décoche jamais) ;
// - pour « qui est là un jour donné », on AJOUTE les personnes du fichier à celles du téléphone ;
// - les vols, compteurs et réglages ne se fusionnent pas (import normal).

import type { Donnees, JourPlan, Tache } from '../data/types.ts';

type AvecId = { id: string };

function fusionnerListe<T extends AvecId>(actuels: T[], entrants: T[], fusionnerUn?: (ancien: T, nouveau: T) => T): T[] {
  const resultat = [...actuels];
  for (const e of entrants) {
    const place = resultat.findIndex((x) => x.id === e.id);
    if (place === -1) resultat.push(e);
    else resultat[place] = fusionnerUn ? fusionnerUn(resultat[place] as T, e) : e;
  }
  return resultat;
}

// Une tâche cochée dans le téléphone le reste, même si le fichier la présente comme à faire
function fusionnerTache(ancienne: Tache, entrante: Tache): Tache {
  if (!ancienne.fait) return entrante;
  return { ...entrante, fait: true, faitLe: ancienne.faitLe !== '' ? ancienne.faitLe : entrante.faitLe };
}

function fusionnerJours(actuels: JourPlan[], entrants: JourPlan[]): JourPlan[] {
  const resultat = actuels.map((j) => ({ ...j, participants: [...j.participants] }));
  for (const e of entrants) {
    const jour = resultat.find((x) => x.jour === e.jour);
    if (!jour) resultat.push({ jour: e.jour, participants: [...e.participants] });
    else for (const id of e.participants) if (!jour.participants.includes(id)) jour.participants.push(id);
  }
  return resultat.sort((a, b) => a.jour.localeCompare(b.jour));
}

// « actuel » est l'état déjà complet de l'app (ou des données de test complètes) ; le résultat est complet aussi.
export function fusionner(actuel: Donnees, fichier: Partial<Donnees>): Donnees {
  const base = actuel;
  return {
    ...base,
    etapes: fichier.etapes ? fusionnerListe(base.etapes, fichier.etapes) : base.etapes,
    logements: fichier.logements ? fusionnerListe(base.logements, fichier.logements) : base.logements,
    trajets: fichier.trajets ? fusionnerListe(base.trajets, fichier.trajets) : base.trajets,
    taches: fichier.taches ? fusionnerListe(base.taches, fichier.taches, fusionnerTache) : base.taches,
    personnes: fichier.personnes ? fusionnerListe(base.personnes, fichier.personnes) : base.personnes,
    groupes: fichier.groupes ? fusionnerListe(base.groupes, fichier.groupes) : base.groupes,
    creneaux: fichier.creneaux ? fusionnerListe(base.creneaux, fichier.creneaux) : base.creneaux,
    joursPlan: fichier.joursPlan ? fusionnerJours(base.joursPlan, fichier.joursPlan) : base.joursPlan,
    lieuxPerso: fichier.lieuxPerso ? fusionnerListe(base.lieuxPerso, fichier.lieuxPerso) : base.lieuxPerso,
    suiviLieux: fichier.suiviLieux
      ? [...base.suiviLieux.filter((s) => !fichier.suiviLieux?.some((e) => e.lieuId === s.lieuId)), ...fichier.suiviLieux]
      : base.suiviLieux,
    pratiquePerso: fichier.pratiquePerso ? fusionnerListe(base.pratiquePerso, fichier.pratiquePerso) : base.pratiquePerso,
    depenses: fichier.depenses ? fusionnerListe(base.depenses, fichier.depenses) : base.depenses,
  };
}

// Ce que la fusion changerait, section par section (pour le montrer avant d'importer)
export type LigneFusion = { cle: keyof Donnees; libelle: string; nouveaux: string[]; modifies: string[]; inchanges: number };

const SECTIONS_FUSION: { cle: keyof Donnees; libelle: string; nom: (x: never) => string }[] = [
  { cle: 'etapes', libelle: 'Étapes', nom: (x: { nom: string }) => x.nom },
  { cle: 'logements', libelle: 'Logements', nom: (x: { nom: string }) => x.nom },
  { cle: 'trajets', libelle: 'Trajets', nom: (x: { de: string; a: string }) => `${x.de} → ${x.a}` },
  { cle: 'taches', libelle: 'Tâches', nom: (x: { titre: string }) => x.titre },
  { cle: 'personnes', libelle: 'Personnes', nom: (x: { prenom: string }) => x.prenom },
  { cle: 'groupes', libelle: 'Groupes', nom: (x: { nom: string }) => x.nom },
  { cle: 'creneaux', libelle: 'Créneaux du planning', nom: (x: { titre: string; jour: string }) => `${x.titre} (${x.jour})` },
  { cle: 'lieuxPerso', libelle: 'Lieux ajoutés', nom: (x: { nom: string }) => x.nom },
  { cle: 'pratiquePerso', libelle: 'Fiches Pratique ajoutées', nom: (x: { titre: string }) => x.titre },
  { cle: 'depenses', libelle: 'Dépenses', nom: (x: { libelle: string; jour: string }) => `${x.libelle || 'Dépense'} (${x.jour})` },
] as { cle: keyof Donnees; libelle: string; nom: (x: never) => string }[];

export function comparerFusion(actuel: Donnees, fichier: Partial<Donnees>): LigneFusion[] {
  const base = actuel;
  const apres = fusionner(actuel, fichier);
  const lignes: LigneFusion[] = [];

  for (const s of SECTIONS_FUSION) {
    const entrants = fichier[s.cle];
    if (!Array.isArray(entrants)) continue;
    const avant = base[s.cle] as unknown as AvecId[];
    const final = apres[s.cle] as unknown as AvecId[];
    const nom = s.nom as (x: unknown) => string;
    const ligne: LigneFusion = { cle: s.cle, libelle: s.libelle, nouveaux: [], modifies: [], inchanges: 0 };
    for (const e of entrants as AvecId[]) {
      const ancien = avant.find((x) => x.id === e.id);
      const nouveau = final.find((x) => x.id === e.id);
      if (!ancien) ligne.nouveaux.push(nom(e));
      else if (JSON.stringify(ancien) !== JSON.stringify(nouveau)) ligne.modifies.push(nom(e));
      else ligne.inchanges += 1;
    }
    lignes.push(ligne);
  }

  if (fichier.joursPlan) {
    const ligne: LigneFusion = { cle: 'joursPlan', libelle: 'Réglages de jour (qui est là)', nouveaux: [], modifies: [], inchanges: 0 };
    for (const e of fichier.joursPlan) {
      const ancien = base.joursPlan.find((x) => x.jour === e.jour);
      const nouveau = apres.joursPlan.find((x) => x.jour === e.jour);
      if (!ancien) ligne.nouveaux.push(e.jour);
      else if (JSON.stringify(ancien.participants) !== JSON.stringify(nouveau?.participants)) ligne.modifies.push(e.jour);
      else ligne.inchanges += 1;
    }
    lignes.push(ligne);
  }

  if (fichier.suiviLieux) {
    const ligne: LigneFusion = { cle: 'suiviLieux', libelle: 'Envies et notes sur les lieux', nouveaux: [], modifies: [], inchanges: 0 };
    for (const e of fichier.suiviLieux) {
      const ancien = base.suiviLieux.find((x) => x.lieuId === e.lieuId);
      if (!ancien) ligne.nouveaux.push(e.lieuId);
      else if (JSON.stringify(ancien) !== JSON.stringify(e)) ligne.modifies.push(e.lieuId);
      else ligne.inchanges += 1;
    }
    lignes.push(ligne);
  }
  return lignes;
}

// Après la fusion, tout ce qui renvoie à un autre élément doit renvoyer à quelque chose qui existe.
// Le fichier seul ne pouvait pas le vérifier : il s'appuie en partie sur ce qui est déjà dans le téléphone.
export function problemesApresFusion(apres: Donnees, fichier: Partial<Donnees>): string[] {
  const problemes: string[] = [];
  const etapes = new Set(apres.etapes.map((e) => e.id));
  const personnes = new Set(apres.personnes.map((p) => p.id));
  const logements = new Set(apres.logements.map((l) => l.id));
  const creneaux = new Map(apres.creneaux.map((c) => [c.id, c]));

  for (const l of fichier.logements ?? []) if (!etapes.has(l.etapeId)) problemes.push(`Le logement « ${l.nom} » renvoie à l'étape « ${l.etapeId} », qui n'existe pas dans le téléphone.`);
  for (const t of fichier.trajets ?? []) if (t.logementId !== '' && !logements.has(t.logementId)) problemes.push(`Le trajet « ${t.de} → ${t.a} » renvoie à un logement inconnu (« ${t.logementId} »).`);
  for (const g of fichier.groupes ?? []) for (const id of g.personneIds) if (!personnes.has(id)) problemes.push(`Le groupe « ${g.nom} » contient une personne inconnue (« ${id} »).`);
  for (const j of fichier.joursPlan ?? []) for (const id of j.participants) if (!personnes.has(id)) problemes.push(`Le ${j.jour} : personne inconnue (« ${id} »).`);
  for (const c of fichier.creneaux ?? []) {
    for (const id of c.participants) if (!personnes.has(id)) problemes.push(`Le créneau « ${c.titre} » : personne inconnue (« ${id} »).`);
    if (c.planBDe !== '') {
      const principal = creneaux.get(c.planBDe);
      if (!principal) problemes.push(`Le créneau « ${c.titre} » est le plan B d'un créneau qui n'existe pas (« ${c.planBDe} »).`);
      else if (principal.planBDe !== '') problemes.push(`Le créneau « ${c.titre} » : un plan B ne peut pas avoir lui-même un plan B.`);
    }
  }
  return problemes;
}
