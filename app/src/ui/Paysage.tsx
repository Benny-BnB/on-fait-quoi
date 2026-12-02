import type { ComponentChildren } from 'preact';
import { LIBELLES_MOMENT } from '../lib/villes.ts';
import type { CleVille, Moment, Ville } from '../lib/villes.ts';

// Un paysage dessiné à la main (SVG, aucune image à télécharger) : un par ville, éclairé selon l'heure.
// Les couleurs viennent de la feuille de style (.paysage.matin, .jour, .soir, .nuit) : le même dessin sert aux quatre lumières.
// Tout est décoratif : le texte utile (ville, jour) est dans les autocollants posés dessus.

const ETOILES: [number, number, number][] = [
  [28, 20, 1.4], [64, 44, 1], [102, 16, 1.2], [148, 34, 1], [190, 12, 1.4], [236, 30, 1], [262, 14, 1.2], [352, 52, 1], [372, 22, 1.4], [334, 12, 1],
];

// Un palmier : pied en (0,0), environ 85 de haut, penché vers la droite
function Palmier(props: { x: number; y: number; echelle?: number; miroir?: boolean }) {
  const e = props.echelle ?? 1;
  return (
    <g class="pres" transform={`translate(${props.x} ${props.y}) scale(${props.miroir ? -e : e} ${e})`}>
      <path d="M0 0C3-22 6-40 14-58" fill="none" stroke="var(--pres)" stroke-width="3.6" stroke-linecap="round" />
      <path d="M14-58Q-4-76-22-62Q-4-66 14-58Z" />
      <path d="M14-58Q4-88-10-84Q6-76 14-58Z" />
      <path d="M14-58Q16-92 30-90Q22-76 14-58Z" />
      <path d="M14-58Q34-86 52-74Q34-72 14-58Z" />
      <path d="M14-58Q42-70 54-48Q36-58 14-58Z" />
      <circle cx="12" cy="-56" r="2.6" />
      <circle cx="17.5" cy="-55" r="2.6" />
    </g>
  );
}

function Vagues(props: { y: number }) {
  const lignes = [0, 12, 24].map((d, i) => (
    <path key={i} class="vague" d={`M${i * 14 - 20} ${props.y + d}q12-7 24 0t24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0 24 0`} fill="none" stroke-width="1.6" stroke-linecap="round" />
  ));
  return <g>{lignes}</g>;
}

// Un prang de temple (tour en gradins), pied en (0,0), 70 de haut
function Prang(props: { x: number; y: number; echelle?: number }) {
  const e = props.echelle ?? 1;
  return (
    <g class="pres" transform={`translate(${props.x} ${props.y}) scale(${e})`}>
      <path d="M0-72L5-54H9L7-42H13L11-28H18L16-14H22L24 0H-24L-22-14H-16L-18-28H-11L-13-42H-7L-9-54H-5Z" />
      <path d="M0-90V-70" stroke="var(--pres)" stroke-width="2" stroke-linecap="round" />
    </g>
  );
}

function Bateau(props: { x: number; y: number; echelle?: number }) {
  const e = props.echelle ?? 1;
  return (
    <g class="pres" transform={`translate(${props.x} ${props.y}) scale(${e})`}>
      <path d="M-22 0Q-14 7 0 7T26 0L22-3H-18Z" />
      <path d="M26-1L50-9" stroke="var(--pres)" stroke-width="2" stroke-linecap="round" />
      <path d="M-4-3V-14H6V-3Z" />
    </g>
  );
}

