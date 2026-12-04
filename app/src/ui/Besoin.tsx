import { useStore } from '../data/store.ts';
import { BESOINS, liensBesoin } from '../lib/besoin.ts';
import { deviseDuJour } from '../lib/creneaux.ts';
import { aujourdhuiIso } from '../lib/temps.ts';
import { Page } from './commun.tsx';
import { lienFichePratique } from './routeur.ts';

// « Besoin de… ? » : une touche, et Plans ou Google Maps cherche autour de toi. L'app ne connaît pas ta position et n'en envoie aucune.
export function Besoin() {
  const { donnees } = useStore();
  const devise = deviseDuJour(donnees, aujourdhuiIso());
  const fiche = devise === 'THB' ? 'th-urgences' : devise === 'AED' ? 'ae-urgences' : '';
  return (
    <Page titre="Besoin de…" retour={{ href: '#/', libelle: 'Accueil' }}>
      <p class="discret">Touche un besoin : l'appli de cartes cherche autour de toi. Il faut du réseau, et l'autorisation de position donnée à l'appli de cartes (pas à celle-ci).</p>
      {BESOINS.map((b) => {
        const liens = liensBesoin(b);
        return (
          <section class="carte besoin" key={b.id} aria-label={b.libelle}>
            <h2>{b.libelle}</h2>
            <p class="discret">{b.aide}</p>
            <a class="bouton" href={liens.plans} target="_blank" rel="noopener noreferrer">
              Chercher dans Plans
            </a>
            <a class="bouton secondaire" href={liens.google} target="_blank" rel="noopener noreferrer">
              Chercher dans Google Maps
            </a>
          </section>
        );
      })}
      <a class="lien-discret" href="#/ou-suis-je">
        Où suis-je ? Ta position et l'adresse à montrer à un chauffeur ›
      </a>
      {fiche !== '' && (
        <a class="lien-discret" href={lienFichePratique(fiche)}>
          Numéros et conseils en cas d'urgence ›
        </a>
      )}
    </Page>
  );
}
