// « Où suis-je ? » : la position du téléphone (quand on le demande) transformée en adresse lisible, en écriture locale et en anglais,
// à montrer à un chauffeur ou à lire à un secours. L'adresse vient du service Nominatim d'OpenStreetMap (nominatim.openstreetmap.org) :
// la position lui est envoyée seulement quand on touche le bouton, et l'app ne la garde nulle part (ni dans les données du voyage ni dans le téléphone).

import type { Donnees } from '../data/types.ts';
import { langueDuJour } from './traduction.ts';

export const SOURCE_ADRESSE = { libelle: 'Nominatim (OpenStreetMap)', lien: 'https://nominatim.openstreetmap.org' };
// La règle d'usage de Nominatim : une requête par seconde au plus. Les deux adresses sont demandées l'une après l'autre avec cette pause.
export const PAUSE_ENTRE_REQUETES_MS = 1100;

export type Coordonnees = { lat: number; lng: number; precisionM: number | null };

// La langue de l'écriture locale : celle du pays du jour (thaï, arabe) ; sinon seulement l'anglais
export type LangueAdresse = 'th' | 'ar';
export function langueLocale(d: Donnees, jour: string): LangueAdresse | null {
  const code = langueDuJour(d, jour).code;
  return code === 'th' || code === 'ar' ? code : null;
}

export function urlAdresse(c: { lat: number; lng: number }, langue: LangueAdresse | 'en'): string {
  const q = new URLSearchParams({ format: 'jsonv2', lat: String(c.lat), lon: String(c.lng), zoom: '18', addressdetails: '1', 'accept-language': langue });
  return `https://nominatim.openstreetmap.org/reverse?${q.toString()}`;
}

export type Adresse = { texte: string; lieu: string | null; pays: string | null };

// La réponse du service : l'adresse complète, et le nom du lieu s'il en a un. Une réponse en erreur ou sans adresse donne null.
export function lireAdresse(brut: unknown): Adresse | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const o = brut as Record<string, unknown>;
  if (typeof o.error === 'string') return null;
  const texte = typeof o.display_name === 'string' ? o.display_name.replace(/\s+/g, ' ').trim() : '';
  if (texte === '') return null;
  const nom = typeof o.name === 'string' && o.name.trim() !== '' ? o.name.trim() : null;
  const adresse = typeof o.address === 'object' && o.address !== null ? (o.address as Record<string, unknown>) : {};
  const pays = typeof adresse.country === 'string' && adresse.country.trim() !== '' ? adresse.country.trim() : null;
  return { texte, lieu: nom, pays };
}

// Les coordonnées en degrés décimaux, comme les attendent Plans, Google Maps et les secours (5 décimales = environ 1 m)
export const formaterCoordonnees = (c: { lat: number; lng: number }): string => `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`;

export function liensPosition(c: { lat: number; lng: number }): { plans: string; google: string } {
  const ll = `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`;
  return { plans: `https://maps.apple.com/?ll=${ll}&q=${encodeURIComponent('Ma position')}`, google: `https://www.google.com/maps/search/?api=1&query=${ll}` };
}

// « précision environ 20 m » ; au-delà d'un kilomètre la position est trop floue pour être donnée
export function phrasePrecision(m: number | null): string {
  if (m === null) return '';
  if (m >= 1000) return `précision d'environ ${(m / 1000).toFixed(1).replace('.', ',')} km : trop floue, réessaie dehors`;
  return `précision d'environ ${Math.max(1, Math.round(m))} m`;
}

// Le texte à copier ou à envoyer : les adresses puis les coordonnées
export function texteAPartager(c: Coordonnees, locale: Adresse | null, anglais: Adresse | null): string {
  const lignes: string[] = [];
  if (locale) lignes.push(locale.texte);
  if (anglais && anglais.texte !== locale?.texte) lignes.push(anglais.texte);
  lignes.push(formaterCoordonnees(c));
  lignes.push(liensPosition(c).google);
  return lignes.join('\n');
}
