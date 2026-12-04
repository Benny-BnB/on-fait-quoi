import { useMemo } from 'preact/hooks';
import type { Donnees } from '../data/types.ts';
import { heureDeLaVille, phrasePluieProche, pointMeteoDeLEtape, prochainePluie } from '../lib/meteo.ts';
import { etapeDuJour } from '../lib/villes.ts';
import { lienQuoiFaire } from './routeur.ts';
import { useMeteo } from './meteo.ts';

// Prévision trop ancienne (plus de 6 h, par exemple hors connexion depuis longtemps) : on ne dit rien plutôt que de se tromper
const AGE_MAX_BANDEAU_MS = 6 * 3_600_000;

// Bandeau de l'accueil : « Pluie annoncée vers 15 h (dans 2 h) », avec un lien vers des idées à l'abri. Rien s'il ne pleut pas bientôt.
export function PluieProche(props: { donnees: Donnees; maintenant: number; jour: string }) {
  const cache = useMeteo();
  const nomEtape = etapeDuJour(props.jour, props.donnees.etapes)?.nom;
  const point = useMemo(() => (nomEtape ? pointMeteoDeLEtape(nomEtape) : null), [nomEtape]);
  const ville = point ? cache[point.cle] : undefined;
  if (!ville?.heures || ville.decalageS === undefined) return null;
  if (props.maintenant - ville.chargeLe > AGE_MAX_BANDEAU_MS) return null;
  const pluie = prochainePluie(ville.heures, heureDeLaVille(props.maintenant, ville.decalageS));
  if (!pluie) return null;
  const recu = new Date(ville.chargeLe);
  const heureRecu = `${String(recu.getHours()).padStart(2, '0')}:${String(recu.getMinutes()).padStart(2, '0')}`;
  return (
    <a class="message attention carte-lien pluie-proche" href={lienQuoiFaire(props.jour)} aria-label="Pluie bientôt">
      <strong>{phrasePluieProche(pluie)}</strong>
      <span>Touche ici pour des idées à l'abri. Prévision reçue à {heureRecu}.</span>
    </a>
  );
}
