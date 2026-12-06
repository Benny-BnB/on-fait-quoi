import { useMemo, useState } from 'preact/hooks';
import { nouvelId } from '../data/defauts.ts';
import { ERREURS_BASE_LIEUX, tousLesLieux } from '../data/lieux-publics.ts';
import { enregistrerCreneau, useStore } from '../data/store.ts';
import type { AEviter, Categorie, ModeTrajet, Periode, Personne, TauxChange } from '../data/types.ts';
import { A_EVITER, CATEGORIES, LIBELLES_A_EVITER, LIBELLES_CATEGORIE, LIBELLES_MODE, LIBELLES_PERIODE, MODES_TRAJET, PERIODES } from '../data/types.ts';
import { LIBELLES_PLURIEL } from '../lib/affinites.ts';
import { dureeEstimee, libelleDureeEstimee } from '../lib/dureeEstimee.ts';
import { formatMontant } from '../lib/format.ts';
import { ajouterJours } from '../lib/sejour.ts';
import { libelleEuro } from '../lib/budget.ts';
import { SOURCE_CARTE_LICENCES, SOURCE_REGLES_CANNABIS, TEXTE_REGLE_CANNABIS, TEXTE_VERIFIER_LICENCE, TITRE_REGLE_CANNABIS } from '../lib/cannabis.ts';
import { alternatifDe, creerAlternative, deviseDuJour, participantsEffectifs, periodeEffective } from '../lib/creneaux.ts';
import { groupeComplet, idsPresentsLe, personnesDe } from '../lib/profils.ts';
import { activitesDuJour } from '../lib/rythme.ts';
import type { Demande, Point, Proposition, Tri } from '../lib/lieux.ts';
import { creneauDepuisLieu, demandeVide, fenetresVols, filtrerLieux, formatDistance, heureDeLaDemande, lieuxDeLaZone, pointDeDepart } from '../lib/lieux.ts';
import { abritesDAbord, meteoDuJour, pluieAnnoncee, pointMeteoDeLEtape } from '../lib/meteo.ts';
import { aujourdhuiIso, dateValide, formatDateIso, heureValide } from '../lib/temps.ts';
import { etapeDuJour } from '../lib/villes.ts';
import { MeteoJour } from './MeteoJour.tsx';
import { useMeteo } from './meteo.ts';
import { BadgeOuverture, libelleDuree, PrixGroupe, resumeSources } from './AffichageLieu.tsx';
import { ChoixListe } from './ChoixListe.tsx';
import { Champ, Page, Repli } from './commun.tsx';
import { IconeApp } from './Pictos.tsx';
import { PICTO_CATEGORIE } from './pictosCategories.ts';
import { aller, lienJour, lienLieu, lienNouveauLieu } from './routeur.ts';

const TRIS: { cle: Tri; libelle: string }[] = [
  { cle: 'pertinence', libelle: 'Mes envies d’abord, puis ouvert, puis proche' },
  { cle: 'distance', libelle: 'Le plus proche du logement' },
  { cle: 'prix', libelle: 'Le moins cher' },
  { cle: 'duree', libelle: 'Le plus court' },
  { cle: 'nom', libelle: 'Ordre alphabétique' },
];

