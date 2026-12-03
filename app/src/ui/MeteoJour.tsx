import { SOURCE_METEO, pluieAnnoncee, resumeMeteo, tempsDuCode } from '../lib/meteo.ts';
import type { JourMeteo, Temps } from '../lib/meteo.ts';
import type { NomPicto } from './Pictos.tsx';
import { Picto } from './Pictos.tsx';

export const PICTO_TEMPS: Record<Temps, NomPicto> = {
  soleil: 'meteo-soleil',
  nuageux: 'meteo-nuageux',
  brouillard: 'meteo-brouillard',
  pluie: 'meteo-pluie',
  orage: 'meteo-orage',
  neige: 'meteo-neige',
};

// La météo d'un jour, en une ligne : le temps, les températures, le risque de pluie, et la source
export function MeteoJour(props: { meteo: JourMeteo; majLe?: number }) {
  const m = props.meteo;
  const maj = props.majLe ? new Date(props.majLe) : null;
  const heure = maj ? `${String(maj.getHours()).padStart(2, '0')}:${String(maj.getMinutes()).padStart(2, '0')}` : '';
  return (
    <div class={`meteo-jour${pluieAnnoncee(m) ? ' pluie' : ''}`}>
      <span class="meteo-picto">
        <Picto nom={PICTO_TEMPS[tempsDuCode(m.code).temps]} taille={22} />
      </span>
      <span class="meteo-texte">
        <strong>{resumeMeteo(m)}</strong>
        <span class="discret">
          Prévision <a href={SOURCE_METEO.lien} target="_blank" rel="noopener noreferrer">{SOURCE_METEO.libelle}</a>
          {heure !== '' && ` · reçue à ${heure}`}
        </span>
      </span>
    </div>
  );
}
