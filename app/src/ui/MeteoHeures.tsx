import { SOURCE_MAREES, SOURCE_METEO, extremesMaree, libelleHeure, niveauUV, reperesDuJour, tempsDuCode, uvMaxDuJour } from '../lib/meteo.ts';
import type { MeteoVille } from '../lib/meteo.ts';
import { PICTO_TEMPS } from './MeteoJour.tsx';
import { Picto } from './Pictos.tsx';

// Le détail d'un jour proche (les 48 prochaines heures) : quelques repères dans la journée, le ressenti, le soleil (UV), le vent.
// Rien ne s'affiche si la prévision heure par heure ne couvre pas ce jour.
export function MeteoHeures(props: { ville: MeteoVille; jour: string }) {
  const heures = props.ville.heures ?? [];
  const reperes = reperesDuJour(heures, props.jour);
  if (reperes.length === 0) return null;
  const uv = uvMaxDuJour(heures, props.jour);
  const niveau = uv !== null ? niveauUV(uv) : null;
  const ressentis = reperes.map((h) => h.ressenti).filter((x): x is number => x !== null);
  const ressentiMax = ressentis.length > 0 ? Math.max(...ressentis) : null;
  const ventMax = Math.max(0, ...reperes.map((h) => h.vent ?? 0));
  return (
    <section class="carte meteo-heures" aria-label="Météo heure par heure">
      <h2>Heure par heure</h2>
      <ol class="meteo-reperes">
        {reperes.map((h) => (
          <li key={h.heure}>
            <span class="meteo-repere-heure">{libelleHeure(h.heure)}</span>
            <Picto nom={PICTO_TEMPS[tempsDuCode(h.code).temps]} taille={20} />
            <span class="meteo-repere-temp">{Math.round(h.temp)}°</span>
            <span class="meteo-repere-pluie discret">{h.pluiePct !== null ? `${Math.round(h.pluiePct)} %` : ''}</span>
          </li>
        ))}
      </ol>
      <ul class="meteo-details">
        {ressentiMax !== null && <li>Ressenti jusqu'à {Math.round(ressentiMax)}° (chaleur et humidité comprises).</li>}
        {niveau && uv !== null && (
          <li>
            Indice UV jusqu'à {Math.round(uv)} : {niveau.niveau}. {niveau.conseil}
          </li>
        )}
        {ventMax >= 25 && <li>Vent soutenu, jusqu'à {Math.round(ventMax)} km/h.</li>}
      </ul>
      <p class="discret">
        Prévision <a href={SOURCE_METEO.lien} target="_blank" rel="noopener noreferrer">{SOURCE_METEO.libelle}</a>, heure locale de la ville.
      </p>
    </section>
  );
}

// Les marées d'un jour (Krabi, Railay) : pleines et basses mers, à environ une heure près. Indicatif : à confirmer sur place.
export function MareesJour(props: { ville: MeteoVille; jour: string }) {
  const points = props.ville.marees ?? [];
  const extremes = extremesMaree(points, props.jour);
  if (extremes.length === 0) return null;
  return (
    <section class="carte marees-jour" aria-label="Marées">
      <h2>Marées (indicatif)</h2>
      <ul class="meteo-details">
        {extremes.map((e) => (
          <li key={e.heure}>
            {e.genre === 'haute' ? 'Mer haute' : 'Mer basse'} vers {libelleHeure(e.heure)}
          </li>
        ))}
      </ul>
      <p class="discret">
        Modèle de prévision, précis à environ une heure près : à confirmer avec le bateau ou l'hôtel avant une traversée à marée basse (Railay Est, Phra Nang).{' '}
        <a href={SOURCE_MAREES.lien} target="_blank" rel="noopener noreferrer">{SOURCE_MAREES.libelle}</a>
      </p>
    </section>
  );
}
