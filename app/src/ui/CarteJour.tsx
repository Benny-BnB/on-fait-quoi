import { useMemo, useState } from 'preact/hooks';
import type { ItineraireJour } from '../lib/itineraire.ts';
import { SOURCE_CARTE, TAILLE_TUILE, cadrer, positionDansCadre, reperesDeLaCarte, tuilesDuCadre } from '../lib/carte.ts';

const LARGEUR = 480;
const HAUTEUR = 320;

// La carte du jour : les lieux du programme sur une carte OpenStreetMap, numérotés dans l'ordre. Fermée au départ : les tuiles de la carte
// ne sont demandées (à tile.openstreetmap.org) que quand on l'ouvre. Sans connexion, le fond reste gris et la liste numérotée sert de plan.
export function CarteJour(props: { itineraire: ItineraireJour }) {
  const [ouverte, definirOuverte] = useState(false);
  const [echecs, definirEchecs] = useState(0);
  const reperes = useMemo(() => reperesDeLaCarte(props.itineraire), [props.itineraire]);
  const cadre = useMemo(() => cadrer(reperes.map((r) => r.point), LARGEUR, HAUTEUR), [reperes]);
  if (reperes.length === 0 || !cadre) return null;
  const tuiles = ouverte ? tuilesDuCadre(cadre) : [];
  const horsLigne = ouverte && tuiles.length > 0 && echecs >= tuiles.length;
  const points = reperes.map((r) => positionDansCadre(r.point, cadre));
  return (
    <details class="carte repli carte-du-jour" onToggle={(e) => definirOuverte((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>
        <span class="repli-titre">Carte du jour</span>
        <span class="repli-detail">{props.itineraire.arrets.length} lieu{props.itineraire.arrets.length > 1 ? 'x' : ''}</span>
      </summary>
      <div class="repli-corps">
        {ouverte && (
          <svg class="carte-svg" viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`} role="img" aria-label="Carte des lieux du jour, numérotés dans l'ordre">
            <rect width={LARGEUR} height={HAUTEUR} class="carte-fond" />
            {tuiles.map((t) => (
              <image key={`${t.x}/${t.y}`} href={t.url} x={t.gauche} y={t.haut} width={TAILLE_TUILE} height={TAILLE_TUILE} onError={() => definirEchecs((n) => n + 1)} />
            ))}
            <polyline class="carte-trace" points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" />
            {reperes.map((r, i) => {
              const p = points[i]!;
              return r.logement ? (
                <g key="logement" transform={`translate(${p.x} ${p.y})`}>
                  <rect class="carte-logement" x="-15" y="-15" width="30" height="30" rx="8" />
                  <path class="carte-logement-pic" d="M-8 0 L0 -8 L8 0 M-5.5 -2 V7 H5.5 V-2" />
                </g>
              ) : (
                <g key={`${r.numero}`} transform={`translate(${p.x} ${p.y})`}>
                  <circle class="carte-repere" r="16" />
                  <text class="carte-numero" text-anchor="middle" dominant-baseline="central">
                    {r.numero}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
        {horsLigne && <p class="discret">Pas de connexion : le fond de carte ne s'affiche pas. La liste ci-dessous donne l'ordre des lieux.</p>}
        <ol class="carte-liste">
          {reperes.map((r) => (
            <li key={r.numero ?? 'logement'}>
              <span class={`carte-puce${r.logement ? ' logement' : ''}`} aria-hidden="true">
                {r.logement ? '⌂' : r.numero}
              </span>
              <span>{r.logement ? `${r.nom} (départ)` : r.nom}</span>
            </li>
          ))}
        </ol>
        <p class="discret">
          Ouvrir la carte demande le fond de carte à OpenStreetMap (zone du jour, sans rien d'autre).{' '}
          <a href={SOURCE_CARTE.lien} target="_blank" rel="noopener noreferrer">{SOURCE_CARTE.libelle}</a>
        </p>
      </div>
    </details>
  );
}
