import { useState } from 'preact/hooks';
import type { PhotoLieu as Photo } from '../lib/photos.ts';

// La photo d'un lieu, avec son auteur et sa licence (obligatoires avec ces licences libres). Elle vient de Wikimedia quand on ouvre la fiche :
// sans connexion elle ne s'affiche pas, et la fiche reste complète. Le site d'origine ne reçoit pas l'adresse de l'app (referrerpolicy).
export function PhotoLieu(props: { photo: Photo; nom: string }) {
  const [echec, definirEchec] = useState(false);
  const p = props.photo;
  if (echec) return null;
  return (
    <figure class="photo-lieu">
      <img
        src={p.url}
        width={p.largeur > 0 ? p.largeur : undefined}
        height={p.hauteur > 0 ? p.hauteur : undefined}
        alt={`Photo : ${props.nom}`}
        loading="lazy"
        decoding="async"
        crossOrigin="anonymous"
        referrerPolicy="no-referrer"
        onError={() => definirEchec(true)}
      />
      <figcaption class="discret">
        Photo : {p.auteur} ·{' '}
        <a href={p.licenceUrl !== '' ? p.licenceUrl : p.pageUrl} target="_blank" rel="noopener noreferrer">
          {p.licence}
        </a>{' '}
        ·{' '}
        <a href={p.pageUrl} target="_blank" rel="noopener noreferrer">
          Wikimedia Commons
        </a>
      </figcaption>
    </figure>
  );
}
