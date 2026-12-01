import { useState } from 'preact/hooks';
import type { Donnees, Periode } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { elementsDuJour } from '../lib/creneaux.ts';
import { jourDans, type CreneauImpose } from '../lib/planning.ts';
import { jourSemaine } from '../lib/sejour.ts';
import { prochainMomentVide } from '../lib/suggestion.ts';
import { formatDateIso, formatDureeMin } from '../lib/temps.ts';
import { Proposer } from './Proposer.tsx';
import { lienJour } from './routeur.ts';

// « Et maintenant ? » : la prochaine chose prévue, et une idée en une touche pour le prochain moment libre
export function EtMaintenant(props: { donnees: Donnees; maintenant: number; imposes: CreneauImpose[]; jours: string[]; zone: string }) {
  const { donnees, maintenant, imposes, jours } = props;
  const [ouvert, definirOuvert] = useState(false);
  if (jours.length === 0) return null;

  const aujourdhui = jourDans(maintenant, props.zone !== '' ? props.zone : 'UTC');
  const moment = prochainMomentVide(donnees, maintenant, jours);
  const prochaine = jours.includes(aujourdhui)
    ? elementsDuJour(donnees, aujourdhui, imposes).find((e) => e.tri >= maintenant && Number.isFinite(e.tri) && ('impose' in e || (e.libre.statut !== 'fait' && e.libre.statut !== 'annule')))
    : undefined;
  if (!moment && !prochaine) return null;

  const titre = prochaine ? ('impose' in prochaine ? prochaine.impose.titre : prochaine.libre.titre) : '';
  const heure = prochaine ? ('impose' in prochaine ? prochaine.impose.heure : prochaine.libre.debut) : '';
  const dans = prochaine ? Math.max(0, Math.round((prochaine.tri - maintenant) / 60000)) : 0;
  const quand = (p: Periode, jour: string): string => (jour === aujourdhui ? LIBELLES_PERIODE[p].toLowerCase() : `${jourSemaine(jour)} ${formatDateIso(jour)} · ${LIBELLES_PERIODE[p].toLowerCase()}`);

  return (
    <section class="carte et-maintenant" aria-label="Et maintenant ?">
      <h2>Et maintenant ?</h2>
      {prochaine && (
        <p class="et-maintenant-suite">
          <span class="discret">Ensuite{dans > 0 ? ` dans ${formatDureeMin(dans)}` : ''} :</span> <strong>{heure !== '' ? `${heure} · ` : ''}{titre}</strong>
        </p>
      )}
      {moment && !ouvert && (
        <button type="button" class="bouton proposer-rapide" onClick={() => definirOuvert(true)}>
          Proposer une idée · {quand(moment.periode, moment.jour)}
        </button>
      )}
      {moment && ouvert && <Proposer jour={moment.jour} periode={moment.periode} onFini={() => definirOuvert(false)} />}
      {jours.includes(aujourdhui) && (
        <a class="lien-carte" href={lienJour(aujourdhui)}>
          Voir la journée ›
        </a>
      )}
    </section>
  );
}
