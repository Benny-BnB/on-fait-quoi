// « Retouches » d'un import par fusion : corriger un élément qu'on retrouve par son NOM, sans connaître son identifiant.
//
// Pourquoi : le téléphone peut contenir des changements faits dans l'app (une personne renommée, un groupe créé…)
// que le fichier ne connaît pas. Plutôt que de deviner des identifiants, le fichier dit « la personne qui s'appelle
// Untel devient Unetelle » ou « le vol EY1 passe en confirmé », et l'app retrouve l'élément elle-même.
//
// Deux sortes de retouches :
// - « modifier » : change quelques champs d'un élément retrouvé par son identifiant ou par son nom (les autres champs ne bougent pas) ;
// - « groupe »  : crée (ou remplace) un groupe dont les membres sont calculés à partir d'autres groupes et de noms de personnes.
//
// Un élément introuvable n'est jamais une catastrophe : il est signalé « introuvable » (peut-être déjà fait) et on continue.

import type { Donnees, Groupe, Personne } from '../data/types.ts';

export const SECTIONS_RETOUCHABLES = ['vols', 'logements', 'trajets', 'taches', 'personnes', 'groupes', 'etapes'] as const;
export type SectionRetouchable = (typeof SECTIONS_RETOUCHABLES)[number];

export type Retouche =
  | { op: 'modifier'; section: SectionRetouchable; id: string; nom: string; sauf: string[]; champs: Record<string, unknown> }
  | { op: 'groupe'; id: string; nom: string; membresDe: string[]; ajouter: string[]; sans: string[] };

export type RapportRetouche = { ton: 'ok' | 'introuvable' | 'erreur'; texte: string };

// Contrôle d'un élément modifié : fourni par validation.ts (pour ne pas créer de renvoi circulaire entre les deux fichiers)
export type VerifierElement = (section: SectionRetouchable, element: unknown) => { ok: true; element: unknown } | { ok: false; erreurs: string[] };

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet => typeof x === 'object' && x !== null && !Array.isArray(x);
const listeTextes = (x: unknown): string[] | null => (Array.isArray(x) && x.every((t) => typeof t === 'string') ? (x as string[]) : null);

// ---------- Lecture du fichier ----------

export function lireRetouches(brut: unknown, erreurs: string[]): Retouche[] {
  if (!Array.isArray(brut)) {
    erreurs.push('« retouches » doit être une liste.');
    return [];
  }
  const retouches: Retouche[] = [];
  brut.forEach((r, i) => {
    const qui = `Retouche n° ${i + 1}`;
    if (!estObjet(r)) {
      erreurs.push(`${qui} : doit être un objet.`);
      return;
    }
    if (r.op === 'modifier') {
      const section = SECTIONS_RETOUCHABLES.find((s) => s === r.section);
      const id = typeof r.id === 'string' ? r.id.trim() : '';
      const nom = typeof r.nom === 'string' ? r.nom.trim() : '';
      const sauf = r.sauf === undefined ? [] : listeTextes(r.sauf);
      if (!section) erreurs.push(`${qui} : « section » doit valoir ${SECTIONS_RETOUCHABLES.join(', ')}.`);
      else if (id === '' && nom === '') erreurs.push(`${qui} : indique l'identifiant (« id ») ou le nom (« nom ») de l'élément à retoucher.`);
      else if (sauf === null) erreurs.push(`${qui} : « sauf » doit être une liste d'identifiants.`);
      else if (!estObjet(r.champs) || Object.keys(r.champs).length === 0) erreurs.push(`${qui} : « champs » doit contenir au moins un champ à changer.`);
      else if ('id' in r.champs) erreurs.push(`${qui} : on ne change pas l'identifiant d'un élément.`);
      else retouches.push({ op: 'modifier', section, id, nom, sauf, champs: r.champs });
      return;
    }
    if (r.op === 'groupe') {
      const id = typeof r.id === 'string' ? r.id.trim() : '';
      const nom = typeof r.nom === 'string' ? r.nom.trim() : '';
      const membresDe = r.membresDe === undefined ? [] : listeTextes(r.membresDe);
      const ajouter = r.ajouter === undefined ? [] : listeTextes(r.ajouter);
      const sans = r.sans === undefined ? [] : listeTextes(r.sans);
      if (id === '' || nom === '') erreurs.push(`${qui} : un groupe a besoin d'un « id » et d'un « nom ».`);
      else if (membresDe === null || ajouter === null || sans === null) erreurs.push(`${qui} : « membresDe », « ajouter » et « sans » doivent être des listes de noms.`);
      else retouches.push({ op: 'groupe', id, nom, membresDe, ajouter, sans });
      return;
    }
    erreurs.push(`${qui} : « op » doit valoir « modifier » ou « groupe ».`);
  });
  return retouches;
}

// ---------- Application ----------

// Comparaison de noms : sans majuscules, sans accents, sans espaces autour
export const nomNormalise = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function nomDe(section: SectionRetouchable, e: Objet): string {
  switch (section) {
    case 'vols':
      return String(e.numero ?? '');
    case 'taches':
      return String(e.titre ?? '');
    case 'personnes':
      return String(e.prenom ?? '');
    case 'trajets':
      return `${String(e.de ?? '')} → ${String(e.a ?? '')}`;
    default:
      return String(e.nom ?? '');
  }
}

