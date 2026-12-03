import { useEffect, useState } from 'preact/hooks';
import { COEFFICIENT_TAILLE, COULEUR_BARRE, ecrireApparence, lireApparence, teinteDe } from '../lib/apparence.ts';
import type { Apparence } from '../lib/apparence.ts';

// L'apparence choisie (style + fond) est posée sur <html> : data-style, data-fond et data-teinte (sombre ou clair).
// La feuille de style fait le reste. Le choix reste dans la mémoire du navigateur de ce téléphone.

function memoire(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // navigation privée, données de sites bloquées…
  }
}

let courante: Apparence = lireApparence(memoire());
const ecouteurs = new Set<(a: Apparence) => void>();

const iphoneEnSombre = (): boolean => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;

export function appliquerApparence(a: Apparence = courante): void {
  const racine = document.documentElement;
  const teinte = teinteDe(a.style, iphoneEnSombre());
  racine.dataset.style = a.style;
  racine.dataset.fond = a.fond;
  racine.dataset.teinte = teinte;
  racine.style.setProperty('--ta', String(COEFFICIENT_TAILLE[a.taille]));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COULEUR_BARRE[teinte]);
}

// À appeler une fois au démarrage, avant d'afficher quoi que ce soit : l'écran apparaît tout de suite dans le bon style
export function demarrerApparence(): void {
  appliquerApparence();
  // Le style « Couleurs » suit le réglage clair / sombre de l'iPhone, même app ouverte
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => appliquerApparence());
}

export function choisirApparence(partiel: Partial<Apparence>): void {
  courante = { ...courante, ...partiel };
  ecrireApparence(memoire(), courante);
  appliquerApparence();
  ecouteurs.forEach((f) => f(courante));
}

export function useApparence(): Apparence {
  const [a, definirA] = useState<Apparence>(courante);
  useEffect(() => {
    ecouteurs.add(definirA);
    definirA(courante);
    return () => {
      ecouteurs.delete(definirA);
    };
  }, []);
  return a;
}
