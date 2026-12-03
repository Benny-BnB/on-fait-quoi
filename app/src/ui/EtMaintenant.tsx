import { useState } from 'preact/hooks';
import type { Donnees, Periode } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { elementsDuJour } from '../lib/creneaux.ts';
import { avancementAnneau, avantLeDepart, libelleReste, premierDecollageMs } from '../lib/depart.ts';
import { jourDans, type CreneauImpose } from '../lib/planning.ts';
import { jourSemaine } from '../lib/sejour.ts';
import { prochainMomentVide } from '../lib/suggestion.ts';
import { formatDateIso, formatDureeMin } from '../lib/temps.ts';
import { useControle } from './controle.ts';
import { Proposer } from './Proposer.tsx';
import { lienJour } from './routeur.ts';

// « Et maintenant ? » : la prochaine chose prévue, et une idée en une touche pour le prochain moment libre
// L'anneau du décompte : il se remplit pendant les 30 derniers jours, avec le nombre de jours restants au centre
function AnneauDepart(props: { reste: number }) {
  const rayon = 26;
  const tour = 2 * Math.PI * rayon;
  const jours = Math.max(0, Math.ceil(props.reste / 86_400_000));
  const heures = Math.max(0, Math.ceil(props.reste / 3_600_000));
  return (
    <svg class="anneau-depart" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label={`Décollage dans ${libelleReste(props.reste)}`}>
      <circle class="anneau-fond" cx="32" cy="32" r={rayon} fill="none" stroke-width="6" />
      <circle class="anneau-vif" cx="32" cy="32" r={rayon} fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray={`${(avancementAnneau(props.reste) * tour).toFixed(1)} ${tour.toFixed(1)}`} transform="rotate(-90 32 32)" />
      <text x="32" y={props.reste < 86_400_000 ? 33 : 31} text-anchor="middle" class="anneau-nombre">
        {props.reste < 86_400_000 ? heures : jours}
      </text>
      <text x="32" y="44" text-anchor="middle" class="anneau-unite">
        {props.reste < 86_400_000 ? 'h' : jours > 1 ? 'jours' : 'jour'}
      </text>
    </svg>
  );
}

export function EtMaintenant(props: { donnees: Donnees; maintenant: number; imposes: CreneauImpose[]; jours: string[]; zone: string }) {
  const { donnees, maintenant, imposes, jours } = props;
  const [ouvert, definirOuvert] = useState(false);
  const { points, aRegler } = useControle();
  if (jours.length === 0) return null;

  const aujourdhui = jourDans(maintenant, props.zone !== '' ? props.zone : 'UTC');
  const moment = prochainMomentVide(donnees, maintenant, jours);
  const prochaine = jours.includes(aujourdhui)
    ? elementsDuJour(donnees, aujourdhui, imposes).find((e) => e.tri >= maintenant && Number.isFinite(e.tri) && ('impose' in e || (e.libre.statut !== 'fait' && e.libre.statut !== 'annule')))
    : undefined;
  const avant = avantLeDepart(donnees, maintenant);
  if (!avant && !moment && !prochaine) return null;

  const titre = prochaine ? ('impose' in prochaine ? prochaine.impose.titre : prochaine.libre.titre) : '';
  const heure = prochaine ? ('impose' in prochaine ? prochaine.impose.heure : prochaine.libre.debut) : '';
  const dans = prochaine ? Math.max(0, Math.round((prochaine.tri - maintenant) / 60000)) : 0;
  const quand = (p: Periode, jour: string): string => (jour === aujourdhui ? LIBELLES_PERIODE[p].toLowerCase() : `${jourSemaine(jour)} ${formatDateIso(jour)} · ${LIBELLES_PERIODE[p].toLowerCase()}`);

  // Avant le décollage : ce qu'il reste à régler, au lieu d'une idée de sortie
  if (avant) {
    const decollage = premierDecollageMs(donnees);
    const aTraiter = points.filter((p) => p.niveau === 'attention').slice(0, 4);
    return (
      <section class="carte et-maintenant avant-depart" aria-label="Avant le départ">
        <h2>Avant le départ</h2>
        {decollage !== null && (
          <div class="depart-entete">
            <p class="depart-compte">
              Décollage dans <strong>{libelleReste(decollage - maintenant)}</strong>
            </p>
            <AnneauDepart reste={decollage - maintenant} />
          </div>
        )}
        {prochaine && (
          <p class="et-maintenant-suite">
            <span class="discret">Ensuite{dans > 0 ? ` dans ${formatDureeMin(dans)}` : ''} :</span> <strong>{heure !== '' ? `${heure} · ` : ''}{titre}</strong>
          </p>
        )}
        {aTraiter.length === 0 ? (
          <p class="depart-ok">Tout est en ordre. Bon voyage !</p>
        ) : (
          <ul class="depart-liste">
            {aTraiter.map((p) => (
              <li key={p.cle}>
                <a href={p.lien !== '' ? p.lien : '#/controle'}>
                  <span class="depart-point" aria-hidden="true">
                    !
                  </span>
                  <span class="depart-texte">{p.titre}</span>
                  <span class="depart-chevron" aria-hidden="true">
                    ›
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <a class="lien-carte" href="#/controle">
          {aRegler > aTraiter.length ? `Tout voir (${aRegler} à régler) ›` : 'Tout voir ›'}
        </a>
      </section>
    );
  }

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
