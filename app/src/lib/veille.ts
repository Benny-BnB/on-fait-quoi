// Veille des avis officiels : une fois par jour, le site est reconstruit et le script scripts/veille-spf.mjs relit la date de mise à jour
// des pages « conseils aux voyageurs » du SPF Affaires étrangères (Belgique) pour la Thaïlande et les Émirats. Il l'écrit dans veille.json.
// L'app lit ce fichier à l'ouverture et affiche un avis rouge si une page est plus récente que celle sur laquelle les fiches ont été relues.
// Rien ne part de l'app : elle ne fait que lire un fichier de son propre site. Les fiches, elles, ne sont jamais modifiées toutes seules.

export type Pays = 'thailande' | 'emirats';

export type PageVeille = { id: string; pays: Pays; titre: string; url: string; connuLe: string };

const BASE = 'https://diplomatie.belgium.be/fr/pays';

// « connuLe » : la date de mise à jour de la page à laquelle les fiches Pratique ont été comparées (à faire avancer à chaque relecture des fiches)
export const PAGES_VEILLE: PageVeille[] = [
  { id: 'th-derniere-maj', pays: 'thailande', titre: 'Dernière mise à jour en Thaïlande', url: `${BASE}/thailande/voyager-en-thailande-conseils-aux-voyageurs/derniere-mise-jour-en-thailande`, connuLe: '2026-11-18' },
  { id: 'th-legislation', pays: 'thailande', titre: 'Législation locale en Thaïlande', url: `${BASE}/thailande/voyager-en-thailande-conseils-aux-voyageurs/legislation-locale-en-thailande`, connuLe: '2026-11-18' },
  { id: 'ae-derniere-maj', pays: 'emirats', titre: 'Dernière mise à jour aux Émirats Arabes Unis', url: `${BASE}/emirats-arabes-unis/voyager-aux-emirats-arabes-unis-conseils-aux-voyageurs/derniere-mise-jour-aux-emirats-arabes-unis`, connuLe: '2026-08-05' },
  { id: 'ae-legislation', pays: 'emirats', titre: 'Législation locale aux Émirats Arabes Unis', url: `${BASE}/emirats-arabes-unis/voyager-aux-emirats-arabes-unis-conseils-aux-voyageurs/legislation-locale-aux-emirats-arabes-unis`, connuLe: '2026-08-05' },
];

export type ResultatVeille = { id: string; misAJourLe: string | null };
export type FichierVeille = { version: 1; genereLe: string; pages: ResultatVeille[] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// La date de mise à jour d'une page du SPF : le premier élément <time datetime="…"> (« 2026-11-18T12:00:00Z » → « 2026-11-18 »), ou null
export function extraireDateMiseAJour(html: string): string | null {
  const m = /<time\b[^>]*\bdatetime="(\d{4}-\d{2}-\d{2})[^"]*"/i.exec(html);
  return m && DATE.test(m[1]!) && !Number.isNaN(Date.parse(`${m[1]}T12:00:00Z`)) ? m[1]! : null;
}

// Relit le fichier avec prudence : un contenu abîmé (ou la page d'accueil renvoyée à la place) donne null
export function lireFichierVeille(brut: unknown): FichierVeille | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const o = brut as Record<string, unknown>;
  if (o.version !== 1 || typeof o.genereLe !== 'string' || !Array.isArray(o.pages)) return null;
  const pages: ResultatVeille[] = [];
  for (const p of o.pages) {
    if (typeof p !== 'object' || p === null) continue;
    const r = p as Record<string, unknown>;
    if (typeof r.id !== 'string') continue;
    pages.push({ id: r.id, misAJourLe: typeof r.misAJourLe === 'string' && DATE.test(r.misAJourLe) ? r.misAJourLe : null });
  }
  return { version: 1, genereLe: o.genereLe, pages };
}

export type Nouveaute = { page: PageVeille; misAJourLe: string };

// Les pages dont la date est plus récente que celle des fiches (ou que celle que la personne a déjà relue sur ce téléphone). Une page illisible n'alerte pas.
export function nouveautes(fichier: FichierVeille | null, vues: Record<string, string> = {}): Nouveaute[] {
  if (!fichier) return [];
  const res: Nouveaute[] = [];
  for (const page of PAGES_VEILLE) {
    const r = fichier.pages.find((p) => p.id === page.id);
    if (!r?.misAJourLe) continue;
    const reference = [page.connuLe, vues[page.id] ?? ''].sort().pop() ?? page.connuLe;
    if (r.misAJourLe > reference) res.push({ page, misAJourLe: r.misAJourLe });
  }
  return res;
}
