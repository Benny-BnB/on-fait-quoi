import { useEffect, useRef, useState } from 'preact/hooks';
import { DepenseRapide } from './Depenses.tsx';
import { Phrases } from './Phrases.tsx';
import { useStore } from '../data/store.ts';
import type { Donnees } from '../data/types.ts';
import { convertir, libelleTaux } from '../lib/budget.ts';
import { deviseDuJour } from '../lib/creneaux.ts';
import { ecartHeures, heureChez, horlogesDuVoyage, libelleEcart } from '../lib/horloges.ts';
import { useMaintenant } from '../lib/horloge.ts';
import { LANGUES, langueDuJour, urlTraduction } from '../lib/traduction.ts';
import { aujourdhuiIso, formatDateIso } from '../lib/temps.ts';
import { legerAutorise, reseauActuel } from '../lib/reseau.ts';
import { actualiserTaux, devisesDuVoyage, tauxAActualiser } from './actualiserTaux.ts';
import { Page, Rang } from './commun.tsx';

// « 1234,5 » ou « 1 234.5 » -> 1234.5 ; null si ce n'est pas un nombre
function lireMontant(texte: string): number | null {
  const t = texte.replace(/\s/g, '').replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
// Un résultat arrondi à 2 décimales, écrit avec la virgule et sans séparateur de milliers (pour pouvoir le retoucher)
const ecrire = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');

// Calcul de change : on tape d'un côté, l'autre se remplit tout seul
export function Change() {
  const { donnees } = useStore();
  const taux = donnees.reglages.tauxChange;
  const devises = devisesDuVoyage(donnees);
  const duJour = deviseDuJour(donnees, aujourdhuiIso());
  const [devise, definirDevise] = useState(devises.includes(duJour) ? duJour : (devises[0] ?? ''));
  const [saisie, definirSaisie] = useState<{ cote: 'eur' | 'local'; texte: string }>({ cote: 'eur', texte: '' });
  const [etat, definirEtat] = useState<'' | 'en-cours' | 'echec'>('');
  const dejaEssaye = useRef(false);

  const t = taux.find((x) => x.devise === devise);
  const n = lireMontant(saisie.texte);
  const eur = n === null ? '' : saisie.cote === 'eur' ? saisie.texte : ecrireOuVide(convertir(n, devise, 'EUR', taux));
  const local = n === null ? '' : saisie.cote === 'local' ? saisie.texte : ecrireOuVide(convertir(n, 'EUR', devise, taux));

  async function majTaux() {
    definirEtat('en-cours');
    const r = await actualiserTaux(donnees);
    definirEtat(r.ok ? '' : 'echec');
  }

  // À l'ouverture, si le taux manque ou n'est pas d'aujourd'hui, on le met à jour tout seul (une seule tentative)
  useEffect(() => {
    if (dejaEssaye.current || !tauxAActualiser(donnees) || !legerAutorise(reseauActuel())) return;
    dejaEssaye.current = true;
    void majTaux();
  }, []);

  if (devises.length === 0) {
    return (
      <section class="carte">
        <h2>Change</h2>
        <p class="discret">Aucune monnaie étrangère dans le voyage pour l'instant.</p>
      </section>
    );
  }

  return (
    <section class="carte change">
      <h2>Change</h2>
      {devises.length > 1 && (
        <div class="chips">
          {devises.map((x) => (
            <button type="button" key={x} class={`chip${x === devise ? ' choisi' : ''}`} onClick={() => definirDevise(x)}>
              {x}
            </button>
          ))}
        </div>
      )}
      <div class="change-champs">
        <label class="champ">
          <span class="champ-etiquette">Euros (€)</span>
          <input type="text" inputMode="decimal" placeholder="0" value={eur} autocomplete="off" onInput={(e) => definirSaisie({ cote: 'eur', texte: e.currentTarget.value })} />
        </label>
        <span class="change-egal" aria-hidden="true">
          =
        </span>
        <label class="champ">
          <span class="champ-etiquette">{devise}</span>
          <input type="text" inputMode="decimal" placeholder="0" value={local} autocomplete="off" disabled={!t} onInput={(e) => definirSaisie({ cote: 'local', texte: e.currentTarget.value })} />
        </label>
      </div>
      {t ? (
        <p class="discret">
          {libelleTaux(t)} · taux du {formatDateIso(t.date)}, {t.source}
        </p>
      ) : (
        <p class="discret">{etat === 'en-cours' ? 'Recherche du taux du jour…' : `Pas encore de taux pour ${devise}.`}</p>
      )}
      {(!t || etat === 'echec' || tauxAActualiser(donnees, 2)) && etat !== 'en-cours' && (
        <button type="button" class="bouton secondaire petit" onClick={() => void majTaux()}>
          {t ? 'Mettre à jour le taux' : 'Récupérer le taux du jour'}
        </button>
      )}
      {etat === 'echec' && <p class="discret">Pas de connexion : le dernier taux connu reste utilisé.</p>}
    </section>
  );
}

function ecrireOuVide(n: number | null): string {
  return n === null ? '' : ecrire(n);
}

// Les heures qu'il est maintenant chez soi et sur place
export function Heures(props: { donnees: Donnees; maintenant: number }) {
  const horloges = horlogesDuVoyage(props.donnees);
  return (
    <section class="carte">
      <h2>Quelle heure est-il ?</h2>
      <ul class="horloges">
        {horloges.map((h) => (
          <li key={h.cle}>
            <span class="horloge-nom">
              {h.libelle}
              {h.detail !== '' && <small class="discret">{h.detail}</small>}
            </span>
            <span class="horloge-heure">
              <strong>{heureChez(props.maintenant, h.fuseau)}</strong>
              <small class="discret">{h.cle === horloges[0]?.cle ? 'chez toi' : libelleEcart(ecartHeures(props.maintenant, h.fuseau))}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Traduire(props: { donnees: Donnees }) {
  const langue = langueDuJour(props.donnees, aujourdhuiIso());
  const autres = LANGUES.filter((l) => l.code !== langue.code);
  return (
    <section class="carte">
      <h2>Traduire</h2>
      <a class="bouton" href={urlTraduction(langue.code)} target="_blank" rel="noopener noreferrer">
        Ouvrir la traduction ({langue.nom})
      </a>
      <div class="chips">
        {autres.map((l) => (
          <a class="chip" key={l.code} href={urlTraduction(l.code)} target="_blank" rel="noopener noreferrer">
            {l.nom}
          </a>
        ))}
      </div>
      <p class="discret">Ouvre l'app Google Traduction si elle est installée, sinon son site. Sans Internet, utilise l'app Traduire de l'iPhone avec les langues téléchargées avant le départ.</p>
    </section>
  );
}

export function Outils() {
  const { donnees } = useStore();
  const maintenant = useMaintenant();
  return (
    <Page titre="Outils" retour={{ href: '#/reglages', libelle: 'Plus' }}>
      <div class="liste">
        <Rang href="#/ou-suis-je" titre="Où suis-je ?" detail="Ta position et l'adresse à montrer à un chauffeur" picto="position" />
        <Rang href="#/tenue" titre="Tenue" detail="Quoi mettre, choisi dans ta valise selon la météo" picto="tenue" />
        <Rang href="#/que-prendre" titre="Que prendre ?" detail="Le contenu du sac selon le programme du jour" picto="sac" />
      </div>
      <Change />
      <DepenseRapide />
      <Heures donnees={donnees} maintenant={maintenant} />
      <Traduire donnees={donnees} />
      <Phrases donnees={donnees} />
    </Page>
  );
}

// Version compacte pour l'accueil : les heures en une ligne, qu'on touche pour tout voir
export function HorlogesRapides(props: { donnees: Donnees; maintenant: number }) {
  const horloges = horlogesDuVoyage(props.donnees).slice(0, 4);
  if (horloges.length < 2) return null;
  return (
    <a class="carte carte-lien horloges-rapides" href="#/outils" aria-label="Heures dans le monde">
      {horloges.map((h) => (
        <span class="horloge-rapide" key={h.cle}>
          <small class="discret">{h.detail !== '' ? (h.detail.split(' · ')[0] ?? h.libelle) : h.libelle}</small>
          <strong>{heureChez(props.maintenant, h.fuseau)}</strong>
        </span>
      ))}
    </a>
  );
}
