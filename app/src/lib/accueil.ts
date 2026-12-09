// L'écran d'accueil que l'on règle soi-même : pour chaque contenu, on choisit de l'afficher en icône ou en widget, ou de le masquer ;
// on les range dans l'ordre voulu et on peut les grouper en dossiers.
// Le réglage est propre à chaque téléphone : il reste dans la mémoire du navigateur, pas dans les données du voyage.

export type ModeAffichage = 'icone' | 'widget';
export type TailleWidget = 'carre' | 'large' | 'pilule';

export type Contenu = {
  id: string;
  nom: string;
  modes: readonly ModeAffichage[]; // les façons de l'afficher (le premier est celui de départ)
  taille: TailleWidget; // la place que prend son widget
  detail: string; // une phrase pour l'écran de réglage
  grand?: true; // son widget peut aussi s'afficher en grand (toute la largeur)
};

export const CONTENUS = [
  { id: 'programme', nom: 'Programme', modes: ['icone', 'widget'], taille: 'carre', grand: true, detail: 'Les jours du voyage ; en widget : le jour et ses prochaines choses' },
  { id: 'idees', nom: 'Idées', modes: ['icone'], taille: 'carre', detail: 'Quoi faire, où manger, où se poser' },
  { id: 'chat', nom: 'Demander', modes: ['icone'], taille: 'carre', detail: 'Poser une question sur le voyage à Claude et recevoir la réponse en direct' },
  { id: 'ajouter', nom: 'Ajouter', modes: ['icone'], taille: 'carre', detail: 'Photo, lien, texte ou demande à envoyer' },
  { id: 'rentrer', nom: 'Rentrer', modes: ['icone'], taille: 'carre', detail: 'Retrouver le chemin du logement' },
  { id: 'besoin', nom: 'Besoin de…', modes: ['icone'], taille: 'carre', detail: 'Pharmacie, distributeur, toilettes, supermarché, hôpital près de toi' },
  { id: 'position', nom: 'Où suis-je ?', modes: ['icone'], taille: 'carre', detail: 'Ta position et l\'adresse à montrer à un chauffeur' },
  { id: 'tenue', nom: 'Tenue', modes: ['icone'], taille: 'carre', detail: 'Quoi mettre aujourd\'hui, choisi dans ta valise selon la météo' },
  { id: 'sac', nom: 'Que prendre', modes: ['icone'], taille: 'carre', detail: 'Ce qu\'il faut mettre dans le sac selon le programme du jour' },
  { id: 'valise', nom: 'Valise', modes: ['icone', 'widget'], taille: 'carre', grand: true, detail: 'La liste de ce qu\'il faut emporter' },
  { id: 'afaire', nom: 'À faire', modes: ['icone', 'widget'], taille: 'carre', grand: true, detail: 'Ce qu\'il reste à préparer' },
  { id: 'change', nom: 'Change', modes: ['icone'], taille: 'carre', detail: 'Convertir un prix, heures, traduction' },
  { id: 'traduire', nom: 'Traduire', modes: ['icone'], taille: 'carre', detail: 'Ouvre le traducteur dans la langue du jour' },
  { id: 'vols', nom: 'Vols', modes: ['icone'], taille: 'carre', detail: 'Vols et trajets' },
  { id: 'logements', nom: 'Logements', modes: ['icone'], taille: 'carre', detail: 'Les étapes et les logements' },
  { id: 'infos', nom: 'Infos', modes: ['icone'], taille: 'carre', detail: 'Papiers, argent, numéros utiles' },
  { id: 'partager', nom: 'Partager', modes: ['icone'], taille: 'carre', detail: 'Agenda, envoi du programme' },
  { id: 'personnes', nom: 'Personnes', modes: ['icone'], taille: 'carre', detail: 'Les voyageurs et les groupes' },
  { id: 'budget', nom: 'Budget', modes: ['icone'], taille: 'carre', detail: 'Les dépenses du voyage' },
  { id: 'controle', nom: 'Contrôle', modes: ['icone'], taille: 'carre', detail: 'Ce qu\'il reste à vérifier avant de partir' },
  { id: 'plus', nom: 'Plus', modes: ['icone'], taille: 'carre', detail: 'Les réglages' },
  { id: 'horloge', nom: 'Horloge', modes: ['widget'], taille: 'carre', detail: 'L\'heure là où l\'on est, avec les secondes' },
  { id: 'maintenant', nom: 'Et maintenant ?', modes: ['widget'], taille: 'large', detail: 'La prochaine chose à décider' },
  { id: 'compteurs', nom: 'Comptes à rebours', modes: ['widget'], taille: 'large', detail: 'Les comptes à rebours que tu as gardés' },
  { id: 'heures', nom: 'Heures dans le monde', modes: ['widget'], taille: 'large', detail: 'L\'heure dans les villes du voyage' },
  { id: 'recherche', nom: 'Recherche', modes: ['widget'], taille: 'pilule', detail: 'Un champ pour chercher une idée' },
] as const satisfies readonly Contenu[];

