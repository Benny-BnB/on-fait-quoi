import { useEffect, useState } from 'preact/hooks';
import { ecrireAccueil, lireAccueil } from '../lib/accueil.ts';
import type { Accueil } from '../lib/accueil.ts';

// L'accueil réglé (quoi, où, en icône ou en widget, dans quel dossier). Il reste dans la mémoire du navigateur de ce téléphone.

function memoire(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // navigation privée, données de sites bloquées…
  }
}

let courant: Accueil = lireAccueil(memoire());
const ecouteurs = new Set<(a: Accueil) => void>();

// Applique un changement (l'une des fonctions de lib/accueil.ts) et le garde
export function changerAccueil(changement: (a: Accueil) => Accueil): void {
  courant = changement(courant);
  ecrireAccueil(memoire(), courant);
  ecouteurs.forEach((f) => f(courant));
}

export function useAccueilRegle(): Accueil {
  const [a, definirA] = useState<Accueil>(courant);
  useEffect(() => {
    ecouteurs.add(definirA);
    definirA(courant);
    return () => {
      ecouteurs.delete(definirA);
    };
  }, []);
  return a;
}
