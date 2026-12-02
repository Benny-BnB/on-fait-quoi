// La boîte : tout ce qu'on veut garder pour plus tard (une photo, un lien, un texte, une demande), même hors ligne.
// L'app ne comprend pas une photo ni une demande toute seule : elle les garde, puis les envoie (feuille de partage) quand il y a du Wi-Fi.
// Rien n'est inventé : le texte envoyé reprend mot pour mot ce qui a été gardé.

export type GenreBoite = 'photo' | 'lien' | 'texte' | 'demande';
export type EtatBoite = 'a-envoyer' | 'envoye' | 'traite';

export type ElementBoite = {
  id: string;
  creeLe: string; // date et heure ISO
  genre: GenreBoite;
  texte: string;
  photos: string[]; // identifiants des photos gardées à part
  etat: EtatBoite;
};

export const LIBELLES_GENRE: Record<GenreBoite, string> = { photo: 'Photo', lien: 'Lien', texte: 'Texte', demande: 'Demande' };
export const LIBELLES_ETAT: Record<EtatBoite, string> = { 'a-envoyer': 'À envoyer', envoye: 'Envoyé', traite: 'Traité' };

const URL_SEULE = /^https?:\/\/\S+$/i;
const VERBES_DEMANDE = /^(ajoute|ajouter|trouve|trouver|propose|proposer|r[ée]serve|r[ée]server|cherche|chercher|mets?|met|pr[ée]vois|rappelle|peux-tu|pourrais-tu|je veux|j'aimerais|il faut|modifie|change|supprime|enl[èe]ve)\b/i;

export function genreDe(texte: string, nbPhotos: number): GenreBoite {
  if (nbPhotos > 0) return 'photo';
  const t = texte.trim();
  if (URL_SEULE.test(t)) return 'lien';
  if (VERBES_DEMANDE.test(t) || t.endsWith('?')) return 'demande';
  return 'texte';
}

// Un élément ne peut pas être vide : il faut au moins un texte ou une photo
export function elementValide(texte: string, nbPhotos: number): boolean {
  return texte.trim() !== '' || nbPhotos > 0;
}

export function nouvelElement(id: string, texte: string, photos: string[], maintenant: Date): ElementBoite {
  return { id, creeLe: maintenant.toISOString(), genre: genreDe(texte, photos.length), texte: texte.trim(), photos, etat: 'a-envoyer' };
}

export const aEnvoyer = (liste: ElementBoite[]): ElementBoite[] => liste.filter((e) => e.etat === 'a-envoyer');

// Le texte du message : une ligne par élément, les photos étant jointes à part
export function texteDeLaBoite(elements: ElementBoite[]): string {
  const nb = elements.length;
  const lignes = elements.map((e, i) => {
    const photos = e.photos.length > 0 ? ` (${e.photos.length} photo${e.photos.length > 1 ? 's' : ''} jointe${e.photos.length > 1 ? 's' : ''})` : '';
    return `${i + 1}. [${LIBELLES_GENRE[e.genre]}]${photos}${e.texte !== '' ? ` ${e.texte}` : ''}`;
  });
  return [`À traiter pour l'app « On fait quoi ? » : ${nb} élément${nb > 1 ? 's' : ''}`, ...lignes].join('\n');
}

export function nomFichierPhoto(element: ElementBoite, rang: number): string {
  return `info-${element.id.slice(-6)}-${rang + 1}.jpg`;
}

// Un élément retiré ou changé de statut : la liste d'origine ne change pas
export const sansElement = (liste: ElementBoite[], id: string): ElementBoite[] => liste.filter((e) => e.id !== id);
export const avecEtat = (liste: ElementBoite[], ids: string[], etat: EtatBoite): ElementBoite[] => liste.map((e) => (ids.includes(e.id) ? { ...e, etat } : e));