export type IdContenu = (typeof CONTENUS)[number]['id'];

const parId = new Map<string, Contenu>(CONTENUS.map((c) => [c.id, c]));
export const contenuDe = (id: string): Contenu | undefined => parId.get(id);
const estContenu = (id: unknown): id is IdContenu => typeof id === 'string' && parId.has(id);

// Un contenu, posé directement sur l'accueil, ou un dossier qui en regroupe plusieurs (toujours en icônes)
export type ElementContenu = { type: 'contenu'; id: IdContenu; mode: ModeAffichage; grand?: true }; // grand : un widget sur toute la largeur
export type ElementDossier = { type: 'dossier'; id: string; nom: string; contenus: IdContenu[] };
export type Element = ElementContenu | ElementDossier;

// Chaque contenu est à UN seul endroit : sur l'accueil, dans un dossier ou masqué
export type Accueil = { elements: Element[]; masques: IdContenu[] };

export const NOM_DOSSIER_PAR_DEFAUT = 'Dossier';
export const LONGUEUR_MAX_NOM = 24;

// L'accueil de départ : « Et maintenant ? », les icônes du voyage (les moins utiles rangées en dossiers),
// puis les comptes à rebours, les heures et la recherche. L'horloge attend, masquée.
const MASQUES_AU_DEPART: readonly string[] = ['horloge'];

type PlaceDeDepart = IdContenu | { dossier: string; nom: string; contenus: readonly IdContenu[] };
const ORDRE_DE_DEPART: readonly PlaceDeDepart[] = [
  'maintenant',
  'programme',
  'idees',
  'chat',
  'ajouter',
  'rentrer',
  'besoin',
  'valise',
  'afaire',
  { dossier: 'voyage', nom: 'Voyage', contenus: ['controle', 'vols', 'logements', 'infos'] },
  { dossier: 'outils', nom: 'Outils', contenus: ['position', 'tenue', 'sac', 'change', 'traduire', 'partager', 'budget'] },
  'personnes',
  'plus',
  'compteurs',
  'heures',
  'recherche',
];

function modeDeDepart(c: Contenu): ModeAffichage {
  return c.modes[0] ?? 'icone';
}

function accueilDeDepart(): Accueil {
  const elements: Element[] = [];
  for (const p of ORDRE_DE_DEPART) {
    if (typeof p === 'string') {
      const c = parId.get(p);
      if (c) elements.push({ type: 'contenu', id: p, mode: modeDeDepart(c) });
    } else {
      elements.push({ type: 'dossier', id: p.dossier, nom: p.nom, contenus: [...p.contenus] });
    }
  }
  return { elements, masques: CONTENUS.filter((c) => MASQUES_AU_DEPART.includes(c.id)).map((c) => c.id) };
}

export const ACCUEIL_PAR_DEFAUT: Accueil = accueilDeDepart();

export const nouveauDepart = (): Accueil => accueilDeDepart();

function nettoyerNom(brut: unknown): string {
  const t = typeof brut === 'string' ? brut.replace(/\s+/g, ' ').trim().slice(0, LONGUEUR_MAX_NOM).trim() : '';
  return t === '' ? NOM_DOSSIER_PAR_DEFAUT : t;
}

