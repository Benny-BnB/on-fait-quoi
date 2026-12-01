import { useState } from 'preact/hooks';
import { useStore } from '../data/store.ts';
import { liensItineraire, logementDuJour } from '../lib/rentrer.ts';
import { aujourdhuiIso } from '../lib/temps.ts';
import { Page } from './commun.tsx';
import { lienLogement } from './routeur.ts';

// « Rentrer » : le nom et l'adresse du logement en très grand, à montrer au chauffeur, avec les cartes en un tap
export function Rentrer() {
  const { donnees } = useStore();
  const [copie, definirCopie] = useState(false);
  const l = logementDuJour(donnees, aujourdhuiIso());
  if (!l) {
    return (
      <Page titre="Rentrer" retour={{ href: '#/', libelle: 'Accueil' }}>
        <section class="carte">
          <p>Aucun logement connu pour l'instant.</p>
        </section>
      </Page>
    );
  }
  const liens = liensItineraire(l);
  const texte = [l.nom, l.adresse].filter((x) => x.trim() !== '').join('\n');
  async function copier() {
    try {
      await navigator.clipboard.writeText(texte);
      definirCopie(true);
    } catch {
      definirCopie(false);
    }
  }
  return (
    <Page titre="Rentrer" retour={{ href: '#/', libelle: 'Accueil' }}>
      <section class="carte rentrer">
        <p class="discret">À montrer au chauffeur</p>
        <p class="rentrer-nom">{l.nom}</p>
        {l.adresse !== '' && <p class="rentrer-adresse">{l.adresse}</p>}
        <a class="bouton" href={liens.plans} target="_blank" rel="noopener noreferrer">
          Ouvrir dans Plans
        </a>
        <a class="bouton secondaire" href={liens.google} target="_blank" rel="noopener noreferrer">
          Ouvrir dans Google Maps
        </a>
        <button type="button" class="bouton secondaire" onClick={() => void copier()}>
          {copie ? 'Copié' : "Copier le nom et l'adresse"}
        </button>
        <a class="lien-discret" href={lienLogement(l.id)}>
          Modifier la fiche du logement ›
        </a>
        {l.gps === null && <p class="discret">Sans position GPS, les cartes cherchent par le nom et l'adresse : vérifie le résultat avant de partir.</p>}
      </section>
    </Page>
  );
}
