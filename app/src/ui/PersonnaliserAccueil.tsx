import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { CONTENUS, LONGUEUR_MAX_NOM, afficherEn, contenuDe, creerDossier, definirGrand, deplacer, deplacerDansDossier, idDossierLibre, masquer, nouveauDepart, placeDe, rangerDansDossier, renommerDossier, supprimerDossier } from '../lib/accueil.ts';
import type { IdContenu, ModeAffichage } from '../lib/accueil.ts';
import { BoutonConfirme, Champ, Page } from './commun.tsx';
import { PICTO_DE } from './contenusAccueil.ts';
import { IconeApp } from './Pictos.tsx';
import { changerAccueil, useAccueilRegle } from './accueil.ts';
import { aller, lienModifierAccueil, lienModifierDossier } from './routeur.ts';

// « Mon accueil » : choisir ce qui s'affiche, comment (icône ou widget), dans quel ordre, et le ranger dans des dossiers.
// Tout est en boutons (pas de glisser-déposer) : ça marche sous le doigt comme au clavier.

const LIBELLE_MODE: Record<ModeAffichage, string> = { icone: 'Icône', widget: 'Widget' };

function Fleche(props: { libelle: string; haut: boolean; inactif: boolean; onClick: () => void }) {
  return (
    <button type="button" class="bouton-rond" aria-label={props.libelle} disabled={props.inactif} onClick={props.onClick}>
      {props.haut ? '↑' : '↓'}
    </button>
  );
}

function Fleches(props: { nom: string; premier: boolean; dernier: boolean; onHaut: () => void; onBas: () => void }) {
  return (
    <span class="reglage-fleches">
      <Fleche libelle={`Monter ${props.nom}`} haut inactif={props.premier} onClick={props.onHaut} />
      <Fleche libelle={`Descendre ${props.nom}`} haut={false} inactif={props.dernier} onClick={props.onBas} />
    </span>
  );
}

function Ligne(props: { picto: Parameters<typeof IconeApp>[0]['nom']; titre: string; detail?: string; droite?: ComponentChildren; children?: ComponentChildren }) {
  return (
    <li class="reglage-ligne">
      <div class="reglage-tete">
        <IconeApp nom={props.picto} petite />
        <span class="reglage-texte">
          <strong>{props.titre}</strong>
          {props.detail !== undefined && props.detail !== '' && <small>{props.detail}</small>}
        </span>
        {props.droite}
      </div>
      {props.children && <div class="reglage-choix">{props.children}</div>}
    </li>
  );
}

export function PersonnaliserAccueil() {
  const regle = useAccueilRegle();
  const n = regle.elements.length;

  function nouveauDossier() {
    const id = idDossierLibre(regle);
    changerAccueil((a) => creerDossier(a, id));
    aller(lienModifierDossier(id));
  }

  return (
    <Page titre="Mon accueil" retour={{ href: '#/', libelle: 'Accueil' }}>
      <p class="note">Choisis ce qui s'affiche sur l'accueil, en icône ou en widget, dans l'ordre que tu veux. Ça reste sur ce téléphone et ne change rien à tes données.</p>

      <p class="section-titre">Sur l'accueil</p>
      <ul class="reglage-liste carte">
        {regle.elements.map((e, i) => {
          const fleches = <Fleches nom={e.type === 'dossier' ? e.nom : (contenuDe(e.id)?.nom ?? '')} premier={i === 0} dernier={i === n - 1} onHaut={() => changerAccueil((a) => deplacer(a, i, -1))} onBas={() => changerAccueil((a) => deplacer(a, i, 1))} />;
          if (e.type === 'dossier') {
            return (
              <Ligne key={e.id} picto="dossier" titre={e.nom} detail={e.contenus.length === 0 ? 'Dossier vide' : e.contenus.length === 1 ? 'Dossier · 1 contenu' : `Dossier · ${e.contenus.length} contenus`} droite={fleches}>
                <a class="bouton secondaire petit" href={lienModifierDossier(e.id)}>
                  Modifier ce dossier
                </a>
              </Ligne>
            );
          }
          const c = contenuDe(e.id);
          if (!c) return null;
          const masquerCe = (
            <button type="button" class="bouton-texte masquer" onClick={() => changerAccueil((a) => masquer(a, e.id))}>
              Masquer
            </button>
          );
          // Une simple icône tient sur une ligne ; un widget (ou un choix icône / widget) a une seconde ligne
          if (c.modes.length === 1 && c.modes[0] === 'icone') {
            return (
              <Ligne
                key={e.id}
                picto={PICTO_DE[e.id]}
                titre={c.nom}
                droite={
                  <>
                    {masquerCe}
                    {fleches}
                  </>
                }
              />
            );
          }
          return (
            <Ligne key={e.id} picto={PICTO_DE[e.id]} titre={c.nom} detail={c.detail} droite={fleches}>
              {c.modes.length > 1 ? (
                <div class="segments" role="group" aria-label={`Affichage de ${c.nom}`}>
                  {c.modes.map((m) => (
                    <button key={m} type="button" class={e.mode === m ? 'actif' : ''} aria-pressed={e.mode === m} onClick={() => changerAccueil((a) => afficherEn(a, e.id, m))}>
                      {LIBELLE_MODE[m]}
                    </button>
                  ))}
                </div>
              ) : (
                <span class="etiquette">{LIBELLE_MODE[e.mode]}</span>
              )}
              {c.grand && e.mode === 'widget' && (
                <div class="segments" role="group" aria-label={`Taille du widget ${c.nom}`}>
                  {([false, true] as const).map((g) => (
                    <button key={String(g)} type="button" class={(e.grand === true) === g ? 'actif' : ''} aria-pressed={(e.grand === true) === g} onClick={() => changerAccueil((a) => definirGrand(a, e.id, g))}>
                      {g ? 'Grand' : 'Petit'}
                    </button>
                  ))}
                </div>
              )}
              {masquerCe}
            </Ligne>
          );
        })}
      </ul>

      <button type="button" class="bouton secondaire" onClick={nouveauDossier}>
        Nouveau dossier
      </button>

      {regle.masques.length > 0 && (
        <>
          <p class="section-titre">Masqués</p>
          <ul class="reglage-liste carte">
            {regle.masques.map((id) => {
              const c = contenuDe(id);
              if (!c) return null;
              return (
                <Ligne key={id} picto={PICTO_DE[id]} titre={c.nom} detail={c.detail}>
                  {c.modes.map((m) => (
                    <button key={m} type="button" class="bouton secondaire petit" onClick={() => changerAccueil((a) => afficherEn(a, id, m))}>
                      {c.modes.length > 1 ? `Afficher en ${LIBELLE_MODE[m].toLowerCase()}` : 'Afficher'}
                    </button>
                  ))}
                </Ligne>
              );
            })}
          </ul>
        </>
      )}

      <p class="section-titre">Remettre comme au départ</p>
      <BoutonConfirme
        libelle="Remettre l'accueil de départ"
        question="Remettre l'accueil comme au départ ? Tes dossiers et ton ordre seront effacés (tes données ne changent pas)."
        oui="Oui, remettre"
        onConfirme={() => changerAccueil(() => nouveauDepart())}
      />
    </Page>
  );
}

