import { useEffect, useState } from 'preact/hooks';
import { EVENEMENT_CONFETTIS, tirerConfettis } from '../lib/confettis.ts';
import type { Confetti } from '../lib/confettis.ts';

// Posé une fois dans l'app : une pluie de confettis à chaque `lancerConfettis()`. Rien n'est affiché si le téléphone demande moins de mouvement.
export function Confettis() {
  const [pluie, definirPluie] = useState<{ id: number; morceaux: Confetti[] } | null>(null);
  useEffect(() => {
    let minuteur: number | undefined;
    let compteur = 0;
    const lancer = () => {
      compteur += 1;
      definirPluie({ id: compteur, morceaux: tirerConfettis(44, Math.random) });
      window.clearTimeout(minuteur);
      minuteur = window.setTimeout(() => definirPluie(null), 3800);
    };
    window.addEventListener(EVENEMENT_CONFETTIS, lancer);
    return () => {
      window.removeEventListener(EVENEMENT_CONFETTIS, lancer);
      window.clearTimeout(minuteur);
    };
  }, []);
  if (!pluie) return null;
  return (
    <div class="confettis" key={pluie.id} aria-hidden="true">
      {pluie.morceaux.map((m, i) => (
        <i
          key={i}
          class={m.rond ? 'rond' : ''}
          style={{ '--x': `${m.gauche}%`, '--dx': `${m.derive}px`, '--rot': `${m.tour}deg`, '--d': `${m.duree}s`, '--delai': `${m.delai}s`, '--c': m.couleur }}
        />
      ))}
    </div>
  );
}
