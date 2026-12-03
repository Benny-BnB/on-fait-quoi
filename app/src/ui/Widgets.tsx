import type { LigneApercu } from '../lib/apercu.ts';
import { FUSEAU_MAISON, ecartHeures, heureChez, libelleEcart } from '../lib/horloges.ts';
import { Picto } from './Pictos.tsx';
import type { NomPicto } from './Pictos.tsx';

// Les widgets carrés de l'accueil : l'horloge (avec la couronne des secondes), le jour et l'avancement d'une liste.

// Le contour d'un carré arrondi, parcouru dans le sens des aiguilles d'une montre à partir du milieu du haut
const CONTOUR = 'M50 6H74A20 20 0 0 1 94 26V74A20 20 0 0 1 74 94H26A20 20 0 0 1 6 74V26A20 20 0 0 1 26 6Z';

// 60 petits traits autour du carré ; ceux des secondes déjà écoulées sont plus clairs
function CouronneSecondes(props: { secondes: number }) {
  const s = Math.max(0, Math.min(59.99, props.secondes));
  return (
    <svg class="widget-couronne" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <mask id="horloge-ecoule" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
          <path d={CONTOUR} pathLength="60" fill="none" stroke="#fff" stroke-width="12" stroke-dasharray={`${s + 0.5} 100`} />
        </mask>
      </defs>
      <path class="trait" d={CONTOUR} pathLength="60" fill="none" stroke-width="5" stroke-dasharray="0.34 0.66" />
      <path class="trait vif" d={CONTOUR} pathLength="60" fill="none" stroke-width="5" stroke-dasharray="0.34 0.66" mask="url(#horloge-ecoule)" />
    </svg>
  );
}

// L'heure là où l'on est (ou chez soi avant le départ)
export function WidgetHorloge(props: { maintenant: number; fuseau: string; code: string; lieu: string; href: string }) {
  const ecart = props.fuseau !== FUSEAU_MAISON ? libelleEcart(ecartHeures(props.maintenant, props.fuseau)) : '';
  const heure = heureChez(props.maintenant, props.fuseau);
  return (
    <a class="widget widget-horloge" href={props.href} aria-label={`Heure à ${props.lieu} : ${heure}`}>
      <CouronneSecondes secondes={new Date(props.maintenant).getSeconds()} />
      <span class="widget-code">{props.code}</span>
      <span class="widget-heure">{heure}</span>
      {ecart !== '' && <span class="widget-ecart">{ecart}</span>}
    </a>
  );
}

const LIBELLE_JOUR = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' });

// Le jour montré : le nom du jour, le quantième en grand, puis les prochaines choses prévues
export function WidgetJour(props: { jour: string; enCours: boolean; numero: number; lieu: string; lignes: LigneApercu[]; href: string; grand?: boolean }) {
  const date = new Date(`${props.jour}T12:00:00Z`);
  const lignes = props.lignes.slice(0, props.grand ? 3 : 2);
  return (
    <a class="widget widget-jour" href={props.href}>
      <span class="widget-jour-nom">{LIBELLE_JOUR.format(date)}</span>
      <span class="widget-jour-numero">{date.getUTCDate()}</span>
      <span class="widget-jour-suite">
        {props.numero > 0 ? `Jour ${props.numero}` : props.enCours ? "Aujourd'hui" : 'Prochain jour'}
        {props.lieu !== '' && ` · ${props.lieu}`}
      </span>
      {lignes.length === 0 ? (
        <span class="widget-jour-ligne vide">Rien de prévu</span>
      ) : (
        lignes.map((l) => (
          <span class="widget-jour-ligne" key={l.cle}>
            <i aria-hidden="true" />
            <span>{l.heure !== '' ? `${l.heure} ${l.titre}` : l.titre}</span>
          </span>
        ))
      )}
    </a>
  );
}

// L'avancement d'une liste (valise, à faire) : un grand nombre, une légende, une barre
export function WidgetProgression(props: { picto: NomPicto; nombre: number; sur?: number; legende: string; ratio: number; alerte?: boolean; href: string }) {
  const ratio = Math.max(0, Math.min(1, props.ratio));
  return (
    <a class={`widget widget-progres${props.alerte ? ' alerte' : ''}`} href={props.href} aria-label={`${props.nombre}${props.sur !== undefined ? ` sur ${props.sur}` : ''} ${props.legende}`}>
      <Picto nom={props.picto} taille={22} />
      <span class="widget-progres-nombre">
        {props.nombre}
        {props.sur !== undefined && <small>/{props.sur}</small>}
      </span>
      <span class="widget-progres-legende">{props.legende}</span>
      <span class="widget-progres-barre" aria-hidden="true">
        <i style={`width:${Math.round(ratio * 100)}%`} />
      </span>
    </a>
  );
}