// Tout ce qui n'est pas reconnu est écarté (un vieux réglage, un texte abîmé, un contenu qui n'existe plus…) ;
// les contenus que le réglage ne connaît pas encore (ajoutés plus tard à l'app) arrivent à leur place de départ.
export function normaliserAccueil(brut: unknown): Accueil {
  if (typeof brut !== 'object' || brut === null) return nouveauDepart();
  const o = brut as Record<string, unknown>;
  if (!Array.isArray(o.elements) && !Array.isArray(o.masques)) return nouveauDepart();

  const vus = new Set<string>();
  const idsDossiers = new Set<string>();
  const elements: Element[] = [];

  for (const e of Array.isArray(o.elements) ? o.elements : []) {
    if (typeof e !== 'object' || e === null) continue;
    const r = e as Record<string, unknown>;
    if (r.type === 'contenu' && estContenu(r.id) && !vus.has(r.id)) {
      const c = parId.get(r.id);
      if (!c) continue;
      const mode = (c.modes as readonly unknown[]).includes(r.mode) ? (r.mode as ModeAffichage) : modeDeDepart(c);
      vus.add(r.id);
      // « grand » ne vaut que pour un widget dont le contenu sait s'afficher en grand
      elements.push(r.grand === true && mode === 'widget' && c.grand ? { type: 'contenu', id: r.id, mode, grand: true } : { type: 'contenu', id: r.id, mode });
    } else if (r.type === 'dossier' && typeof r.id === 'string' && r.id !== '' && !idsDossiers.has(r.id)) {
      idsDossiers.add(r.id);
      const contenus: IdContenu[] = [];
      for (const id of Array.isArray(r.contenus) ? r.contenus : []) {
        if (estContenu(id) && !vus.has(id) && parId.get(id)?.modes.includes('icone')) {
          vus.add(id);
          contenus.push(id);
        }
      }
      elements.push({ type: 'dossier', id: r.id, nom: nettoyerNom(r.nom), contenus });
    }
  }

  const masques: IdContenu[] = [];
  for (const id of Array.isArray(o.masques) ? o.masques : []) {
    if (estContenu(id) && !vus.has(id)) {
      vus.add(id);
      masques.push(id);
    }
  }

  // Les contenus nouveaux : à leur place de départ (visibles à la fin, ou masqués)
  for (const c of CONTENUS) {
    if (vus.has(c.id)) continue;
    if (MASQUES_AU_DEPART.includes(c.id)) masques.push(c.id);
    else elements.push({ type: 'contenu', id: c.id, mode: modeDeDepart(c) });
  }
  return { elements, masques };
}

// ---------- Mémoire du navigateur ----------

export const CLE_STOCKAGE_ACCUEIL = 'on-fait-quoi:accueil';
export type Stockage = Pick<Storage, 'getItem' | 'setItem'>;

export function lireAccueil(stockage: Stockage | null): Accueil {
  if (!stockage) return nouveauDepart();
  try {
    const texte = stockage.getItem(CLE_STOCKAGE_ACCUEIL);
    return texte === null ? nouveauDepart() : normaliserAccueil(JSON.parse(texte));
  } catch {
    return nouveauDepart();
  }
}

export function ecrireAccueil(stockage: Stockage | null, accueil: Accueil): boolean {
  if (!stockage) return false;
  try {
    stockage.setItem(CLE_STOCKAGE_ACCUEIL, JSON.stringify(accueil));
    return true;
  } catch {
    return false;
  }
}

// ---------- Changements (chaque fonction rend un nouvel accueil, sans toucher à l'ancien) ----------

// Retire un contenu de là où il est (accueil, dossier ou masqués) et dit où il était
function retirer(a: Accueil, id: IdContenu): { accueil: Accueil; position: number } {
  let position = -1;
  const elements: Element[] = [];
  a.elements.forEach((e) => {
    if (e.type === 'contenu' && e.id === id) {
      position = elements.length;
      return;
    }
    elements.push(e.type === 'dossier' ? { ...e, contenus: e.contenus.filter((c) => c !== id) } : e);
  });
  return { accueil: { elements, masques: a.masques.filter((m) => m !== id) }, position };
}

const bornes = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));

// Affiche un contenu dans un mode (icône ou widget). Il garde sa place s'il était sur l'accueil, sinon il se met à la fin.
export function afficherEn(a: Accueil, id: IdContenu, mode: ModeAffichage): Accueil {
  const c = parId.get(id);
  if (!c || !c.modes.includes(mode)) return a;
  const { accueil, position } = retirer(a, id);
  const elements = [...accueil.elements];
  elements.splice(position < 0 ? elements.length : position, 0, { type: 'contenu', id, mode });
  return { ...accueil, elements };
}

// Un widget en grand (toute la largeur) ou en petit ; sans effet pour une icône ou un contenu qui ne le permet pas
export function definirGrand(a: Accueil, id: IdContenu, grand: boolean): Accueil {
  const c = parId.get(id);
  if (!c || !c.grand) return a;
  return { ...a, elements: a.elements.map((e) => (e.type === 'contenu' && e.id === id && e.mode === 'widget' ? (grand ? { ...e, grand: true as const } : { type: 'contenu' as const, id: e.id, mode: e.mode }) : e)) };
}

// Remet un contenu masqué : dans son mode de départ
export function afficher(a: Accueil, id: IdContenu): Accueil {
  const c = parId.get(id);
  return c ? afficherEn(a, id, modeDeDepart(c)) : a;
}

