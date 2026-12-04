import { useStore } from '../data/store.ts';
import type { Donnees, Vol } from '../data/types.ts';
import { LIBELLES_STATUT } from '../data/types.ts';
import { dureeVolMin, instantArriveeAeroport, instantDepart, lienSuiviVol, volsTries } from '../lib/vols.ts';
import { formatDateHeureDansFuseau, formatDateIso } from '../lib/temps.ts';
import { Page } from './commun.tsx';
import { lienVol } from './routeur.ts';
import { SousOnglets } from './SousOnglets.tsx';

function CarteVol(props: { vol: Vol; donnees: Donnees; maintenant: number; prochain: boolean }) {
  const v = props.vol;
  const depart = instantDepart(v);
  const valide = !Number.isNaN(depart) && !Number.isNaN(dureeVolMin(v));
  const passe = valide && depart <= props.maintenant;
  const actif = valide && !passe && v.statut !== 'annule';

  const suivi = actif ? lienSuiviVol(v.numero) : null;
  return (
    <div class="vol-bloc">
      <a class={`carte carte-lien vol-carte${passe || v.statut === 'annule' ? ' estompee' : ''}`} href={lienVol(v.id)}>
        <div class="vol-entete">
          <span class="vol-trajet">
            {v.depart.code} → {v.arrivee.code}
          </span>
          <span class="etiquettes">
            {passe && <span class="etiquette">Passé</span>}
            {v.statut !== 'confirme' && <span class="etiquette attention">{LIBELLES_STATUT[v.statut]}</span>}
            {!v.pourMoi && <span class="etiquette">Autre personne</span>}
          </span>
        </div>
        <div class="discret">
          {v.numero}
          {v.compagnie && ` · ${v.compagnie}`}
        </div>
        <div>
          {formatDateIso(v.depart.date)} · {v.depart.heure} → {v.arrivee.heure}
        </div>
        {actif && v.pourMoi && props.prochain && (
          <div class="discret">
            À l'aéroport avant {formatDateHeureDansFuseau(instantArriveeAeroport(v, props.donnees.reglages), v.depart.fuseau)}
          </div>
        )}
      </a>
      {suivi && (
        <a class="lien-discret" href={suivi} target="_blank" rel="noopener noreferrer">
          Suivre ce vol en direct ›
        </a>
      )}
    </div>
  );
}

export function Vols() {
  const { donnees } = useStore();
  const maintenant = Date.now();
  const vols = volsTries(donnees.vols);
  // Le prochain vol à venir (qui me concerne, non annulé) : seul à montrer l'heure d'arrivée à l'aéroport
  const idProchain = vols.find((v) => v.pourMoi && v.statut !== 'annule' && instantDepart(v) > maintenant)?.id;

  return (
    <Page titre="Vols et trajets" retour={{ href: '#/reglages', libelle: 'Plus' }}>
      <SousOnglets actif="vols" />
      <a class="bouton" href="#/vols/nouveau">
        Ajouter un vol
      </a>
      {vols.length === 0 && (
        <section class="carte">
          <p>Aucun vol enregistré. Ajoute-en un, ou importe ton fichier de voyage (Plus, puis « Sauvegarde et import »).</p>
        </section>
      )}
      {vols.map((v) => (
        <CarteVol key={v.id} vol={v} donnees={donnees} maintenant={maintenant} prochain={v.id === idProchain} />
      ))}
    </Page>
  );
}
