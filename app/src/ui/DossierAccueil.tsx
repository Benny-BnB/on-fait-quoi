import type { IdContenu } from '../lib/accueil.ts';
import { Page } from './commun.tsx';
import { Picto } from './Pictos.tsx';
import { Raccourci, useRaccourcis } from './Raccourcis.tsx';
import { useAccueilRegle } from './accueil.ts';
import { lienModifierDossier } from './routeur.ts';

// Un dossier de l'accueil : ses icônes, comme sur l'accueil
export function DossierAccueil(props: { id: string }) {
  const regle = useAccueilRegle();
  const { raccourciDe } = useRaccourcis();
  const dossier = regle.elements.find((e) => e.type === 'dossier' && e.id === props.id);
  const retour = { href: '#/', libelle: 'Accueil' };
  if (!dossier || dossier.type !== 'dossier') {
    return (
      <Page titre="Dossier" retour={retour}>
        <p class="note">Ce dossier n'existe plus.</p>
      </Page>
    );
  }
  const icones = dossier.contenus.map((id: IdContenu) => ({ id, r: raccourciDe(id) })).filter((x) => x.r !== null);
  return (
    <Page titre={dossier.nom} retour={retour}>
      {icones.length > 0 ? (
        <nav class="ecran-accueil" aria-label={dossier.nom}>
          {icones.map((x) => (x.r ? <Raccourci key={x.id} {...x.r} /> : null))}
        </nav>
      ) : (
        <p class="note">{dossier.contenus.length === 0 ? "Ce dossier est vide pour l'instant." : "Rien à montrer pour l'instant dans ce dossier."}</p>
      )}
      <a class="personnaliser" href={lienModifierDossier(dossier.id)}>
        <Picto nom="crayon" taille={16} />
        <span>Modifier ce dossier</span>
      </a>
    </Page>
  );
}
