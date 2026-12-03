import { useEffect } from 'preact/hooks';
import { VILLE_PAR_DEFAUT } from '../lib/villes.ts';
import type { Ville } from '../lib/villes.ts';

// L'app prend les couleurs de la ville où l'on est : boutons, onglet actif, liens (style « Couleurs »).
// Les couleurs de la feuille de style (style.css) sont des valeurs de départ ; ici on pose celles de la ville sur <html>.
// La barre du haut de l'iPhone, elle, suit le style choisi (ui/apparence.ts).
export function appliquerVille(ville: Ville): void {
  const racine = document.documentElement;
  racine.style.setProperty('--accent', ville.couleur);
  racine.style.setProperty('--ville-texte-clair', ville.texteClair);
  racine.style.setProperty('--ville-texte-sombre', ville.texteSombre);
  racine.style.setProperty('--ville', ville.couleur); // la couleur de la ville, même quand le style choisi est monochrome
  racine.dataset.ville = ville.cle;
}

// À appeler depuis un écran qui sait de quelle ville il parle (le jour choisi, par exemple)
export function useVille(ville: Ville | null): void {
  const v = ville ?? VILLE_PAR_DEFAUT;
  useEffect(() => appliquerVille(v), [v.cle, v.couleur]);
}
