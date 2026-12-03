import { useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { useStore } from '../data/store.ts';
import { IconeApp } from './Pictos.tsx';
import type { NomPicto } from './Pictos.tsx';
import { useMiseAJour } from './maj.ts';

// Page : bandeau du haut + contenu, avec les avertissements communs à tous les écrans
export function Page(props: {
  titre: string;
  retour?: { href: string; libelle: string };
  titreCache?: boolean; // le titre reste lu par les lecteurs d'écran mais ne s'affiche pas (écran d'accueil)
  children: ComponentChildren;
}) {
  const { erreurStockage } = useStore();
  const installerMaj = useMiseAJour();
  return (
    <>
      <header class={`entete${props.titreCache ? ' entete-cachee' : ''}`}>
        {props.retour && (
          <a class="retour" href={props.retour.href}>
            ‹ {props.retour.libelle}
          </a>
        )}
        <h1>{props.titre}</h1>
      </header>
      <main class="contenu">
        {installerMaj && (
          <section class="carte maj" role="status">
            <p>Une nouvelle version de l'app est prête.</p>
            <button type="button" class="bouton" onClick={installerMaj}>
              Mettre à jour
            </button>
          </section>
        )}
        {erreurStockage && (
          <div class="message erreur" role="alert">
            {erreurStockage}
          </div>
        )}
        {props.children}
      </main>
    </>
  );
}

export function Champ(props: { etiquette: string; aide?: string; children: ComponentChildren }) {
  return (
    <label class="champ">
      <span class="champ-etiquette">{props.etiquette}</span>
      {props.children}
      {props.aide && <span class="champ-aide">{props.aide}</span>}
    </label>
  );
}

export function ListeErreurs(props: { erreurs: string[] }) {
  if (props.erreurs.length === 0) return null;
  return (
    <div class="message erreur" role="alert">
      <strong>À corriger :</strong>
      <ul>
        {props.erreurs.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </div>
  );
}

// Suppression en deux touches : on demande toujours confirmation
export function BoutonConfirme(props: { libelle: string; question: string; oui: string; onConfirme: () => void }) {
  const [ouvert, definirOuvert] = useState(false);
  if (!ouvert) {
    return (
      <button type="button" class="bouton danger" onClick={() => definirOuvert(true)}>
        {props.libelle}
      </button>
    );
  }
  return (
    <div class="confirmation" role="alertdialog" aria-label={props.question}>
      <p>{props.question}</p>
      <div class="rangee">
        <button type="button" class="bouton danger" onClick={props.onConfirme}>
          {props.oui}
        </button>
        <button type="button" class="bouton secondaire" onClick={() => definirOuvert(false)}>
          Non, garder
        </button>
      </div>
    </div>
  );
}

// Une carte repliée : on ne voit que son titre (et un petit détail), le reste s'ouvre d'une touche
export function Repli(props: { titre: string; detail?: string; ouvert?: boolean; children: ComponentChildren }) {
  return (
    <details class="carte repli" open={props.ouvert}>
      <summary>
        <span class="repli-titre">{props.titre}</span>
        {props.detail !== undefined && props.detail !== '' && <span class="repli-detail">{props.detail}</span>}
      </summary>
      <div class="repli-corps">{props.children}</div>
    </details>
  );
}

// Une ligne de liste groupée : un titre, un petit texte gris, une valeur à droite, une flèche
export function Rang(props: { href: string; titre: string; detail?: string; valeur?: string | number; alerte?: boolean; principal?: boolean; picto?: NomPicto }) {
  return (
    <a class={`rang${props.alerte ? ' alerte' : ''}${props.principal ? ' rang-principal' : ''}`} href={props.href}>
      {props.picto && <IconeApp nom={props.picto} petite />}
      <span class="rang-texte">
        <span class="rang-titre">{props.titre}</span>
        {props.detail !== undefined && props.detail !== '' && <span class="rang-detail">{props.detail}</span>}
      </span>
      {props.valeur !== undefined && props.valeur !== '' && <span class="rang-valeur">{props.valeur}</span>}
    </a>
  );
}
