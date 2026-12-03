import { useState } from 'preact/hooks';
import { nouvelId } from '../data/defauts.ts';
import { enregistrerDepense, supprimerDepense, useStore } from '../data/store.ts';
import type { Depense, Donnees } from '../data/types.ts';
import { deviseDuJour } from '../lib/creneaux.ts';
import { MOTS_DEPENSE, depensesDuJour, joursAvecDepenses, lireMontantDepense, totalDepenses } from '../lib/depenses.ts';
import { formatMontant, formatNombre } from '../lib/format.ts';
import { jourSemaine } from '../lib/sejour.ts';
import { aujourdhuiIso, formatDateIso } from '../lib/temps.ts';
import { devisesDuVoyage } from './actualiserTaux.ts';
import { Page } from './commun.tsx';

// Le total d'une liste de dépenses : « 400 THB + 5€ (≈ 15,00€) »
function LigneTotal(props: { depenses: Depense[]; donnees: Donnees }) {
  const t = totalDepenses(props.depenses, props.donnees.reglages.tauxChange);
  if (t.parDevise.length === 0) return null;
  const texte = t.parDevise.map((l) => formatMontant(l.montant, l.devise)).join(' + ');
  const uneSeuleEnEuros = t.parDevise.length === 1 && t.parDevise[0]?.devise === 'EUR';
  return (
    <p class="depense-total">
      <strong>{texte}</strong>
      {t.euros !== null && !uneSeuleEnEuros && <span> (≈ {formatMontant(t.euros, 'EUR')})</span>}
      {t.sansTaux.length > 0 && <span class="discret"> · {t.sansTaux.join(', ')} : pas de taux, non compté en euros</span>}
    </p>
  );
}

function ListeDepenses(props: { depenses: Depense[] }) {
  return (
    <ul class="depenses-liste">
      {props.depenses.map((d) => (
        <li key={d.id}>
          <span>
            <strong>{formatNombre(d.montant)} {d.devise === 'EUR' ? '€' : d.devise}</strong>
            {d.libelle !== '' && <span class="discret"> · {d.libelle}</span>}
          </span>
          <button type="button" class="bouton-texte" aria-label={`Retirer la dépense de ${formatNombre(d.montant)} ${d.devise}`} onClick={() => void supprimerDepense(d.id)}>
            Retirer
          </button>
        </li>
      ))}
    </ul>
  );
}

// Dépense rapide : un montant, un touché. La devise est celle du pays où l'on est ; un mot facultatif pour s'en souvenir.
export function DepenseRapide() {
  const { donnees } = useStore();
  const jour = aujourdhuiIso();
  const devises = [...new Set(['EUR', ...devisesDuVoyage(donnees)])];
  const duJour = deviseDuJour(donnees, jour);
  const [devise, definirDevise] = useState(devises.includes(duJour) ? duJour : (devises[1] ?? 'EUR'));
  const [texte, definirTexte] = useState('');
  const [mot, definirMot] = useState('');
  const montant = lireMontantDepense(texte);
  const duJourListe = depensesDuJour(donnees.depenses, jour);

  async function ajouter(e: Event) {
    e.preventDefault();
    if (montant === null) return;
    await enregistrerDepense({ id: nouvelId('depense'), jour, montant, devise, libelle: mot });
    definirTexte('');
    definirMot('');
  }

  return (
    <section class="carte">
      <h2>Dépense rapide</h2>
      <form class="pile" onSubmit={(e) => void ajouter(e)}>
        <div class="rangee-depense">
          <input type="text" inputMode="decimal" autocomplete="off" aria-label="Montant" placeholder="Montant" value={texte} onInput={(e) => definirTexte(e.currentTarget.value)} />
          <select aria-label="Devise" value={devise} onChange={(e) => definirDevise(e.currentTarget.value)}>
            {devises.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div class="chips" role="group" aria-label="Pour quoi (facultatif)">
          {MOTS_DEPENSE.map((m) => (
            <button type="button" key={m} class={`chip${mot === m ? ' choisi' : ''}`} aria-pressed={mot === m} onClick={() => definirMot(mot === m ? '' : m)}>
              {m}
            </button>
          ))}
        </div>
        <button type="submit" class="bouton" disabled={montant === null}>
          Ajouter
        </button>
      </form>
      {duJourListe.length > 0 && (
        <>
          <p class="discret">Aujourd'hui, {formatDateIso(jour)}</p>
          <LigneTotal depenses={duJourListe} donnees={donnees} />
          <ListeDepenses depenses={duJourListe} />
        </>
      )}
      {donnees.depenses.length > 0 && (
        <a class="lien-discret" href="#/depenses">
          Tous les jours ›
        </a>
      )}
    </section>
  );
}

// Toutes les dépenses, jour par jour
export function Depenses() {
  const { donnees } = useStore();
  const jours = joursAvecDepenses(donnees.depenses);
  return (
    <Page titre="Dépenses" retour={{ href: '#/outils', libelle: 'Outils' }}>
      {jours.length === 0 && (
        <section class="carte">
          <p class="discret">Aucune dépense pour l'instant. Ajoute-en depuis « Outils ».</p>
        </section>
      )}
      {jours.length > 1 && (
        <section class="carte">
          <h2>Total du voyage</h2>
          <LigneTotal depenses={donnees.depenses} donnees={donnees} />
        </section>
      )}
      {jours.map((j) => {
        const liste = depensesDuJour(donnees.depenses, j);
        return (
          <section class="carte" key={j}>
            <h2>
              {jourSemaine(j)} {formatDateIso(j)}
            </h2>
            <LigneTotal depenses={liste} donnees={donnees} />
            <ListeDepenses depenses={liste} />
          </section>
        );
      })}
    </Page>
  );
}
