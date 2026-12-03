import { FONDS, LIBELLES_FOND, LIBELLES_STYLE, LIBELLES_TAILLE, STYLES, TAILLES } from '../lib/apparence.ts';
import { choisirApparence, useApparence } from './apparence.ts';
import { IconeApp } from './Pictos.tsx';

// L'écran « Apparence » : le style (matière des cartes et des icônes) et le fond d'écran. Le choix se voit tout de suite.
export function ChoixApparence() {
  const a = useApparence();
  return (
    <>
      <p class="section-titre">Style</p>
      <div class="choix" role="radiogroup" aria-label="Style">
        {STYLES.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={a.style === s} class={`choix-carte${a.style === s ? ' actif' : ''}`} onClick={() => choisirApparence({ style: s })}>
            <span class={`apercu-style skin-${s}`} aria-hidden="true">
              <IconeApp nom="programme" />
              <IconeApp nom="valise" />
              <IconeApp nom="change" />
            </span>
            <span class="choix-titre">{LIBELLES_STYLE[s].titre}</span>
            <span class="choix-detail">{LIBELLES_STYLE[s].detail}</span>
          </button>
        ))}
      </div>

      <p class="section-titre">Fond d'écran</p>
      <div class="choix" role="radiogroup" aria-label="Fond d'écran">
        {FONDS.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={a.fond === f} class={`choix-carte${a.fond === f ? ' actif' : ''}`} onClick={() => choisirApparence({ fond: f })}>
            <span class={`apercu-fond apercu-${f}`} aria-hidden="true" />
            <span class="choix-titre">{LIBELLES_FOND[f].titre}</span>
            <span class="choix-detail">{LIBELLES_FOND[f].detail}</span>
          </button>
        ))}
      </div>
      <p class="section-titre">Taille du texte</p>
      <div class="choix" role="radiogroup" aria-label="Taille du texte">
        {TAILLES.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={a.taille === t} class={`choix-carte${a.taille === t ? ' actif' : ''}`} onClick={() => choisirApparence({ taille: t })}>
            <span class="choix-titre">{LIBELLES_TAILLE[t].titre}</span>
            <span class="choix-detail">{LIBELLES_TAILLE[t].detail}</span>
          </button>
        ))}
      </div>
      <p class="note">Ce choix reste sur ce téléphone. Il ne change rien à tes données.</p>
    </>
  );
}
