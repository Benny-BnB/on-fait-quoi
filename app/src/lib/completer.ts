// « À compléter » : tout ce qui manque encore, calculé d'après les données (rien n'est écrit en dur).
// Chaque ligne mène à l'écran où l'on peut le compléter.
//
// Volontairement court : seulement ce qui bloque vraiment le voyage (un logement à trouver, une nuit sans toit, un vol ou une
// réservation à confirmer). Le reste (adresses, heures de check-in, durées, profils, budget, taux…) se règle quand l'utilisateur
// le veut : l'app ne le réclame pas.

import type { Donnees } from '../data/types.ts';
import { etapesTriees, nuitsSansLogement } from './sejour.ts';
import { formatDateIso } from './temps.ts';

export type GenreACompleter = 'vol' | 'logement' | 'etape';
export type ElementACompleter = { cle: string; groupe: string; message: string; genre: GenreACompleter; id: string };

export function elementsACompleter(d: Donnees): ElementACompleter[] {
  const liste: ElementACompleter[] = [];

  // Logements : à trouver, ou réservation à vérifier
  for (const l of d.logements) {
    const nom = l.nom !== '' ? `« ${l.nom} »` : 'Un logement';
    if (l.statut === 'a-trouver') {
      liste.push({ cle: `log-trouver:${l.id}`, groupe: 'Logements', message: `${nom} : logement à trouver.`, genre: 'logement', id: l.id });
      continue;
    }
    if (l.statut === 'a-verifier') liste.push({ cle: `log-verifier:${l.id}`, groupe: 'Logements', message: `${nom} : réservation à vérifier.`, genre: 'logement', id: l.id });
  }
  // Nuits sans aucun logement
  for (const e of etapesTriees(d.etapes)) {
    for (const t of nuitsSansLogement(e, d.logements.filter((l) => l.etapeId === e.id))) {
      liste.push({
        cle: `nuits:${e.id}:${t.du}`,
        groupe: 'Logements',
        message: `« ${e.nom} » : ${t.nuits} nuit${t.nuits > 1 ? 's' : ''} sans logement (du ${formatDateIso(t.du)} au ${formatDateIso(t.au)}).`,
        genre: 'etape',
        id: e.id,
      });
    }
  }

  // Vols à confirmer
  for (const v of d.vols) {
    if (v.statut === 'a-verifier') liste.push({ cle: `vol:${v.id}`, groupe: 'Vols', message: `Vol ${v.numero} : à vérifier.`, genre: 'vol', id: v.id });
  }

  return liste;
}