const SCENES: Record<CleVille, () => ComponentChildren> = {
  // Sans ville connue : mer, sable, palmier
  voyage: () => (
    <>
      <path class="loin" d="M214 96Q244 66 280 96Z" />
      <rect class="mer" y="96" width="390" height="44" />
      <path class="reflet" d="M262 104h44M272 112h26M280 120h12" fill="none" stroke-width="3" stroke-linecap="round" />
      <Vagues y={104} />
      <path class="sable" d="M0 140V118Q70 102 140 120Q200 134 240 140Z" />
      <Palmier x={64} y={124} echelle={1.15} />
    </>
  ),

  // Bangkok : temple en gradins devant les tours, fleuve et bateau
  bangkok: () => (
    <>
      <path class="loin" d="M0 100V76h16V62h14V80h10V68h14V84h12V58h12V90h14V72h12V100ZM236 100V70h14V54h12V74h12V62h14V88h14V76h14V66h16V100Z" />
      <Prang x={150} y={104} echelle={1.05} />
      <Prang x={104} y={104} echelle={0.55} />
      <Prang x={196} y={104} echelle={0.55} />
      <path class="pres" d="M84 104H216V112H84Z" />
      <rect class="mer" y="108" width="390" height="32" />
      <Vagues y={116} />
      <Bateau x={290} y={122} echelle={0.9} />
    </>
  ),

  // Pattaya : baie, immeubles au loin, voilier, palmier
  pattaya: () => (
    <>
      <path class="loin" d="M0 98V78h12V60h12V80h10V70h12V98ZM330 98V82h10V68h12V84h14V74h10V98Z" />
      <path class="loin" d="M120 96Q146 74 176 96Z" />
      <rect class="mer" y="96" width="390" height="44" />
      <path class="reflet" d="M262 104h44M272 112h26" fill="none" stroke-width="3" stroke-linecap="round" />
      <Vagues y={106} />
      <path class="pres" d="M214 98H252L246 104H220Z" />
      <path d="M232 98V74L250 96Z" fill="#fff" opacity="0.92" />
      <path d="M229 98V80L216 96Z" fill="#fff" opacity="0.7" />
      <path class="sable" d="M0 140V124Q90 110 190 126T390 122V140Z" />
      <Palmier x={316} y={128} echelle={0.95} miroir />
    </>
  ),

  // Krabi : falaises calcaires qui sortent de la mer, bateau à longue queue
  krabi: () => (
    <>
      <path class="loin" d="M14 98C12 76 20 62 34 62C48 62 54 78 52 98ZM300 98C298 70 308 50 326 50C346 50 352 76 350 98Z" />
      <path class="pres" d="M64 100C60 64 70 30 94 26C120 24 130 60 126 100ZM150 100C150 74 162 54 180 56C198 58 204 82 202 100ZM232 100C230 52 246 14 272 12C300 12 308 56 304 100Z" />
      <rect class="mer" y="100" width="390" height="40" />
      <path class="reflet" d="M320 108h40M330 116h22" fill="none" stroke-width="3" stroke-linecap="round" />
      <Vagues y={110} />
      <Bateau x={160} y={122} echelle={1} />
    </>
  ),

  // Railay : grand rocher, plage en arc, palmier
  railay: () => (
    <>
      <path class="loin" d="M0 96Q40 74 78 96Z" />
      <path class="pres" d="M236 140V64Q238 30 272 24L312 20Q352 20 372 48L390 60V140Z" />
      <rect class="mer" y="98" width="390" height="42" />
      <path class="reflet" d="M70 106h40M80 114h22" fill="none" stroke-width="3" stroke-linecap="round" />
      <Vagues y={108} />
      <path class="sable" d="M0 140V112Q110 100 190 124Q220 134 246 140Z" />
      <Palmier x={44} y={122} echelle={1.1} />
    </>
  ),

  // Dubaï : tours, la plus haute au centre, dunes devant
  dubai: () => (
    <>
      <path class="loin" d="M0 104V80h12V66h10V84h12V70h10V90h12V60h8V92h12V78h10V104ZM250 104V82h10V64h10V84h12V72h10V90h14V76h12V68h12V104Z" />
      <path class="pres" d="M190 2L191.6 22H192.8L194.2 46H196.6L198.8 74H201.6L204.6 108H175.4L178.4 74H181.2L183.4 46H185.8L187.2 22H188.4Z" />
      <path class="pres" d="M132 108V70L146 60V108ZM150 108V84H162V108ZM222 108V82H236V108ZM240 108V62L254 58V108Z" />
      <path class="pres" d="M296 108Q294 66 318 46Q322 78 332 108Z" />
      <path class="loin" d="M96 108V84H108V108Z" />
      <path class="sable" d="M0 140V122Q70 106 150 124T320 128T390 118V140Z" />
    </>
  ),
};

// Le décor complet d'une ville, à une heure donnée
export function Paysage(props: { ville: Ville; moment: Moment; compact?: boolean; children?: ComponentChildren }) {
  const { ville, moment } = props;
  const astre =
    moment === 'nuit' ? { cx: 214, cy: 34, r: 13 } : moment === 'jour' ? { cx: 208, cy: 32, r: 17 } : { cx: 214, cy: 92, r: 24 }; // à gauche de l'autocollant « Jour »
  return (
    <div class={`paysage ${moment} v-${ville.cle}${props.compact ? ' compact' : ''}`} role="img" aria-label={`Paysage de ${ville.nom}, ${LIBELLES_MOMENT[moment]}`}>
      <svg viewBox="0 0 390 140" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        {moment === 'nuit' && (
          <g class="etoile">
            {ETOILES.map(([x, y, r]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
            ))}
          </g>
        )}
        <circle class="astre" cx={astre.cx} cy={astre.cy} r={astre.r} />
        {(moment === 'matin' || moment === 'jour') && (
          <g class="nuage">
            <ellipse cx="86" cy="32" rx="26" ry="7" />
            <ellipse cx="104" cy="26" rx="16" ry="7" />
            <ellipse cx="226" cy="50" rx="22" ry="6" />
            <ellipse cx="240" cy="45" rx="12" ry="5.5" />
          </g>
        )}
        {SCENES[ville.cle]()}
      </svg>
      {props.children}
    </div>
  );
}