export function masquer(a: Accueil, id: IdContenu): Accueil {
  if (!parId.has(id)) return a;
  const { accueil } = retirer(a, id);
  return { ...accueil, masques: [...accueil.masques, id] };
}

// Fait monter (-1) ou descendre (+1) un élément de l'accueil
export function deplacer(a: Accueil, index: number, sens: -1 | 1): Accueil {
  const cible = index + sens;
  if (index < 0 || index >= a.elements.length || cible < 0 || cible >= a.elements.length) return a;
  const elements = [...a.elements];
  const [x] = elements.splice(index, 1);
  if (!x) return a;
  elements.splice(cible, 0, x);
  return { ...a, elements };
}

export function creerDossier(a: Accueil, id: string, nom: string = NOM_DOSSIER_PAR_DEFAUT): Accueil {
  if (id === '' || a.elements.some((e) => e.type === 'dossier' && e.id === id)) return a;
  return { ...a, elements: [...a.elements, { type: 'dossier', id, nom: nettoyerNom(nom), contenus: [] }] };
}

export function renommerDossier(a: Accueil, id: string, nom: string): Accueil {
  return { ...a, elements: a.elements.map((e) => (e.type === 'dossier' && e.id === id ? { ...e, nom: nettoyerNom(nom) } : e)) };
}

// Met un contenu (en icône) dans un dossier, ou le ressort : il se pose alors juste après le dossier
export function rangerDansDossier(a: Accueil, dossierId: string, id: IdContenu, dedans: boolean): Accueil {
  const c = parId.get(id);
  const dossier = a.elements.find((e): e is ElementDossier => e.type === 'dossier' && e.id === dossierId);
  if (!c || !dossier) return a;
  if (dedans) {
    if (!c.modes.includes('icone') || dossier.contenus.includes(id)) return a;
    const { accueil } = retirer(a, id);
    return { ...accueil, elements: accueil.elements.map((e) => (e.type === 'dossier' && e.id === dossierId ? { ...e, contenus: [...e.contenus, id] } : e)) };
  }
  if (!dossier.contenus.includes(id)) return a;
  const { accueil } = retirer(a, id);
  const apres = accueil.elements.findIndex((e) => e.type === 'dossier' && e.id === dossierId);
  const elements = [...accueil.elements];
  elements.splice(apres + 1, 0, { type: 'contenu', id, mode: 'icone' });
  return { ...accueil, elements };
}

// L'ordre des contenus à l'intérieur d'un dossier
export function deplacerDansDossier(a: Accueil, dossierId: string, index: number, sens: -1 | 1): Accueil {
  return {
    ...a,
    elements: a.elements.map((e) => {
      if (e.type !== 'dossier' || e.id !== dossierId) return e;
      const cible = index + sens;
      if (index < 0 || index >= e.contenus.length || cible < 0 || cible >= e.contenus.length) return e;
      const contenus = [...e.contenus];
      const [x] = contenus.splice(index, 1);
      if (x === undefined) return e;
      contenus.splice(cible, 0, x);
      return { ...e, contenus };
    }),
  };
}

// Supprimer un dossier ne perd rien : ses contenus reviennent sur l'accueil, à la place du dossier
export function supprimerDossier(a: Accueil, dossierId: string): Accueil {
  const elements: Element[] = [];
  for (const e of a.elements) {
    if (e.type === 'dossier' && e.id === dossierId) e.contenus.forEach((id) => elements.push({ type: 'contenu', id, mode: 'icone' }));
    else elements.push(e);
  }
  return { ...a, elements };
}

// Un identifiant de dossier qui n'existe pas encore
export function idDossierLibre(a: Accueil): string {
  const pris = new Set(a.elements.filter((e): e is ElementDossier => e.type === 'dossier').map((e) => e.id));
  let n = pris.size + 1;
  while (pris.has(`dossier-${n}`)) n++;
  return `dossier-${bornes(n, 1, 9999)}`;
}

// Où est un contenu : sur l'accueil, dans un dossier ou masqué
export type Place = { lieu: 'accueil'; mode: ModeAffichage } | { lieu: 'dossier'; dossierId: string } | { lieu: 'masque' };
export function placeDe(a: Accueil, id: IdContenu): Place {
  for (const e of a.elements) {
    if (e.type === 'contenu' && e.id === id) return { lieu: 'accueil', mode: e.mode };
    if (e.type === 'dossier' && e.contenus.includes(id)) return { lieu: 'dossier', dossierId: e.id };
  }
  return { lieu: 'masque' };
}
