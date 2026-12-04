import { useEffect, useRef, useState } from 'preact/hooks';
import { useStore } from '../data/store.ts';
import { deviseDuJour } from '../lib/creneaux.ts';
import { PAUSE_ENTRE_REQUETES_MS, SOURCE_ADRESSE, formaterCoordonnees, langueLocale, lireAdresse, liensPosition, phrasePrecision, texteAPartager, urlAdresse } from '../lib/position.ts';
import type { Adresse, Coordonnees } from '../lib/position.ts';
import { aujourdhuiIso } from '../lib/temps.ts';
import { Page } from './commun.tsx';
import { lienFichePratique } from './routeur.ts';

type Echec = 'refus' | 'indisponible' | 'echec' | '';
type Resultat = { coord: Coordonnees; locale: Adresse | null; anglais: Adresse | null; adresseEnCours: boolean; adresseEchec: boolean };

const NOM_LANGUE = { th: 'thaï', ar: 'arabe' } as const;

// Une adresse demandée au service, avec un délai maximum ; null si elle échoue (pas de réseau, service occupé)
async function demanderAdresse(url: string): Promise<Adresse | null> {
  const controle = new AbortController();
  const minuteur = setTimeout(() => controle.abort(), 10000);
  try {
    const reponse = await fetch(url, { signal: controle.signal });
    return reponse.ok ? lireAdresse((await reponse.json()) as unknown) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(minuteur);
  }
}

const attendre = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

