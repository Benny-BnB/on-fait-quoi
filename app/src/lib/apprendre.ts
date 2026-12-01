// « À prendre aujourd'hui » : une courte liste calculée d'après ce qui est prévu ce jour-là (vols, lieux, trains).
// Les consignes de tenue et de réservation viennent des fiches de lieux (avec leur source) ; le reste est de simples rappels logiques.

import type { Donnees, Lieu } from '../data/types.ts';
import { elementsDuJour } from './creneaux.ts';
import type { CreneauImpose } from './planning.ts';

export type ObjetAPrendre = { cle: string; texte: string };

export function aPrendreLe(d: Donnees, jour: string, imposes: CreneauImpose[], lieux: Lieu[]): ObjetAPrendre[] {
  const liste = new Map<string, string>();
  const ajouter = (cle: string, texte: string) => {
    if (!liste.has(cle)) liste.set(cle, texte);
  };
  let argentLocal = '';
  for (const e of elementsDuJour(d, jour, imposes)) {
    if ('impose' in e) {
      const c = e.impose;
      if (c.type === 'vol-depart' && !c.secondaire) {
        ajouter('papiers', 'Passeport et carte d\'embarquement (aussi hors ligne)');
        ajouter('batterie', 'Téléphone chargé et batterie externe');
      }
      if (c.genre === 'trajet' && /train/i.test(c.details[0] ?? '')) ajouter('train', 'Billet de train (dans l\'appli, hors ligne si possible)');
      continue;
    }
    const c = e.libre;
    if (c.statut === 'fait' || c.statut === 'annule') continue;
    const lieu = c.lieuId !== '' ? lieux.find((l) => l.id === c.lieuId) : undefined;
    if (!lieu) continue;
    if (lieu.categories.includes('plages')) {
      ajouter('plage', 'Maillot, serviette et crème solaire');
    }
    if (lieu.categories.some((x) => x === 'sport' || x === 'nature' || x === 'promenades')) {
      ajouter('marche', 'Chaussures confortables et eau');
    }
    if (lieu.tenue) ajouter(`tenue:${lieu.id}`, `${lieu.nom} : ${lieu.tenue.texte}`);
    if (lieu.reservation?.necessaire === true) ajouter(`resa:${lieu.id}`, `Confirmation de réservation : ${lieu.nom}`);
    if (lieu.prix && lieu.prix.devise !== 'EUR' && lieu.prix.max > 0) argentLocal = lieu.prix.devise;
  }
  if (argentLocal !== '') ajouter('especes', `Espèces en ${argentLocal} (un prix est annoncé dans cette monnaie)`);
  return [...liste].map(([cle, texte]) => ({ cle, texte }));
}
