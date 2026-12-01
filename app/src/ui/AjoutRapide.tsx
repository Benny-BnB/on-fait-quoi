import { useEffect, useRef, useState } from 'preact/hooks';
import { nouvelId } from '../data/defauts.ts';
import { enregistrerCreneau } from '../data/store.ts';
import type { Creneau, Periode } from '../data/types.ts';
import { LIBELLES_PERIODE } from '../data/types.ts';
import { lienNouveauCreneau, lienQuoiFaire } from './routeur.ts';

export const IDEES_RAPIDES = ['Petit-déjeuner', 'Déjeuner', 'Dîner', 'Plage', 'Piscine', 'Marché', 'Visite', 'Balade', 'Shopping', 'Spa', 'Repos', 'Soirée'];

// Ajout en quelques secondes : on tape (ou on touche une idée), on valide
export function AjoutRapide(props: { jour: string; periode: Periode; zone: string; devise: string; onFini: () => void }) {
  const [titre, definirTitre] = useState('');
  const champ = useRef<HTMLInputElement>(null);
  useEffect(() => champ.current?.focus(), []);

  async function ajouter(ev: Event) {
    ev.preventDefault();
    const t = titre.trim();
    if (t === '') return;
    const creneau: Creneau = {
      id: nouvelId('creneau'),
      jour: props.jour,
      periode: props.periode,
      debut: '',
      fin: '',
      fuseau: props.zone,
      titre: t,
      note: '',
      statut: 'prevu',
      humeur: '',
      participants: [],
      budgetEstime: null,
      budgetReel: null,
      devise: props.devise,
      dureeMin: null,
      planBDe: '',
      fixe: false,
      typeEvenement: '',
      lieuId: '',
    };
    await enregistrerCreneau(creneau);
    props.onFini();
  }

  return (
    <form class="ajout-rapide" onSubmit={ajouter}>
      <input ref={champ} type="text" value={titre} placeholder={`${LIBELLES_PERIODE[props.periode]} : quoi ?`} autocomplete="off" onInput={(e) => definirTitre(e.currentTarget.value)} />
      <div class="rangee-boutons">
        {IDEES_RAPIDES.map((i) => (
          <button type="button" class="bouton secondaire petit" key={i} onClick={() => definirTitre(i)}>
            {i}
          </button>
        ))}
      </div>
      <div class="rangee">
        <button type="submit" class="bouton" disabled={titre.trim() === ''}>
          Ajouter
        </button>
        <button type="button" class="bouton secondaire" onClick={props.onFini}>
          Annuler
        </button>
      </div>
      <a class="bouton secondaire petit" href={lienQuoiFaire(props.jour, props.periode)}>
        Que faire ? Des idées de lieux ›
      </a>
      <a class="discret" href={lienNouveauCreneau(props.jour, props.periode)}>
        Plus de détails (heure, participants, budget…) ›
      </a>
    </form>
  );
}