// « Où suis-je ? » : la position du téléphone, puis l'adresse en écriture locale et en anglais à montrer à un chauffeur.
// Rien ne part tant que tu ne touches pas le bouton ; rien n'est gardé : en quittant la page, tout disparaît.
export function OuSuisJe() {
  const { donnees } = useStore();
  const aujourdhui = aujourdhuiIso();
  const langue = langueLocale(donnees, aujourdhui);
  const devise = deviseDuJour(donnees, aujourdhui);
  const fiche = devise === 'THB' ? 'th-urgences' : devise === 'AED' ? 'ae-urgences' : '';
  const [recherche, definirRecherche] = useState(false);
  const [echec, definirEchec] = useState<Echec>('');
  const [resultat, definirResultat] = useState<Resultat | null>(null);
  const [copie, definirCopie] = useState('');
  const essai = useRef(0); // un nouvel essai (ou la sortie de la page) rend les réponses en retard sans effet
  useEffect(
    () => () => {
      essai.current += 1;
    },
    [],
  );

  async function trouverAdresses(coord: Coordonnees, numero: number): Promise<void> {
    const encore = () => essai.current === numero;
    let locale: Adresse | null = null;
    let anglais: Adresse | null = null;
    if (langue) {
      locale = await demanderAdresse(urlAdresse(coord, langue));
      if (!encore()) return;
      definirResultat((r) => (r ? { ...r, locale } : r));
      await attendre(PAUSE_ENTRE_REQUETES_MS);
      if (!encore()) return;
    }
    anglais = await demanderAdresse(urlAdresse(coord, 'en'));
    if (!encore()) return;
    definirResultat((r) => (r ? { ...r, anglais, adresseEnCours: false, adresseEchec: locale === null && anglais === null } : r));
  }

  function chercher() {
    if (!('geolocation' in navigator)) {
      definirEchec('indisponible');
      return;
    }
    essai.current += 1;
    const numero = essai.current;
    definirEchec('');
    definirCopie('');
    definirResultat(null);
    definirRecherche(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (essai.current !== numero) return;
        definirRecherche(false);
        const coord: Coordonnees = { lat: pos.coords.latitude, lng: pos.coords.longitude, precisionM: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null };
        definirResultat({ coord, locale: null, anglais: null, adresseEnCours: true, adresseEchec: false });
        void trouverAdresses(coord, numero);
      },
      (e) => {
        if (essai.current !== numero) return;
        definirRecherche(false);
        definirEchec(e.code === 1 ? 'refus' : 'echec');
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 },
    );
  }

  async function copier(texte: string) {
    try {
      await navigator.clipboard.writeText(texte);
      definirCopie('Copié.');
    } catch {
      definirCopie('Copie impossible : sélectionne le texte à la main.');
    }
  }

  const liens = resultat ? liensPosition(resultat.coord) : null;
  return (
    <Page titre="Où suis-je ?" retour={{ href: '#/', libelle: 'Accueil' }}>
      <section class="carte">
        <p>
          Trouve ta position et l'adresse correspondante, en {langue ? `${NOM_LANGUE[langue]} et en ` : ''}anglais, à montrer à un chauffeur ou à lire à un secours.
        </p>
        <p class="discret">
          Quand tu touches le bouton, la position de ton téléphone est envoyée au service d'adresses d'OpenStreetMap, Nominatim, pour trouver l'adresse. L'app ne la garde nulle part : elle disparaît quand tu quittes cette page. Il faut du réseau et l'autorisation de position.
        </p>
        <button type="button" class="bouton" disabled={recherche} onClick={chercher}>
          {recherche ? 'Recherche de ta position…' : resultat ? 'Actualiser ma position' : 'Où suis-je ?'}
        </button>
        {echec === 'refus' && <p class="message erreur">La position est refusée pour cette app. Autorise-la dans les réglages du téléphone (Safari, Position), puis réessaie.</p>}
        {echec === 'indisponible' && <p class="message erreur">Ce téléphone ne donne pas sa position à cette app.</p>}
        {echec === 'echec' && <p class="message erreur">Position introuvable pour le moment (20 secondes). Sors un peu à découvert et réessaie.</p>}
      </section>

      {resultat && liens && (
        <>
          <section class="carte" aria-label="Ma position">
            <h2>Ma position</h2>
            <p class="adresse-grande">{formaterCoordonnees(resultat.coord)}</p>
            {resultat.coord.precisionM !== null && <p class="discret">{phrasePrecision(resultat.coord.precisionM)}.</p>}
            <div class="boutons-ligne">
              <a class="bouton secondaire petit" href={liens.plans} target="_blank" rel="noopener noreferrer">
                Voir dans Plans
              </a>
              <a class="bouton secondaire petit" href={liens.google} target="_blank" rel="noopener noreferrer">
                Voir dans Google Maps
              </a>
            </div>
          </section>

          {langue && (resultat.locale || resultat.adresseEnCours) && (
            <section class="carte" aria-label={`Adresse en ${NOM_LANGUE[langue]}`}>
              <h2>En {NOM_LANGUE[langue]} (à montrer)</h2>
              {resultat.locale ? <p class="adresse-grande" dir="auto">{resultat.locale.texte}</p> : <p class="discret">Recherche de l'adresse…</p>}
            </section>
          )}

          {(resultat.anglais || resultat.adresseEnCours) && (
            <section class="carte" aria-label="Adresse en anglais">
              <h2>En anglais</h2>
              {resultat.anglais ? <p class="adresse-grande">{resultat.anglais.texte}</p> : <p class="discret">Recherche de l'adresse…</p>}
            </section>
          )}

          {resultat.adresseEchec && <p class="message attention">L'adresse n'a pas pu être trouvée (pas de réseau ou service occupé). Les coordonnées ci-dessus restent valables : ouvre-les dans Plans ou Google Maps.</p>}

          <div class="boutons-ligne">
            <button type="button" class="bouton secondaire" onClick={() => void copier(texteAPartager(resultat.coord, resultat.locale, resultat.anglais))}>
              Copier l'adresse et les coordonnées
            </button>
          </div>
          {copie !== '' && <p class="discret" role="status">{copie}</p>}
          <p class="discret">
            L'adresse est celle de l'endroit connu le plus proche, trouvé automatiquement : elle peut être approximative. Source :{' '}
            <a href={SOURCE_ADRESSE.lien} target="_blank" rel="noopener noreferrer">
              {SOURCE_ADRESSE.libelle}
            </a>
            , © contributeurs d'OpenStreetMap.
          </p>
        </>
      )}

      {fiche !== '' && (
        <a class="lien-discret" href={lienFichePratique(fiche)}>
          Numéros et conseils en cas d'urgence ›
        </a>
      )}
    </Page>
  );
}