// Un dossier : son nom, ce qu'il contient (dans l'ordre), ce qu'on peut y ajouter
export function EditerDossier(props: { id: string }) {
  const regle = useAccueilRegle();
  const dossier = regle.elements.find((e) => e.type === 'dossier' && e.id === props.id);
  const [texte, definirTexte] = useState<string | null>(null);
  const retour = { href: lienModifierAccueil(), libelle: 'Mon accueil' };
  if (!dossier || dossier.type !== 'dossier') {
    return (
      <Page titre="Dossier" retour={retour}>
        <p class="note">Ce dossier n'existe plus.</p>
      </Page>
    );
  }
  const dedans = dossier.contenus;
  const candidats = CONTENUS.filter((c) => (c.modes as readonly string[]).includes('icone') && !dedans.includes(c.id as IdContenu));

  function ou(id: IdContenu): string {
    const p = placeDe(regle, id);
    if (p.lieu === 'masque') return 'Masqué pour l\'instant';
    if (p.lieu === 'dossier') {
      const autre = regle.elements.find((e) => e.type === 'dossier' && e.id === p.dossierId);
      return autre && autre.type === 'dossier' ? `Dans « ${autre.nom} »` : 'Dans un dossier';
    }
    return 'Sur l\'accueil';
  }

  return (
    <Page titre={dossier.nom} retour={retour}>
      <Champ etiquette="Nom du dossier">
        <input
          type="text"
          value={texte ?? dossier.nom}
          maxLength={LONGUEUR_MAX_NOM}
          autocomplete="off"
          onInput={(ev) => {
            const v = (ev.currentTarget as HTMLInputElement).value;
            definirTexte(v);
            changerAccueil((a) => renommerDossier(a, dossier.id, v));
          }}
          onBlur={() => definirTexte(null)}
        />
      </Champ>

      <p class="section-titre">Dans ce dossier</p>
      {dedans.length === 0 ? (
        <p class="note">Il est vide. Ajoute des contenus avec les boutons ci-dessous.</p>
      ) : (
        <ul class="reglage-liste carte">
          {dedans.map((id, i) => {
            const c = contenuDe(id);
            if (!c) return null;
            return (
              <Ligne
                key={id}
                picto={PICTO_DE[id]}
                titre={c.nom}
                droite={
                  <>
                    <button type="button" class="bouton-texte masquer" onClick={() => changerAccueil((a) => rangerDansDossier(a, dossier.id, id, false))}>
                      Sortir
                    </button>
                    <Fleches nom={c.nom} premier={i === 0} dernier={i === dedans.length - 1} onHaut={() => changerAccueil((a) => deplacerDansDossier(a, dossier.id, i, -1))} onBas={() => changerAccueil((a) => deplacerDansDossier(a, dossier.id, i, 1))} />
                  </>
                }
              />
            );
          })}
        </ul>
      )}

      <p class="section-titre">Ajouter au dossier</p>
      <ul class="reglage-liste carte">
        {candidats.map((c) => {
          const id = c.id as IdContenu;
          return (
            <Ligne
              key={id}
              picto={PICTO_DE[id]}
              titre={c.nom}
              detail={ou(id)}
              droite={
                <button type="button" class="bouton secondaire pastille" aria-label={`Ajouter ${c.nom} au dossier`} onClick={() => changerAccueil((a) => rangerDansDossier(a, dossier.id, id, true))}>
                  Ajouter
                </button>
              }
            />
          );
        })}
      </ul>
      <p class="note">Un contenu est à un seul endroit : l'ajouter ici le retire de l'accueil ou de l'autre dossier. Pour le garder sur l'accueil, sors-le du dossier.</p>

      <BoutonConfirme
        libelle="Supprimer le dossier"
        question="Supprimer ce dossier ? Ses contenus reviennent sur l'accueil, rien n'est perdu."
        oui="Oui, supprimer"
        onConfirme={() => {
          changerAccueil((a) => supprimerDossier(a, dossier.id));
          aller(lienModifierAccueil());
        }}
      />
    </Page>
  );
}
