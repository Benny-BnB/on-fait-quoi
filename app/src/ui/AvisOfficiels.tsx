import { formatDateIso } from '../lib/temps.ts';
import { lienPratique } from './routeur.ts';
import { useVeille } from './veille.ts';

// « Le SPF a mis à jour sa page » : un avis rouge quand une page officielle est plus récente que celle sur laquelle les fiches ont été relues.
// L'app ne modifie jamais les fiches toute seule : elle prévient qu'il faut les relire.
export function AvisOfficiels(props: { compact?: boolean }) {
  const { avis, relu } = useVeille();
  if (avis.length === 0) return null;
  const premier = avis[0]!;
  if (props.compact) {
    return (
      <a class="message erreur avis-officiel carte-lien" href={lienPratique()} aria-label="Avis officiel mis à jour">
        <strong>Avis officiel mis à jour</strong>
        <span>
          {avis.length === 1 ? `« ${premier.page.titre} » a changé` : `${avis.length} pages du SPF ont changé`}, le {formatDateIso(premier.misAJourLe)}. Touche ici pour relire.
        </span>
      </a>
    );
  }
  return (
    <section class="message erreur avis-officiel avis-officiels" aria-label="Avis officiels mis à jour">
      <strong>Avis officiel mis à jour</strong>
      <ul>
        {avis.map((a) => (
          <li key={a.page.id}>
            <a href={a.page.url} target="_blank" rel="noopener noreferrer">
              {a.page.titre}
            </a>{' '}
            : page mise à jour le {formatDateIso(a.misAJourLe)} par le SPF Affaires étrangères ; les fiches de l'app ont été relues sur la version du {formatDateIso(a.page.connuLe)}.
          </li>
        ))}
      </ul>
      <p>Lis la page officielle avant de partir : les consignes de sécurité ou d'entrée ont peut-être changé. Les fiches de l'app ne se modifient pas toutes seules.</p>
      <button type="button" class="bouton secondaire petit" onClick={relu}>
        J'ai relu, masquer cet avis
      </button>
    </section>
  );
}
