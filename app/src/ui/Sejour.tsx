import { useStore } from '../data/store.ts';
import type { Etape, Logement } from '../data/types.ts';
import { LIBELLES_STATUT_LOGEMENT } from '../data/types.ts';
import { etapesTriees, logementsTries, nbNuits, nuitsSansLogement } from '../lib/sejour.ts';
import { formatDateIso } from '../lib/temps.ts';
import { Page } from './commun.tsx';
import { lienEtape, lienLogement, lienNouveauLogement } from './routeur.ts';

const nuitsTexte = (n: number): string => `${n} nuit${n > 1 ? 's' : ''}`;

// Un logement : son nom, ses dates, son statut. Tout le reste est dans sa fiche.
function LigneLogement(props: { logement: Logement }) {
  const l = props.logement;
  const attention = l.statut === 'a-trouver' || l.statut === 'a-verifier';
  return (
    <a class="rang" href={lienLogement(l.id)}>
      <span class="rang-texte">
        <span class="rang-titre">{l.nom}</span>
        <span class="rang-detail">
          {formatDateIso(l.arrivee.date)} → {formatDateIso(l.depart.date)}
        </span>
      </span>
      <span class={`etiquette${attention ? ' attention' : ' ok'}`}>{LIBELLES_STATUT_LOGEMENT[l.statut]}</span>
    </a>
  );
}

function BlocEtape(props: { etape: Etape; logements: Logement[] }) {
  const e = props.etape;
  const trous = nuitsSansLogement(e, props.logements);
  return (
    <>
      <div class="section-entete">
        <p class="section-titre">{e.nom}</p>
        <a class="lien-discret" href={lienEtape(e.id)}>
          Modifier
        </a>
      </div>
      <p class="note">
        {e.pays && `${e.pays} · `}
        {formatDateIso(e.debut)} → {formatDateIso(e.fin)} · {nuitsTexte(nbNuits(e.debut, e.fin))}
      </p>
      {trous.length > 0 && (
        <div class="message attention" role="status">
          <strong>Nuits sans logement</strong>
          <ul>
            {trous.map((t) => (
              <li key={t.du}>
                du {formatDateIso(t.du)} au {formatDateIso(t.au)} ({nuitsTexte(t.nuits)})
              </li>
            ))}
          </ul>
        </div>
      )}
      <div class="liste">
        {logementsTries(props.logements).map((l) => (
          <LigneLogement key={l.id} logement={l} />
        ))}
        {props.logements.length === 0 && (
          <div class="rang">
            <span class="rang-texte">
              <span class="rang-detail">Aucun logement pour cette étape.</span>
            </span>
          </div>
        )}
        <a class="rang rang-principal" href={lienNouveauLogement(e.id)}>
          <span class="rang-texte">
            <span class="rang-titre">Ajouter un logement</span>
          </span>
        </a>
      </div>
    </>
  );
}

export function Sejour() {
  const { donnees } = useStore();
  const etapes = etapesTriees(donnees.etapes);
  const idsEtapes = new Set(etapes.map((e) => e.id));
  const orphelins = donnees.logements.filter((l) => !idsEtapes.has(l.etapeId));

  return (
    <Page titre="Logements" retour={{ href: '#/reglages', libelle: 'Plus' }}>
      {etapes.length === 0 && (
        <section class="carte">
          <p>Aucune étape. Ajoute-en une, ou importe ton fichier de voyage (Plus, puis « Sauvegarde et import »).</p>
        </section>
      )}

      {etapes.map((e) => (
        <BlocEtape key={e.id} etape={e} logements={donnees.logements.filter((l) => l.etapeId === e.id)} />
      ))}

      {orphelins.length > 0 && (
        <>
          <p class="section-titre">Logements sans étape</p>
          <p class="note">Leur étape n'existe plus. Ouvre-les pour les rattacher à une étape.</p>
          <div class="liste">
            {orphelins.map((l) => (
              <LigneLogement key={l.id} logement={l} />
            ))}
          </div>
        </>
      )}

      <div class="liste">
        <a class="rang" href="#/sejour/etape/nouveau">
          <span class="rang-texte">
            <span class="rang-titre">Ajouter une étape</span>
          </span>
        </a>
      </div>
    </Page>
  );
}
