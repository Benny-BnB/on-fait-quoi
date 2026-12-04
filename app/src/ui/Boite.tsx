import { useEffect, useRef, useState } from 'preact/hooks';
import { ajouterALaBoite, changerEtat, fichiersDe, lirePhoto, reduirePhoto, retirerDeLaBoite, useBoite } from '../data/boite.ts';
import { nouvelId } from '../data/defauts.ts';
import { aEnvoyer, elementValide, LIBELLES_ETAT, LIBELLES_GENRE, nouvelElement, texteDeLaBoite } from '../lib/boite.ts';
import type { ElementBoite } from '../lib/boite.ts';
import { actionAutorisee, ecrireWifiSeulement, LIBELLE_RESEAU, lireWifiSeulement, reseauActuel } from '../lib/reseau.ts';
import type { Reseau } from '../lib/reseau.ts';
import { formatDateHeure } from '../lib/format.ts';
import { Page } from './commun.tsx';

// Le réseau change (Wi-Fi de l'hôtel le soir) : l'écran le suit
function useReseau(): Reseau {
  const [reseau, definirReseau] = useState<Reseau>(() => reseauActuel());
  useEffect(() => {
    const maj = () => definirReseau(reseauActuel());
    window.addEventListener('online', maj);
    window.addEventListener('offline', maj);
    const connexion = (navigator as Navigator & { connection?: EventTarget }).connection;
    connexion?.addEventListener('change', maj);
    return () => {
      window.removeEventListener('online', maj);
      window.removeEventListener('offline', maj);
      connexion?.removeEventListener('change', maj);
    };
  }, []);
  return reseau;
}

function Miniature(props: { id: string }) {
  const [adresse, definirAdresse] = useState('');
  useEffect(() => {
    let url = '';
    let vivant = true;
    void lirePhoto(props.id).then((b) => {
      if (b && vivant) {
        url = URL.createObjectURL(b);
        definirAdresse(url);
      }
    });
    return () => {
      vivant = false;
      if (url !== '') URL.revokeObjectURL(url);
    };
  }, [props.id]);
  return adresse === '' ? <span class="miniature vide" aria-hidden="true" /> : <img class="miniature" src={adresse} alt="Photo gardée dans la boîte" />;
}

function LigneBoite(props: { e: ElementBoite }) {
  const { e } = props;
  return (
    <div class={`boite-element${e.etat === 'a-envoyer' ? '' : ' fait'}`}>
      <div class="boite-entete">
        <span class="etiquette">{LIBELLES_GENRE[e.genre]}</span>
        <span class={`etiquette${e.etat === 'a-envoyer' ? ' attention' : ' neutre'}`}>{LIBELLES_ETAT[e.etat]}</span>
        <span class="discret">{formatDateHeure(new Date(e.creeLe))}</span>
      </div>
      {e.texte !== '' && <p class="boite-texte">{e.texte}</p>}
      {e.photos.length > 0 && (
        <div class="miniatures">
          {e.photos.map((id) => (
            <Miniature key={id} id={id} />
          ))}
        </div>
      )}
      <div class="rangee">
        {e.etat !== 'traite' && (
          <button type="button" class="bouton secondaire petit" onClick={() => void changerEtat([e.id], 'traite')}>
            Marquer comme traité
          </button>
        )}
        <button type="button" class="bouton lien petit" onClick={() => void retirerDeLaBoite(e.id)}>
          Supprimer
        </button>
      </div>
    </div>
  );
}

