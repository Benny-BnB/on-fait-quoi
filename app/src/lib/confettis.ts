// Une pluie de confettis quand on termine quelque chose (une liste entière cochée).
// Ici seulement le tirage des morceaux (testable) ; le dessin est dans ui/Confettis.tsx.

export const EVENEMENT_CONFETTIS = 'on-fait-quoi:confettis';
export const COULEURS_CONFETTIS = ['#ff4f9a', '#ffb347', '#2dd4bf', '#ffd23f', '#6cb8ff', '#b28cff'];

export type Confetti = {
  gauche: number; // position de départ, en % de la largeur
  derive: number; // décalage de côté pendant la chute, en px
  tour: number; // rotation totale, en degrés
  duree: number; // secondes
  delai: number; // secondes
  couleur: string;
  rond: boolean;
};

// `alea` rend un nombre entre 0 (inclus) et 1 (exclu) : Math.random en vrai, une suite fixe dans les tests
export function tirerConfettis(nombre: number, alea: () => number): Confetti[] {
  const entre = (a: number, b: number): number => a + alea() * (b - a);
  const morceaux: Confetti[] = [];
  for (let i = 0; i < nombre; i++) {
    morceaux.push({
      gauche: entre(2, 98),
      derive: entre(-70, 70),
      tour: entre(240, 900) * (alea() < 0.5 ? -1 : 1),
      duree: entre(1.9, 3.1),
      delai: entre(0, 0.5),
      couleur: COULEURS_CONFETTIS[Math.floor(alea() * COULEURS_CONFETTIS.length) % COULEURS_CONFETTIS.length] ?? '#ffd23f',
      rond: alea() < 0.3,
    });
  }
  return morceaux;
}

export function lancerConfettis(): void {
  window.dispatchEvent(new Event(EVENEMENT_CONFETTIS));
}
