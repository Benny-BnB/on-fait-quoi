import { composerTenue } from '../lib/tenue.ts';
import type { PieceTenue, Quand } from '../lib/tenue.ts';
import { Ligne } from './EtatApp.tsx';
import { OutilDuJour } from './OutilDuJour.tsx';
import { lienListe } from './routeur.ts';

const TITRES: Record<Quand, string> = { journee: 'Pour la journée', soir: 'Pour le soir', 'au-cas-ou': 'Au cas où' };

function Groupe(props: { quand: Quand; pieces: PieceTenue[] }) {
  const lignes = props.pieces.filter((p) => p.quand === props.quand);
  if (lignes.length === 0) return null;
  return (
    <section class="carte" aria-label={TITRES[props.quand]}>
      <h2>{TITRES[props.quand]}</h2>
      <ul class="lignes">
        {lignes.map((p) => (
          <Ligne key={p.role} titre={p.etiquette} valeur={p.choix.titre} niveau="ok" aide={p.pourquoi} />
        ))}
      </ul>
    </section>
  );
}

// « Tenue » : d'après le temps du jour et le programme, ce qu'il y a de mieux dans la valise pour s'habiller
export function Tenue(props: { jour?: string }) {
  return (
    <OutilDuJour titre="Tenue" racine="tenue" jour={props.jour}>
      {({ jour, conditions, contexte, affaires }) => {
        if (affaires.length === 0) {
          return (
            <section class="carte">
              <p>Ta liste « À emporter » est vide : je n'ai rien à choisir.</p>
              <a class="bouton" href={lienListe('a-emporter')}>
                Remplir la valise
              </a>
            </section>
          );
        }
        if (!conditions) return null;
        const tenue = composerTenue(conditions, affaires, contexte);
        if (tenue.etat === 'rien-reconnu') {
          return (
            <section class="carte">
              <p>Je ne reconnais aucun vêtement dans ta liste « À emporter ». J'ai besoin de mots simples dans le titre : « T-shirts », « short », « pantalon », « sandales », « veste »…</p>
              <a class="bouton secondaire" href={lienListe('a-emporter')}>
                Voir la valise
              </a>
            </section>
          );
        }
        return (
          <>
            <Groupe quand="journee" pieces={tenue.pieces} />
            <Groupe quand="soir" pieces={tenue.pieces} />
            <Groupe quand="au-cas-ou" pieces={tenue.pieces} />
            {tenue.manques.length > 0 && (
              <section class="carte" aria-label="Pas dans ta valise">
                <h2>Pas dans ta valise</h2>
                <ul class="lignes">
                  {tenue.manques.map((m) => (
                    <Ligne key={m.role} titre={m.etiquette} valeur="Je n'en trouve pas" niveau={m.important ? 'attention' : 'neutre'} aide={m.pourquoi} />
                  ))}
                </ul>
                <p class="discret">Tu peux l'ajouter à la liste « À emporter », ou t'en passer : c'est à toi de voir.</p>
              </section>
            )}
            {tenue.notes.length > 0 && (
              <section class="carte" aria-label="Consignes des lieux">
                <h2>Consignes des lieux</h2>
                <ul class="meteo-details">
                  {tenue.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
                <p class="discret">Ce texte vient de la fiche du lieu, avec sa source.</p>
              </section>
            )}
            <p class="discret">Suggestions de bon sens d'après le temps et ce que tu as dans la valise : tu restes seul juge.</p>
            <a class="lien-discret" href={`#/que-prendre/${jour}`}>
              Que prendre dans le sac ce jour-là ›
            </a>
          </>
        );
      }}
    </OutilDuJour>
  );
}
