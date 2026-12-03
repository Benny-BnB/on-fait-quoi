// Le contrôle « avant le départ », calculé une fois pour l'accueil (pastille, carte) et pour l'écran lui-même.

import { useMemo } from 'preact/hooks';
import { tousLesLieux } from '../data/lieux-publics.ts';
import { toutesLesFichesPratique } from '../data/pratique-publique.ts';
import { useStore } from '../data/store.ts';
import { nombreARegler, pointsControle, type PointControle } from '../lib/controle.ts';
import { aujourdhuiIso } from '../lib/temps.ts';

export function useControle(): { points: PointControle[]; aRegler: number } {
  const { donnees, meta } = useStore();
  const aujourdhui = aujourdhuiIso();
  const lieux = useMemo(() => tousLesLieux(donnees), [donnees]);
  const pratique = useMemo(() => toutesLesFichesPratique(donnees), [donnees]);
  const points = useMemo(() => pointsControle(donnees, lieux, pratique, meta, aujourdhui), [donnees, lieux, pratique, meta, aujourdhui]);
  return { points, aRegler: nombreARegler(points) };
}
