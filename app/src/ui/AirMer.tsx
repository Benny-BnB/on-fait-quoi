import { useMemo } from 'preact/hooks';
import type { Donnees } from '../data/types.ts';
import { SOURCE_AIR, SOURCE_AQI, SOURCE_VAGUES, airDuJour, phraseVagues, vaguesDuJour } from '../lib/airmer.ts';
import { alertesDuJour } from '../lib/alertesJour.ts';
import type { MeteoVille } from '../lib/meteo.ts';
import { libelleHeure, pointMeteoDeLEtape } from '../lib/meteo.ts';
import { etapeDuJour } from '../lib/villes.ts';
import { useMeteo } from './meteo.ts';
import { lienJour } from './routeur.ts';

// Les alertes sérieuses d'un jour (air, soleil très fort, orage), avec la source de chacune. Rien s'il n'y en a pas.
export function AlertesDuJour(props: { ville: MeteoVille | undefined; jour: string }) {
  const alertes = alertesDuJour(props.ville, props.jour);
  if (alertes.length === 0) return null;
  return (
    <section class="message attention alertes-jour" aria-label="Alertes du jour">
      <strong>Alertes du jour</strong>
      <ul>
        {alertes.map((a) => (
          <li key={a.cle}>
            <strong>{a.titre}.</strong> {a.detail}{' '}
            <span class="discret">
              {a.sources.map((s, i) => (
                <span key={s.lien}>
                  {i > 0 ? ' · ' : ''}
                  <a href={s.lien} target="_blank" rel="noopener noreferrer">
                    {s.libelle}
                  </a>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Sur l'accueil : le titre des alertes du jour, avec un lien vers le détail
export function AlertesAccueil(props: { donnees: Donnees; jour: string }) {
  const cache = useMeteo();
  const nomEtape = etapeDuJour(props.jour, props.donnees.etapes)?.nom;
  const point = useMemo(() => (nomEtape ? pointMeteoDeLEtape(nomEtape) : null), [nomEtape]);
  const alertes = alertesDuJour(point ? cache[point.cle] : undefined, props.jour);
  if (alertes.length === 0) return null;
  return (
    <a class="message attention carte-lien alertes-jour" href={lienJour(props.jour)} aria-label="Alertes du jour">
      <strong>Alertes du jour ({alertes.length})</strong>
      <span>{alertes.map((a) => a.titre).join(' · ')}</span>
    </a>
  );
}

// La carte « Air et mer » d'un jour : qualité de l'air (échelle de l'EPA) et vagues, quand la source en donne pour la ville
export function AirMerJour(props: { ville: MeteoVille; jour: string }) {
  const air = airDuJour(props.ville.air ?? [], props.jour);
  const vagues = vaguesDuJour(props.ville.vagues ?? [], props.jour);
  if (!air && !vagues) return null;
  return (
    <section class="carte air-mer" aria-label="Air et mer">
      <h2>Air et mer</h2>
      <ul class="meteo-details">
        {air && (
          <li>
            Air : <strong>{air.categorie.libelle.toLowerCase()}</strong>, indice {air.max} au plus haut (vers {libelleHeure(air.heureMax)})
            {air.meilleur < air.max ? `, ${air.meilleur} vers ${libelleHeure(air.heureMeilleur)}` : ''}. {air.categorie.description}
            {air.pm25Max !== null ? ` Particules fines PM2,5 jusqu'à ${air.pm25Max} µg/m³.` : ''}
          </li>
        )}
        {vagues && <li>{phraseVagues(vagues)} dans la journée.</li>}
      </ul>
      <p class="discret">
        {vagues ? "Prévision de modèle, indicative : à la plage ou à l'embarcadère, les drapeaux et les consignes du sauveteur ou du batelier priment. " : ''}
        Sources :{' '}
        {air && (
          <>
            <a href={SOURCE_AIR.lien} target="_blank" rel="noopener noreferrer">{SOURCE_AIR.libelle}</a>, <a href={SOURCE_AQI.lien} target="_blank" rel="noopener noreferrer">{SOURCE_AQI.libelle}</a>
            {vagues ? ', ' : '.'}
          </>
        )}
        {vagues && (
          <>
            <a href={SOURCE_VAGUES.lien} target="_blank" rel="noopener noreferrer">{SOURCE_VAGUES.libelle}</a>.
          </>
        )}
      </p>
    </section>
  );
}
