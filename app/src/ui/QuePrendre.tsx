import { useStore } from '../data/store.ts';
import { queFairePrendre } from '../lib/sac.ts';
import type { ElementSac } from '../lib/sac.ts';
import { Ligne } from './EtatApp.tsx';
import { OutilDuJour } from './OutilDuJour.tsx';
import type { ContexteOutil } from './OutilDuJour.tsx';
import { lienListe } from './routeur.ts';

function LigneSac(props: { el: ElementSac; valiseConnue: boolean }) {
  const { el } = props;
  if (!props.valiseConnue || !el.valise) return <Ligne titre={el.texte} valeur="" niveau="neutre" aide={el.pourquoi} />;
  return el.valise.statut === 'oui' ? (
    <Ligne titre={el.texte} valeur={`Dans ta valise : ${el.valise.titre}`} niveau="ok" aide={el.pourquoi} />
  ) : (
    <Ligne titre={el.texte} valeur="Pas trouvé dans ta valise" niveau="attention" aide={el.pourquoi} />
  );
}

// « Que prendre ? » : ce qu'il faut glisser dans le sac pour la journée, d'après le programme et le temps
export function QuePrendre(props: { jour?: string }) {
  return (
    <OutilDuJour titre="Que prendre ?" racine="que-prendre" jour={props.jour}>
      {(c) => <Corps {...c} />}
    </OutilDuJour>
  );
}

function Corps(props: ContexteOutil) {
  const { donnees } = useStore();
  const sac = queFairePrendre(donnees, props.jour, props.imposes, props.lieux, props.conditions, props.affaires, props.contexte);
  return (
    <>
      <section class="carte" aria-label="Le jour">
        <h2>Ce jour-là</h2>
        <p>{sac.resume}</p>
        {!props.conditions && <p class="discret">Sans le temps, je ne peux pas dire s'il faut de la crème solaire ou de quoi se protéger de la pluie : choisis-le ci-dessus.</p>}
      </section>
      <section class="carte" aria-label="Dans le sac">
        <h2>Dans le sac</h2>
        <ul class="lignes">
          {sac.dansLeSac.map((el) => (
            <LigneSac key={el.cle} el={el} valiseConnue={sac.valiseConnue} />
          ))}
        </ul>
        {!sac.valiseConnue && (
          <p class="discret">
            Je ne reconnais rien dans ta liste « À emporter » : je ne peux pas dire ce qui y est. <a href={lienListe('a-emporter')}>Voir la valise</a>
          </p>
        )}
      </section>
      {sac.avantDeSortir.length > 0 && (
        <section class="carte" aria-label="Avant de sortir">
          <h2>Avant de sortir</h2>
          <ul class="lignes">
            {sac.avantDeSortir.map((el) => (
              <LigneSac key={el.cle} el={el} valiseConnue={sac.valiseConnue} />
            ))}
          </ul>
        </section>
      )}
      {sac.consignes.length > 0 && (
        <section class="carte" aria-label="Consignes des lieux">
          <h2>Consignes des lieux</h2>
          <ul class="meteo-details">
            {sac.consignes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <p class="discret">Ce texte vient de la fiche du lieu, avec sa source.</p>
        </section>
      )}
      <p class="discret">Des repères de bon sens à partir du programme et du temps, pas des règles : ajoute ou retire ce que tu veux.</p>
      <a class="lien-discret" href={`#/tenue/${props.jour}`}>
        Quelle tenue mettre ce jour-là ›
      </a>
    </>
  );
}