const LIBELLES_CHAMPS: Record<string, string> = {
  statut: 'statut', passagers: 'passagers', notes: 'notes', note: 'note', nom: 'nom', prenom: 'prénom', mode: 'mode de transport', lien: 'lien',
  adresse: 'adresse', reference: 'référence', titre: 'titre', echeance: 'échéance', dateSouhaitee: 'date souhaitée', duree: 'durée', dureeMin: 'durée',
  prixMin: 'prix', prixMax: 'prix', source: 'source', heure: 'heure', date: 'date', arrivee: 'arrivée', depart: 'départ',
  personneIds: 'membres', presence: 'présence', fait: 'case cochée', faitLe: 'date', liste: 'liste', categorie: 'rubrique',
  dureeEstimee: 'durée estimée', volId: 'vol lié', de: 'départ', a: 'arrivée', consulteLe: 'date de consultation',
};
const libelleChamps = (champs: Objet): string => [...new Set(Object.keys(champs).map((c) => LIBELLES_CHAMPS[c] ?? c))].join(', ');

const SINGULIER: Record<SectionRetouchable, string> = { vols: 'Vol', logements: 'Logement', trajets: 'Trajet', taches: 'Tâche', personnes: 'Personne', groupes: 'Groupe', etapes: 'Étape' };

function retrouver(liste: Objet[], section: SectionRetouchable, r: Extract<Retouche, { op: 'modifier' }>): number {
  if (r.id !== '') return liste.findIndex((e) => e.id === r.id);
  const cherche = nomNormalise(r.nom);
  return liste.findIndex((e) => !r.sauf.includes(String(e.id)) && nomNormalise(nomDe(section, e)) === cherche);
}

// Retrouve une personne par identifiant ou par prénom
function trouverPersonne(personnes: Personne[], ref: string): Personne | undefined {
  return personnes.find((p) => p.id === ref) ?? personnes.find((p) => nomNormalise(p.prenom) === nomNormalise(ref));
}

export function appliquerRetouches(actuel: Donnees, retouches: Retouche[], verifier: VerifierElement): { donnees: Donnees; rapports: RapportRetouche[] } {
  let d = actuel;
  const rapports: RapportRetouche[] = [];

  for (const r of retouches) {
    if (r.op === 'modifier') {
      const liste = d[r.section] as unknown as Objet[];
      const place = retrouver(liste, r.section, r);
      const quoi = r.id !== '' ? r.id : r.nom;
      if (place === -1) {
        rapports.push({ ton: 'introuvable', texte: `${SINGULIER[r.section]} « ${quoi} » : introuvable dans ton téléphone, ignoré (peut-être déjà fait).` });
        continue;
      }
      const ancien = liste[place] as Objet;
      const verdict = verifier(r.section, { ...ancien, ...r.champs });
      if (!verdict.ok) {
        rapports.push({ ton: 'erreur', texte: `${SINGULIER[r.section]} « ${quoi} » : ${verdict.erreurs.join(' ')}` });
        continue;
      }
      const nouveau = verdict.element as Objet;
      if (JSON.stringify(nouveau) === JSON.stringify(ancien)) {
        rapports.push({ ton: 'ok', texte: `${SINGULIER[r.section]} « ${nomDe(r.section, ancien)} » : déjà à jour.` });
        continue;
      }
      const copie = [...liste];
      copie[place] = nouveau;
      d = { ...d, [r.section]: copie };
      rapports.push({ ton: 'ok', texte: `${SINGULIER[r.section]} « ${nomDe(r.section, ancien)} » : ${libelleChamps(r.champs)} mis à jour.` });
      continue;
    }

    // Groupe : les membres = ceux des groupes cités + les personnes à ajouter − celles à exclure
    const ids: string[] = [];
    const manques: string[] = [];
    for (const nomGroupe of r.membresDe) {
      const g = d.groupes.find((x) => x.id === nomGroupe) ?? d.groupes.find((x) => x.id !== r.id && nomNormalise(x.nom) === nomNormalise(nomGroupe));
      if (!g) manques.push(`groupe « ${nomGroupe} »`);
      else for (const id of g.personneIds) if (!ids.includes(id)) ids.push(id);
    }
    for (const ref of r.ajouter) {
      const p = trouverPersonne(d.personnes, ref);
      if (!p) manques.push(`personne « ${ref} »`);
      else if (!ids.includes(p.id)) ids.push(p.id);
    }
    const exclus = new Set<string>();
    for (const ref of r.sans) {
      const p = trouverPersonne(d.personnes, ref);
      if (p) exclus.add(p.id);
      else manques.push(`personne « ${ref} » (à exclure)`); // peut-être déjà renommée : on le signale pour que ce soit vérifié
    }
    const membres = ids.filter((id) => !exclus.has(id));
    const groupe: Groupe = { id: r.id, nom: r.nom, personneIds: membres };
    const place = d.groupes.findIndex((g) => g.id === r.id);
    const groupes = place === -1 ? [...d.groupes, groupe] : d.groupes.map((g, i) => (i === place ? groupe : g));
    d = { ...d, groupes };
    const noms = membres.map((id) => d.personnes.find((p) => p.id === id)?.prenom ?? id);
    rapports.push({ ton: 'ok', texte: `Groupe « ${r.nom} » ${place === -1 ? 'créé' : 'remplacé'} : ${noms.length > 0 ? noms.join(', ') : 'aucun membre'}.` });
    if (manques.length > 0) rapports.push({ ton: 'introuvable', texte: `Groupe « ${r.nom} » : introuvable dans ton téléphone, ignoré : ${manques.join(', ')}.` });
  }
  return { donnees: d, rapports };
}
