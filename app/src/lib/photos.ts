// Photos des lieux célèbres : uniquement des photos à licence libre de Wikimedia Commons (CC0, domaine public, CC BY, CC BY-SA),
// toujours montrées avec leur auteur, leur licence et un lien vers la page d'origine (c'est ce que ces licences exigent).
// Les photos ne sont pas copiées dans l'app : elles s'affichent depuis Wikimedia quand on ouvre la fiche du lieu, avec une connexion.

export type PhotoLieu = {
  url: string;
  largeur: number;
  hauteur: number;
  fichier: string; // « File:… » sur Commons
  pageUrl: string; // la page de la photo sur Commons (auteur, licence, historique)
  auteur: string;
  licence: string; // « CC BY-SA 4.0 », « CC0 », « Public domain »…
  licenceUrl: string;
  article: string;
};

// Les licences acceptées : libres, sans clause « pas d'usage commercial » ni « pas de modification ».
// « CC BY-SA 2.0 de » : version et pays de la licence, acceptés.
export function licenceLibre(licence: string): boolean {
  const l = licence.trim();
  return /^(CC0(\s|$|[-\d.])|Public domain$|CC[ -]BY([ -]\d(\.\d)?)?([ -][a-z]{2,3})?$|CC[ -]BY[ -]SA([ -]\d(\.\d)?)?([ -][a-z]{2,3})?$)/i.test(l) && !/\b(NC|ND)\b/i.test(l);
}

// Les adresses de photos acceptées : les serveurs d'images de Wikimedia (miniatures et originaux)
export const HOTES_PHOTOS = ['https://thumb.wikimedia.org/', 'https://upload.wikimedia.org/'];
export const adressePhotoValide = (url: string): boolean => HOTES_PHOTOS.some((h) => url.startsWith(h));

// L'auteur donné par Commons est du HTML (liens, balises) : on garde le texte, sur une ligne, sans balise.
// Un texte trop long (consignes de l'auteur, mentions diverses) est ramené à sa première phrase ; s'il reste trop long, on le refuse (« »).
export function nettoyerAuteur(html: string): string {
  const texte = nettoyerHtml(html).replace(/^(this photo was taken by|photo by|photograph by|image by)\s+/i, '');
  // un point isolé (« Jean Test . Merci de… ») termine déjà le nom ; au-delà de 70 caractères on coupe aussi à la première phrase
  const phrase = (texte.split(/\s\.\s/)[0] ?? '').trim();
  const court = phrase.length <= 70 ? phrase : (phrase.split(/\.\s/)[0] ?? '').trim();
  return court.length > 0 && court.length <= 70 ? court : '';
}

function nettoyerHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;|&gt;/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type FichierPhotos = { format: 'photos-lieux'; version: 1; photos: Record<string, PhotoLieu> };

const texte = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '';

// Relit le fichier avec prudence : une entrée incomplète, hors Wikimedia ou à licence non libre est écartée
export function lirePhotos(brut: unknown): Record<string, PhotoLieu> {
  if (typeof brut !== 'object' || brut === null) return {};
  const photos = (brut as Record<string, unknown>).photos;
  if (typeof photos !== 'object' || photos === null) return {};
  const res: Record<string, PhotoLieu> = {};
  for (const [id, v] of Object.entries(photos as Record<string, unknown>)) {
    if (typeof v !== 'object' || v === null) continue;
    const o = v as Record<string, unknown>;
    if (!texte(o.url) || !texte(o.pageUrl) || !texte(o.auteur) || !texte(o.licence) || !texte(o.fichier)) continue;
    if (!adressePhotoValide(o.url) || !o.pageUrl.startsWith('https://commons.wikimedia.org/')) continue;
    if (!licenceLibre(o.licence)) continue;
    const largeur = typeof o.largeur === 'number' && o.largeur > 0 ? o.largeur : 0;
    const hauteur = typeof o.hauteur === 'number' && o.hauteur > 0 ? o.hauteur : 0;
    res[id] = {
      url: o.url,
      largeur,
      hauteur,
      fichier: o.fichier,
      pageUrl: o.pageUrl,
      auteur: o.auteur.trim(),
      licence: o.licence.trim(),
      licenceUrl: typeof o.licenceUrl === 'string' && o.licenceUrl.startsWith('https://') ? o.licenceUrl : '',
      article: typeof o.article === 'string' ? o.article : '',
    };
  }
  return res;
}
