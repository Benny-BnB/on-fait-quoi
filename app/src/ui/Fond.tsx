import type { Moment, Ville } from '../lib/villes.ts';
import { PaysageDessin } from './Paysage.tsx';
import { useApparence } from './apparence.ts';

// Le fond d'écran, derrière toute l'app (comme le fond d'un iPhone). Dessiné en SVG et en CSS : rien à télécharger.
// Les couleurs viennent de la feuille de style (.fond-lune, .fond-ville…), donc elles suivent le style sombre ou clair.

// Un petit générateur de hasard : la même lune à chaque ouverture
function hasard(graine: number): () => number {
  let a = graine;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LUNE = { cx: 292, cy: 590, r: 285 };

const CRATERES = (() => {
  const alea = hasard(20261203);
  const liste: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < 56; i++) {
    const angle = alea() * Math.PI * 2;
    const dist = Math.sqrt(alea()) * LUNE.r * 0.9;
    liste.push({ x: LUNE.cx + Math.cos(angle) * dist, y: LUNE.cy + Math.sin(angle) * dist, r: 3 + alea() ** 2.2 * 24 });
  }
  return liste;
})();

const MERS = [
  { x: -70, y: -90, rx: 100, ry: 72, rot: -20 },
  { x: 62, y: -34, rx: 72, ry: 56, rot: 15 },
  { x: -18, y: 84, rx: 112, ry: 60, rot: -8 },
  { x: -126, y: 22, rx: 62, ry: 46, rot: 30 },
  { x: 96, y: 112, rx: 84, ry: 50, rot: -25 },
];

const ETOILES: [number, number, number][] = [
  [34, 70, 1.1],
  [88, 150, 0.9],
  [150, 52, 1.2],
  [58, 260, 0.9],
  [210, 118, 0.8],
  [24, 400, 1],
];

function Lune() {
  return (
    <svg viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" focusable="false">
      <defs>
        <linearGradient id="lune-ciel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style="stop-color:var(--lune-ciel-haut)" />
          <stop offset="1" style="stop-color:var(--lune-ciel-bas)" />
        </linearGradient>
        <radialGradient id="lune-corps" cx="0.32" cy="0.28" r="0.95">
          <stop offset="0" style="stop-color:var(--lune-1)" />
          <stop offset="0.42" style="stop-color:var(--lune-2)" />
          <stop offset="0.8" style="stop-color:var(--lune-3)" />
          <stop offset="1" style="stop-color:var(--lune-4)" />
        </radialGradient>
        <radialGradient id="lune-mer">
          <stop offset="0" style="stop-color:var(--lune-creux)" stop-opacity="0.55" />
          <stop offset="0.6" style="stop-color:var(--lune-creux)" stop-opacity="0.3" />
          <stop offset="1" style="stop-color:var(--lune-creux)" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="lune-crat" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color:var(--lune-creux);stop-opacity:0.4" />
          <stop offset="0.55" style="stop-color:var(--lune-creux);stop-opacity:0.14" />
          <stop offset="1" style="stop-color:var(--lune-creux);stop-opacity:0.03" />
        </linearGradient>
        <radialGradient id="lune-limbe" cx="0.4" cy="0.36" r="0.7">
          <stop offset="0.55" style="stop-color:#000;stop-opacity:0" />
          <stop offset="1" style="stop-color:#000;stop-opacity:var(--lune-limbe)" />
        </radialGradient>
        <clipPath id="lune-clip">
          <circle cx={LUNE.cx} cy={LUNE.cy} r={LUNE.r} />
        </clipPath>
      </defs>
      <rect width="390" height="844" fill="url(#lune-ciel)" />
      <g class="etoile">
        {ETOILES.map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <circle cx={LUNE.cx} cy={LUNE.cy} r={LUNE.r} fill="url(#lune-corps)" />
      <g clip-path="url(#lune-clip)">
        {MERS.map((m) => (
          <ellipse key={`${m.x}-${m.y}`} cx={LUNE.cx + m.x} cy={LUNE.cy + m.y} rx={m.rx} ry={m.ry} transform={`rotate(${m.rot} ${LUNE.cx + m.x} ${LUNE.cy + m.y})`} fill="url(#lune-mer)" />
        ))}
        <g class="crateres">
          {CRATERES.map((c) => (
            <g key={`${Math.round(c.x)}-${Math.round(c.y)}`}>
              <circle cx={c.x} cy={c.y} r={c.r} fill="url(#lune-crat)" />
              <circle cx={c.x + c.r * 0.07} cy={c.y + c.r * 0.07} r={c.r} fill="none" stroke="var(--lune-bord)" stroke-width="0.7" />
            </g>
          ))}
        </g>
        <circle cx={LUNE.cx} cy={LUNE.cy} r={LUNE.r} fill="url(#lune-limbe)" />
      </g>
    </svg>
  );
}

export function Fond(props: { ville: Ville; moment: Moment }) {
  const { fond } = useApparence();
  return (
    <div class={`fond-ecran fond-${fond}`} aria-hidden="true">
      {fond === 'lune' && <Lune />}
      {fond === 'ville' && (
        <div class={`paysage ${props.moment} v-${props.ville.cle}`}>
          <PaysageDessin ville={props.ville} moment={props.moment} />
        </div>
      )}
    </div>
  );
}
