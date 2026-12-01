// Aperçu très court d'une journée (heure + titre), pour l'accueil et la liste des jours.

import type { Donnees } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { elementsDuJour, periodeEffective } from './creneaux.ts';
import type { CreneauImpose } from './planning.ts';

export type LigneApercu = { cle: string; heure: string; titre: string };

// Les choses prévues ce jour-là, dans l'ordre de la journée. Ce qui est déjà fait n'y figure plus.
export function apercuJour(d: Donnees, jour: string, imposes: CreneauImpose[]): LigneApercu[] {
  const lignes: LigneApercu[] = [];
  for (const e of elementsDuJour(d, jour, imposes)) {
    if ('impose' in e) {
      lignes.push({ cle: e.cle, heure: e.impose.heure, titre: e.impose.titre });
      continue;
    }
    const c = e.libre;
    if (c.statut === 'fait' || c.statut === 'annule') continue;
    const periode = periodeEffective(c);
    lignes.push({ cle: e.cle, heure: c.debut !== '' ? c.debut : periode !== '' ? LIBELLES_PERIODE[periode] : '', titre: c.titre });
  }
  return lignes;
}