const nombreOuNull = (t: string): number | null => {
  const v = t.trim().replace(',', '.');
  if (v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

// Ce qu'il faut pour décider, sans ouvrir « Détails » : le prix (avec l'équivalent en euros), la durée et la distance.
// Ce qui n'a pas de source reste « à vérifier » ; une durée estimée est dite « estimée ».
function ChiffresCarte(props: { p: Proposition; taux: TauxChange[]; origine: string }) {
  const { p } = props;
  const l = p.lieu;
  const estimee = dureeEstimee(l);
  let prix: string | null = null;
  if (l.prix) {
    const euroMin = libelleEuro(l.prix.min, l.prix.devise, props.taux);
    const euroMax = libelleEuro(l.prix.max, l.prix.devise, props.taux);
    const montant = l.prix.min === 0 && l.prix.max === 0 ? 'Gratuit' : l.prix.min === l.prix.max ? formatMontant(l.prix.min, l.prix.devise) : `${formatMontant(l.prix.min, l.prix.devise)} à ${formatMontant(l.prix.max, l.prix.devise)}`;
    prix = `${montant}${euroMin && l.prix.max > 0 ? ` (${euroMin}${euroMax && l.prix.max !== l.prix.min ? ` à ${euroMax}` : ''})` : ''}${l.prix.source.officielle ? '' : ' · à confirmer'}`;
  }
  return (
    <p class="proposition-chiffres">
      <span class={prix === null ? 'attention-texte' : ''}>{prix ?? 'Prix à vérifier'}</span>
      <span class={l.duree || estimee ? '' : 'attention-texte'}>{l.duree ? libelleDuree(l.duree) : estimee ? `${libelleDureeEstimee(estimee)} (estimée)` : 'Durée à vérifier'}</span>
      {p.distanceKm !== null && <span>{`à ${formatDistance(p.distanceKm)}`}</span>}
    </p>
  );
}

function CartePropositon(props: { p: Proposition; taux: TauxChange[]; personnes: Personne[]; action: string; actionActive: boolean; onAction: () => void; surprise?: boolean; origine: string }) {
  const { p } = props;
  const l = p.lieu;
  const sources = resumeSources(l);
  const estimee = dureeEstimee(l);
  const fort = p.avertissements.length > 0 || p.signalements.some((x) => x.fort);
  const ouvert = p.ouvert.etat === 'oui' ? { texte: 'Ouvert', classe: 'ok' } : p.ouvert.etat === 'non' ? { texte: 'Fermé', classe: 'alerte' } : null;
  const categorie = l.categories[0];
  return (
    <article class="carte proposition">
      {props.surprise && <span class="etiquette">Idée tirée au hasard</span>}
      <a class="proposition-lien" href={lienLieu(l.id)}>
        {categorie && <IconeApp nom={PICTO_CATEGORIE[categorie]} petite />}
        <span class="rang-texte">
          <span class="rang-titre">
            {l.nom}
            {p.souhait === 'prioritaire' && <span class="souhait-etoile"> ★</span>}
            {p.favori && <span class="souhait-etoile"> ♥</span>}
          </span>
          <span class="rang-detail">{[...l.categories.slice(0, 2).map((c) => LIBELLES_CATEGORIE[c]), l.quartier].filter((x) => x !== '').join(' · ')}</span>
        </span>
        <span class="etiquettes-ligne">
          {fort && <span class="etiquette attention">Attention</span>}
          {p.fait && <span class="etiquette">Déjà fait</span>}
          {ouvert && <span class={`etiquette ${ouvert.classe}`}>{ouvert.texte}</span>}
        </span>
      </a>
      <ChiffresCarte p={p} taux={props.taux} origine={props.origine} />
      {props.actionActive && (
        <button type="button" class="bouton secondaire petit" onClick={props.onAction}>
          {props.action}
        </button>
      )}
      <details class="plus-detail">
        <summary>Détails</summary>
        <div class="plus-detail-corps">
          {l.prix && props.personnes.length > 0 && <PrixGroupe prix={l.prix} personnes={props.personnes} taux={props.taux} />}
          {estimee && <span class="discret">Durée estimée : {estimee.base}.</span>}
          <div>
            <span class="discret">Ouvert à ce moment ? </span>
            <BadgeOuverture o={p.ouvert} />
          </div>
          {p.distanceKm !== null && (
            <span class="discret">
              À {formatDistance(p.distanceKm)} {props.origine} (à vol d'oiseau)
            </span>
          )}
          {l.incontournable && <span class="discret">Incontournable selon {l.incontournable.source.libelle}</span>}
          {l.public && <span class="discret">Pour qui : {l.public.texte}</span>}
          {p.affinites.length > 0 && <span class="discret">Mis en avant pour les {p.affinites.map((t) => LIBELLES_PLURIEL[t]).join(', ')} (priorités par catégorie, pas un avis sur le lieu).</span>}
          {p.pourTous && <span class="discret">Convient à un groupe mélangé (selon la catégorie du lieu).</span>}
          {p.avertissements.map((a) => (
            <span class="attention-texte" key={a}>
              {a}
            </span>
          ))}
          {p.signalements.map((x) => (
            <span class={x.fort ? 'attention-texte' : 'discret'} key={x.cle}>
              {x.fort ? '⚠ ' : 'ℹ '}
              {x.texte}
            </span>
          ))}
          {sources.length > 0 && <span class="source">Sources : {sources.join(' · ')}</span>}
          <a class="lien-discret" href={lienLieu(l.id)}>
            Voir la fiche complète ›
          </a>
        </div>
      </details>
    </article>
  );
}

export function QuoiFaire(props: { jour?: string; periode?: string; planbDe?: string }) {
  const { donnees } = useStore();
  const lieux = useMemo(() => tousLesLieux(donnees), [donnees.lieuxPerso]);
  const principal = props.planbDe ? donnees.creneaux.find((c) => c.id === props.planbDe) : undefined;

  // Zones de la base, et zone de départ : celle de l'étape du jour
  const zones = useMemo(() => [...new Set(lieux.map((l) => l.zone))].sort((a, b) => a.localeCompare(b, 'fr')), [lieux]);
  const jourInitial = principal?.jour ?? (props.jour && dateValide(props.jour) ? props.jour : '');
  const zoneInitiale = useMemo(() => {
    const etapes = jourInitial !== '' ? donnees.etapes.filter((e) => e.debut <= jourInitial && jourInitial <= e.fin) : donnees.etapes;
    return zones.find((z) => etapes.some((e) => lieuxDeLaZone(lieux.filter((l) => l.zone === z), e.nom).length > 0)) ?? '';
  }, [zones]);

  const [demande, definirDemande] = useState<Demande>(() => ({
    ...demandeVide(),
    zone: zoneInitiale,
    jour: jourInitial,
    periode: principal ? periodeEffective(principal) : ((PERIODES.find((p) => p === props.periode) ?? '') as Periode | ''),
    debut: principal?.debut ?? '',
  }));
  const [budgetTxt, definirBudget] = useState('');
  const [dureeTxt, definirDuree] = useState('');
  const [vue, definirVue] = useState<'tous' | 'envies' | 'favoris'>('tous');
  const [cacherFaits, definirCacherFaits] = useState(false);
  const [surprise, definirSurprise] = useState<string | null>(null);
  const [quiChoisi, definirQui] = useState<string[] | null>(null); // null = les personnes présentes ce jour-là
  const [aEviter, definirAEviter] = useState<AEviter[]>(donnees.reglages.aEviter);
  const [transports, definirTransports] = useState<ModeTrajet[]>(donnees.reglages.transports);
  const [masquer, definirMasquer] = useState(false);
  const [limite, definirLimite] = useState(15); // nombre de lieux affichés ; « Voir plus » en ajoute 15
  const [moi, definirMoi] = useState<Point | null>(null); // la position du téléphone, quand on touche « Autour de moi » (jamais enregistrée ni envoyée)
  const [etatPosition, definirEtatPosition] = useState<'' | 'recherche' | 'refus' | 'indisponible'>('');
  const [autreJour, definirAutreJour] = useState(false);
  const maj = (partiel: Partial<Demande>) => {
    definirSurprise(null);
    definirLimite(15);
    definirDemande((d) => ({ ...d, ...partiel }));
  };

  const jourOk = dateValide(demande.jour);
  const aujourdhui = aujourdhuiIso();
  const demain = ajouterJours(aujourdhui, 1);
  // La date n'apparaît que pour « Un autre jour » (ou si le jour vient d'ailleurs, par exemple depuis le Programme)
  const autreJourVisible = autreJour || (demande.jour !== '' && demande.jour !== aujourdhui && demande.jour !== demain);
  const depart = jourOk ? pointDeDepart(donnees, demande.jour) : null;
  const origine = moi ? 'de ta position' : 'du logement';
  const vols = useMemo(() => fenetresVols(donnees), [donnees.vols, donnees.trajets, donnees.reglages]);

  // Qui : par défaut, les personnes présentes ce jour-là (aucune sans jour) ; en « Autre idée », les participants du créneau
  const idsParDefaut = principal ? participantsEffectifs(principal, donnees).map((p) => p.id) : jourOk ? idsPresentsLe(donnees, demande.jour) : [];
  const idsQui = quiChoisi ?? idsParDefaut;
  const personnesQui = useMemo(() => personnesDe(donnees, [], idsQui), [donnees.personnes, idsQui.join('|')]);
  const reglages = donnees.reglages;
  const complet = { ...demande, budgetMax: nombreOuNull(budgetTxt), dureeMax: nombreOuNull(dureeTxt), depuis: moi ?? depart?.point ?? null, personnes: personnesQui, aEviter, transports, trajetLongKm: reglages.trajetLongKm, masquerContraintes: masquer };

  // La météo du jour choisi (dans la ville demandée, sinon celle où l'on est ce jour-là) : s'il pleut, les lieux à l'abri passent d'abord
  const cacheMeteo = useMeteo();
  const nomVilleMeteo = demande.zone !== '' ? demande.zone : jourOk ? etapeDuJour(demande.jour, donnees.etapes)?.nom : undefined;
  const meteoJour = jourOk ? meteoDuJour(cacheMeteo, nomVilleMeteo, demande.jour) : null;
  const pluie = meteoJour !== null && pluieAnnoncee(meteoJour);
  const pointMeteo = nomVilleMeteo ? pointMeteoDeLEtape(nomVilleMeteo) : null;
  const toutes = useMemo(() => {
    const trouves = filtrerLieux(lieux, complet, donnees.suiviLieux, vols);
    return pluie && demande.tri === 'pertinence' ? abritesDAbord(trouves) : trouves;
  }, [lieux, demande, budgetTxt, dureeTxt, depart, moi, donnees.suiviLieux, vols, personnesQui, aEviter, transports, reglages.trajetLongKm, masquer, pluie]);
  // Combien de lieux sont masqués parce qu'ils empêcheraient d'attraper un vol (pour le dire clairement)
  const filtreVols = jourOk && heureDeLaDemande(demande) !== '' && vols.length > 0;
  const masquesVol = useMemo(
    () => (filtreVols ? filtrerLieux(lieux, { ...complet, depuis: null }, donnees.suiviLieux, []).length - toutes.length : 0),
    [filtreVols, lieux, demande, budgetTxt, dureeTxt, donnees.suiviLieux, toutes],
  );
  const propositions = toutes.filter((p) => (vue === 'envies' ? p.souhait !== '' : vue === 'favoris' ? p.favori : true)).filter((p) => !(cacherFaits && p.fait));
  const tirage = surprise !== null ? propositions.find((p) => p.lieu.id === surprise) : undefined;
  const affichees = tirage ? [tirage] : propositions.slice(0, limite);

  function tirerAuHasard() {
    const candidats = propositions.filter((p) => !p.fait && p.ouvert.etat !== 'non');
    if (candidats.length === 0) return;
    const autres = candidats.filter((p) => p.lieu.id !== surprise);
    const choix = (autres.length > 0 ? autres : candidats)[Math.floor(Math.random() * (autres.length > 0 ? autres.length : candidats.length))];
    definirSurprise(choix.lieu.id);
  }

  // « Autour de moi » : la position vient du téléphone (il demande la permission) ; elle reste dans cet écran, rien n'est envoyé
  function autourDeMoi() {
    if (!('geolocation' in navigator)) {
      definirEtatPosition('indisponible');
      return;
    }
    definirEtatPosition('recherche');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        definirMoi({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        definirEtatPosition('');
        maj({ zone: '', tri: 'distance' });
      },
      () => definirEtatPosition('refus'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 60000 },
    );
  }

  async function choisir(p: Proposition) {
    if (principal) {
      // « Autre idée » : le choix devient le plan B du créneau (il en remplace le contenu s'il existe déjà)
      const existant = alternatifDe(donnees, principal.id);
      const base = existant ?? creerAlternative(principal, nouvelId('creneau'));
      await enregistrerCreneau({
        ...base,
        titre: p.lieu.nom,
        lieuId: p.lieu.id,
        budgetEstime: null,
        budgetReel: null,
        dureeMin: base.debut === '' && base.fin === '' ? (p.lieu.duree?.maxMin ?? null) : base.dureeMin,
      });
      aller(lienJour(principal.jour));
      return;
    }
    if (!jourOk) return;
    const debut = demande.debut !== '' && heureValide(demande.debut) ? demande.debut : '';
    const devise = p.lieu.prix?.devise ?? deviseDuJour(donnees, demande.jour);
    await enregistrerCreneau(creneauDepuisLieu(p.lieu, nouvelId('creneau'), demande.jour, demande.periode, debut, devise));
    aller(lienJour(demande.jour));
  }

  const actionLibelle = principal ? 'Choisir comme plan B' : jourOk ? `Ajouter au ${formatDateIso(demande.jour)}` : '';
  const actionActive = principal !== undefined || jourOk;
  const retour = principal ? { href: lienJour(principal.jour), libelle: 'Journée' } : undefined;

  return (
    <Page titre={principal ? 'Autre idée' : 'Idées'} retour={retour}>
      {ERREURS_BASE_LIEUX.length > 0 && (
        <div class="message erreur" role="alert">
          <strong>Certaines fiches de la base sont refusées par le contrôle des sources :</strong>
          <ul>
            {ERREURS_BASE_LIEUX.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {props.planbDe && !principal && (
        <div class="message erreur" role="alert">
          Le créneau de départ n'existe plus. Tu peux quand même chercher des lieux ci-dessous.
        </div>
      )}
      {principal && (
        <div class="message info">
          Autre idée pour « {principal.titre} » ({formatDateIso(principal.jour)}). Ce que tu choisis devient son plan B.
        </div>
      )}

      <div class="recherche-bloc">
        <input
          type="search"
          class="recherche"
          value={demande.mots}
          placeholder="Chercher un lieu, un plat, un quartier…"
          autocomplete="off"
          aria-label="Chercher"
          onInput={(e) => maj({ mots: e.currentTarget.value })}
        />
        <div class="chips defilant" role="group" aria-label="Où ?">
          <button type="button" class={`chip${demande.zone === '' ? ' choisi' : ''}`} onClick={() => maj({ zone: '' })}>
            Partout
          </button>
          {zones.map((z) => (
            <button type="button" key={z} class={`chip${demande.zone === z ? ' choisi' : ''}`} onClick={() => maj({ zone: z })}>
              {z}
            </button>
          ))}
        </div>
        <div class="chips defilant" role="group" aria-label="Quoi ?">
          {CATEGORIES.map((c: Categorie) => {
            const actif = demande.categories.includes(c);
            return (
              <label key={c} class={`chip${actif ? ' choisi' : ''}`}>
                <input type="checkbox" checked={actif} onChange={() => maj({ categories: actif ? demande.categories.filter((x) => x !== c) : [...demande.categories, c] })} />
                {LIBELLES_CATEGORIE[c]}
              </label>
            );
          })}
        </div>
      </div>

      <Repli titre="Filtres" detail={jourOk ? `Pour le ${formatDateIso(demande.jour)}` : 'Jour, qui, budget, tri…'}>
        <form class="formulaire" onSubmit={(e) => e.preventDefault()} noValidate>
          {!principal && (
            <>
              <fieldset class="groupe">
                <legend>Quel jour ?</legend>
                <div class="chips" role="group" aria-label="Jour">
                  {[
                    { iso: aujourdhui, libelle: "Aujourd'hui" },
                    { iso: demain, libelle: 'Demain' },
                  ].map((j) => (
                    <button type="button" key={j.iso} class={`chip${demande.jour === j.iso ? ' choisi' : ''}`} aria-pressed={demande.jour === j.iso} onClick={() => { definirAutreJour(false); maj({ jour: demande.jour === j.iso ? '' : j.iso }); }}>
                      {j.libelle}
                    </button>
                  ))}
                  <button type="button" class={`chip${autreJourVisible ? ' choisi' : ''}`} aria-pressed={autreJourVisible} onClick={() => { if (autreJourVisible) { definirAutreJour(false); maj({ jour: '' }); } else definirAutreJour(true); }}>
                    Un autre jour
                  </button>
                </div>
                {autreJourVisible && <input type="date" aria-label="Quel jour ?" value={demande.jour} onInput={(e) => maj({ jour: e.currentTarget.value })} />}
              </fieldset>
              <div class="rangee-champs">
                <Champ etiquette="Moment">
                  <select value={demande.periode} onChange={(e) => maj({ periode: e.currentTarget.value as Periode | '' })}>
                    <option value="">Pas de moment</option>
                    {PERIODES.map((p) => (
                      <option key={p} value={p}>
                        {LIBELLES_PERIODE[p]}
                      </option>
                    ))}
                  </select>
                </Champ>
                <Champ etiquette="Heure (facultatif)">
                  <input type="time" value={demande.debut} onInput={(e) => maj({ debut: e.currentTarget.value })} />
                </Champ>
              </div>
            </>
          )}

          <fieldset class="groupe">
            <legend>Qui ?</legend>
            {donnees.personnes.length === 0 ? (
              <p class="discret">
                Aucune personne enregistrée : <a href="#/personnes">ajoute les personnes du voyage</a> pour voir ce qui convient à chacun.
              </p>
            ) : (
              <>
                {donnees.groupes.length > 0 && (
                  <div class="chips" role="group" aria-label="Groupes">
                    {donnees.groupes.map((g) => {
                      const choisi = groupeComplet(g, idsQui);
                      return (
                        <label key={g.id} class={`chip${choisi ? ' choisi' : ''}`}>
                          <input
                            type="checkbox"
                            checked={choisi}
                            onChange={() => {
                              definirSurprise(null);
                              definirQui(choisi ? idsQui.filter((id) => !g.personneIds.includes(id)) : [...new Set([...idsQui, ...g.personneIds])]);
                            }}
                          />
                          <span>{g.nom}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
                <details class="plus-detail" open={quiChoisi !== null}>
                  <summary>{quiChoisi === null ? `Choisir des personnes (${idsQui.length} présente${idsQui.length > 1 ? 's' : ''})` : `Personnes choisies : ${idsQui.length}`}</summary>
                  <div class="chips" role="group" aria-label="Personnes">
                    {donnees.personnes.map((p) => {
                      const choisi = idsQui.includes(p.id);
                      return (
                        <label key={p.id} class={`chip${choisi ? ' choisi' : ''}`}>
                          <input
                            type="checkbox"
                            checked={choisi}
                            onChange={() => {
                              definirSurprise(null);
                              definirQui(choisi ? idsQui.filter((id) => id !== p.id) : [...idsQui, p.id]);
                            }}
                          />
                          <span>{p.prenom}</span>
                        </label>
                      );
                    })}
                  </div>
                </details>
                <p class="champ-aide">
                  {quiChoisi === null ? (jourOk || principal ? 'Par défaut : les personnes présentes ce jour-là.' : 'Choisis un jour, ou les personnes concernées, pour voir leurs contraintes.') : 'Choix manuel.'}{' '}
                  {quiChoisi !== null && (
                    <button type="button" class="bouton secondaire petit" onClick={() => definirQui(null)}>
                      Revenir au choix automatique
                    </button>
                  )}
                </p>
              </>
            )}
          </fieldset>

          <div class="rangee-champs">
            <Champ etiquette="Budget max par personne" aide="Monnaie du lieu (THB)">
              <input type="text" inputMode="decimal" value={budgetTxt} onInput={(e) => { definirSurprise(null); definirBudget(e.currentTarget.value); }} />
            </Champ>
            <Champ etiquette="Durée max (minutes)">
              <input type="text" inputMode="numeric" value={dureeTxt} onInput={(e) => { definirSurprise(null); definirDuree(e.currentTarget.value); }} />
            </Champ>
          </div>

          <fieldset class="groupe">
            <legend>À éviter ce jour</legend>
            <ChoixListe options={A_EVITER} libelles={LIBELLES_A_EVITER} valeur={aEviter} onChange={(v) => { definirSurprise(null); definirAEviter(v); }} legende="À éviter ce jour" />
            <p class="champ-aide">Réglage de base dans <a href="#/rythme">Rythme et préférences</a>. Seuls les lieux dont une source en parle sont signalés.</p>
          </fieldset>
          <fieldset class="groupe">
            <legend>Transport</legend>
            <ChoixListe options={MODES_TRAJET} libelles={LIBELLES_MODE} valeur={transports} onChange={(v) => { definirSurprise(null); definirTransports(v); }} legende="Transports acceptés" />
            <p class="champ-aide">Sans choix, tous. Seuls les lieux dont une source donne l'accès sont concernés.</p>
          </fieldset>
          <label class="interrupteur">
            <input type="checkbox" checked={masquer} onChange={(e) => { definirSurprise(null); definirMasquer(e.currentTarget.checked); }} />
            <span>Masquer les lieux qui contredisent clairement une contrainte (sinon : signalés avec la raison)</span>
          </label>
          <label class="interrupteur">
            <input type="checkbox" checked={demande.seulementOuverts} onChange={(e) => maj({ seulementOuverts: e.currentTarget.checked })} />
            <span>Seulement ce qui est ouvert à ce moment (« à vérifier » est gardé)</span>
          </label>
          <label class="interrupteur">
            <input type="checkbox" checked={cacherFaits} onChange={(e) => { definirSurprise(null); definirCacherFaits(e.currentTarget.checked); }} />
            <span>Cacher ce que j'ai déjà fait</span>
          </label>

          <Champ etiquette="Parmi">
            <select value={vue} onChange={(e) => { definirSurprise(null); definirVue(e.currentTarget.value as typeof vue); }}>
              <option value="tous">Tous les lieux</option>
              <option value="envies">Mes envies seulement</option>
              <option value="favoris">Mes favoris seulement</option>
            </select>
          </Champ>
          <Champ etiquette="Trier par" aide="Des critères visibles, jamais une opinion.">
            <select value={demande.tri} onChange={(e) => maj({ tri: e.currentTarget.value as Tri })}>
              {TRIS.map((t) => (
                <option key={t.cle} value={t.cle}>
                  {t.libelle}
                </option>
              ))}
            </select>
          </Champ>
        </form>
      </Repli>

      {meteoJour && (
        <>
          <MeteoJour meteo={meteoJour} majLe={pointMeteo ? cacheMeteo[pointMeteo.cle]?.chargeLe : undefined} />
          {pluie && demande.tri === 'pertinence' && <p class="discret">Pluie annoncée ce jour-là : les lieux à l'abri passent en premier.</p>}
        </>
      )}

      <section aria-label="Résultats" class="pile">
        <div class="resultats-entete">
          <strong>
            {propositions.length} lieu{propositions.length > 1 ? 'x' : ''}
          </strong>
          <div class="boutons-ligne">
            <button type="button" class="bouton secondaire petit" disabled={propositions.length === 0} onClick={tirerAuHasard}>
              Surprends-moi
            </button>
            <button type="button" class="bouton secondaire petit" disabled={etatPosition === 'recherche'} onClick={autourDeMoi}>
              {etatPosition === 'recherche' ? 'Je te cherche…' : 'Autour de moi'}
            </button>
            {tirage && (
              <button type="button" class="bouton secondaire petit" onClick={() => definirSurprise(null)}>
                Voir toute la liste
              </button>
            )}
          </div>
        </div>
        {moi && (
          <p class="discret">
            Distances depuis ta position, à vol d'oiseau (elle reste sur ce téléphone, rien n'est envoyé).{' '}
            <button type="button" class="bouton secondaire petit" onClick={() => { definirMoi(null); maj({}); }}>
              Revenir au logement
            </button>
          </p>
        )}
        {etatPosition === 'refus' && <p class="attention-texte">Position non disponible : autorise la localisation pour Safari (Réglages de l'iPhone, Confidentialité, Service de localisation), puis réessaie.</p>}
        {etatPosition === 'indisponible' && <p class="attention-texte">Ce téléphone ne donne pas sa position à l'app.</p>}
        {filtreVols && masquesVol > 0 && (
          <p class="attention-texte">
            {masquesVol} lieu{masquesVol > 1 ? 'x sont masqués' : ' est masqué'} : {masquesVol > 1 ? 'ils' : 'il'} t'empêcher{masquesVol > 1 ? 'aient' : 'ait'} d'attraper un de tes vols (trajet vers l'aéroport compris). Change l'heure ou le jour pour les revoir.
          </p>
        )}
        {demande.categories.includes('cannabis') && (
          <div class="message attention" role="status">
            <strong>{TITRE_REGLE_CANNABIS}.</strong>
            <span>{TEXTE_REGLE_CANNABIS}</span>
            <span>{TEXTE_VERIFIER_LICENCE}</span>
            <span class="discret">
              Sources :{' '}
              <a href={SOURCE_REGLES_CANNABIS.lien} target="_blank" rel="noopener noreferrer">
                {SOURCE_REGLES_CANNABIS.libelle}
              </a>{' '}
              ·{' '}
              <a href={SOURCE_CARTE_LICENCES.lien} target="_blank" rel="noopener noreferrer">
                {SOURCE_CARTE_LICENCES.libelle}
              </a>
            </span>
          </div>
        )}
        <details class="a-savoir">
          <summary>À savoir sur ces résultats</summary>
          <div class="plus-detail-corps">
            {jourOk && !principal && (
              <p class="discret">
                Ce jour : {activitesDuJour(donnees, demande.jour)} activité{activitesDuJour(donnees, demande.jour) > 1 ? 's' : ''} déjà prévue{activitesDuJour(donnees, demande.jour) > 1 ? 's' : ''}
                {reglages.rythme.activitesMax !== null ? ` sur ${reglages.rythme.activitesMax} souhaitée${reglages.rythme.activitesMax > 1 ? 's' : ''} (rythme réglé).` : '. Aucune limite réglée.'}
              </p>
            )}
            {moi ? (
              <p class="discret">Distances calculées depuis ta position, à vol d'oiseau.</p>
            ) : depart ? (
              <p class="discret">Distances calculées depuis « {depart.nom} », à vol d'oiseau.</p>
            ) : (
              <p class="discret">{jourOk ? 'Aucun logement avec des coordonnées ce jour-là : les distances ne sont pas affichées.' : 'Choisis un jour pour voir les distances depuis ton logement.'}</p>
            )}
            {filtreVols && masquesVol === 0 && <p class="discret">Les lieux qui t'empêcheraient d'attraper un de tes vols sont masqués ; aucun ne l'est pour ce moment.</p>}
            <p class="discret">Prix en monnaie locale, par personne ; pour le groupe choisi dans « Qui ? », chacun paie le tarif de son âge quand la source en donne un. L'équivalent en euros s'affiche quand un taux de change est enregistré (Plus, puis Taux de change).</p>
          </div>
        </details>

        {affichees.length === 0 && (
          <section class="carte">
            <p>Aucun lieu ne correspond. Retire un filtre (catégorie, budget, durée, mots-clés) ou choisis « Partout ».</p>
          </section>
        )}
        {affichees.map((p) => (
          <CartePropositon key={p.lieu.id} p={p} taux={reglages.tauxChange} personnes={personnesQui} action={actionLibelle} actionActive={actionActive} surprise={tirage !== undefined} onAction={() => void choisir(p)} origine={origine} />
        ))}
      </section>

      {!tirage && propositions.length > limite && (
        <button type="button" class="bouton secondaire" onClick={() => definirLimite(limite + 15)}>
          Voir plus de lieux ({propositions.length - limite} restants)
        </button>
      )}

      <a class="bouton secondaire" href={lienNouveauLieu()}>
        Ajouter un lieu à ma base
      </a>
    </Page>
  );
}