export function Boite() {
  const boite = useBoite();
  const reseau = useReseau();
  const [texte, definirTexte] = useState('');
  const [photos, definirPhotos] = useState<File[]>([]);
  const [apercus, definirApercus] = useState<string[]>([]);
  const [message, definirMessage] = useState('');
  const [wifiSeulement, definirWifiSeulement] = useState<boolean>(() => lireWifiSeulement());
  const [confirmeWifi, definirConfirmeWifi] = useState(false);
  const [enCours, definirEnCours] = useState(false);
  const entree = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = photos.map((p) => URL.createObjectURL(p));
    definirApercus(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [photos]);

  const aPartager = aEnvoyer(boite);
  const autorisation = actionAutorisee(reseau, wifiSeulement, confirmeWifi);

  async function garder() {
    if (!elementValide(texte, photos.length)) return;
    definirEnCours(true);
    definirMessage('');
    try {
      const reduites: Blob[] = [];
      for (const p of photos) reduites.push(await reduirePhoto(p));
      const ids = reduites.map(() => nouvelId('photo'));
      await ajouterALaBoite(nouvelElement(nouvelId('info'), texte, ids, new Date()), reduites);
      definirTexte('');
      definirPhotos([]);
      definirMessage('Gardé dans la boîte, même sans connexion. Tu pourras tout envoyer dès que tu as du réseau.');
    } catch {
      definirMessage("Impossible de garder cette photo ici. Essaie avec le texte seulement, ou une autre photo.");
    } finally {
      definirEnCours(false);
    }
  }

  async function envoyer() {
    if (!autorisation.ok || aPartager.length === 0) return;
    definirMessage('');
    const message = texteDeLaBoite(aPartager);
    try {
      const fichiers = await fichiersDe(aPartager);
      if (typeof navigator.share === 'function') {
        if (fichiers.length > 0 && typeof navigator.canShare === 'function' && navigator.canShare({ files: fichiers })) await navigator.share({ text: message, files: fichiers });
        else await navigator.share({ text: message });
      } else {
        await navigator.clipboard.writeText(message);
        definirMessage(`Texte copié : colle-le dans ta conversation. ${fichiers.length > 0 ? 'Les photos ne peuvent pas être jointes depuis ce navigateur.' : ''}`);
        return;
      }
      await changerEtat(aPartager.map((e) => e.id), 'envoye');
      definirMessage('Envoyé. Quand la réponse arrive, colle-la dans « Sauvegarde et import ».');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // la feuille de partage a été refermée
      definirMessage("L'envoi n'a pas pu se faire. Rien n'est perdu : tout reste dans la boîte.");
    }
  }

  const changerWifi = (v: boolean) => {
    definirWifiSeulement(v);
    ecrireWifiSeulement(v);
  };

  return (
    <Page titre="Ajouter une info" retour={{ href: '#/', libelle: 'Accueil' }}>
      <section class="carte">
        <h2>Garder pour plus tard</h2>
        <p class="discret">Un lien, un texte copié, ta demande en une phrase, ou une photo (billet, confirmation, adresse). Ça se garde tout de suite, même sans Internet.</p>
        <textarea
          class="boite-saisie"
          rows={4}
          placeholder="Colle un lien ou un texte, ou écris ce que tu veux : « ajoute un resto demain midi »"
          value={texte}
          onInput={(e) => definirTexte(e.currentTarget.value)}
          aria-label="Lien, texte ou demande"
        />
        <input ref={entree} type="file" accept="image/*" multiple class="cache" onChange={(e) => definirPhotos([...photos, ...Array.from(e.currentTarget.files ?? [])])} />
        {apercus.length > 0 && (
          <div class="miniatures">
            {apercus.map((u, i) => (
              <button type="button" class="miniature-retrait" key={u} onClick={() => definirPhotos(photos.filter((_, j) => j !== i))} aria-label={`Retirer la photo ${i + 1}`}>
                <img class="miniature" src={u} alt={`Photo ${i + 1}`} />
                <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
        )}
        <div class="rangee">
          <button type="button" class="bouton secondaire" onClick={() => entree.current?.click()}>
            {photos.length > 0 ? 'Ajouter une autre photo' : 'Ajouter une photo'}
          </button>
          <button type="button" class="bouton" onClick={() => void garder()} disabled={enCours || !elementValide(texte, photos.length)}>
            {enCours ? 'Un instant…' : 'Garder'}
          </button>
        </div>
        <p class="discret">Ne garde pas de photo de passeport ni de carte bancaire. Les photos sont réduites et leur position GPS cachée est retirée.</p>
        {message !== '' && <p class="message info">{message}</p>}
      </section>

      <section class="carte">
        <div class="carte-entete">
          <h2>À envoyer</h2>
          <span class="discret">{aPartager.length}</span>
        </div>
        <p class="discret">Réseau : {LIBELLE_RESEAU[reseau]}.</p>
        <label class="interrupteur">
          <input type="checkbox" checked={wifiSeulement} onChange={(e) => changerWifi(e.currentTarget.checked)} />
          <span>Envoyer et mettre à jour seulement en Wi-Fi</span>
        </label>
        {wifiSeulement && reseau === 'inconnu' && (
          <label class="interrupteur">
            <input type="checkbox" checked={confirmeWifi} onChange={(e) => definirConfirmeWifi(e.currentTarget.checked)} />
            <span>Je suis connecté en Wi-Fi</span>
          </label>
        )}
        {!autorisation.ok && aPartager.length > 0 && <p class="discret">{autorisation.raison}</p>}
        <button type="button" class="bouton" onClick={() => void envoyer()} disabled={!autorisation.ok || aPartager.length === 0}>
          {aPartager.length === 0 ? 'Rien à envoyer' : `Envoyer (${aPartager.length})`}
        </button>
        <p class="discret">Ça ouvre la feuille de partage : choisis ta conversation ou ton e-mail. Rien ne part tout seul.</p>
      </section>

      {boite.length > 0 && (
        <section class="carte">
          <h2>Dans la boîte</h2>
          {boite.map((e) => (
            <LigneBoite key={e.id} e={e} />
          ))}
        </section>
      )}
    </Page>
  );
}
