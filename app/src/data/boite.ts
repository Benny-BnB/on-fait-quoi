// La boîte est gardée dans le téléphone (IndexedDB), à part des données du voyage : elle n'entre ni dans les exports ni dans les sauvegardes.
// Les photos sont réduites et ré-encodées : cela retire aussi la position GPS cachée dans la photo.
import { useEffect, useState } from 'preact/hooks';
import { avecEtat, nomFichierPhoto, sansElement } from '../lib/boite.ts';
import type { ElementBoite, EtatBoite } from '../lib/boite.ts';
import { ecrireCle, lireCle, supprimerCle } from './stockage.ts';

const CLE_BOITE = 'boite';
const cleDePhoto = (id: string): string => `boite-photo-${id}`;
const EVENEMENT = 'on-fait-quoi:boite-changee';
const COTE_MAX = 1600;

export async function lireBoite(): Promise<ElementBoite[]> {
  try {
    return (await lireCle<ElementBoite[]>(CLE_BOITE)) ?? [];
  } catch {
    return [];
  }
}

async function ecrireBoite(liste: ElementBoite[]): Promise<void> {
  await ecrireCle(CLE_BOITE, liste);
  window.dispatchEvent(new Event(EVENEMENT));
}

export function useBoite(): ElementBoite[] {
  const [liste, definirListe] = useState<ElementBoite[]>([]);
  useEffect(() => {
    let vivant = true;
    const charger = () => {
      void lireBoite().then((l) => {
        if (vivant) definirListe(l);
      });
    };
    charger();
    window.addEventListener(EVENEMENT, charger);
    return () => {
      vivant = false;
      window.removeEventListener(EVENEMENT, charger);
    };
  }, []);
  return liste;
}

export async function ajouterALaBoite(element: ElementBoite, photos: Blob[]): Promise<void> {
  for (let i = 0; i < photos.length; i++) {
    const id = element.photos[i];
    const photo = photos[i];
    if (id !== undefined && photo !== undefined) await ecrireCle(cleDePhoto(id), photo);
  }
  await ecrireBoite([element, ...(await lireBoite())]);
}

export async function retirerDeLaBoite(id: string): Promise<void> {
  const liste = await lireBoite();
  const cible = liste.find((e) => e.id === id);
  for (const p of cible?.photos ?? []) await supprimerCle(cleDePhoto(p));
  await ecrireBoite(sansElement(liste, id));
}

export async function changerEtat(ids: string[], etat: EtatBoite): Promise<void> {
  await ecrireBoite(avecEtat(await lireBoite(), ids, etat));
}

export async function lirePhoto(id: string): Promise<Blob | undefined> {
  try {
    return await lireCle<Blob>(cleDePhoto(id));
  } catch {
    return undefined;
  }
}

// Les photos d'une liste d'éléments, prêtes à partager
export async function fichiersDe(elements: ElementBoite[]): Promise<File[]> {
  const fichiers: File[] = [];
  for (const e of elements) {
    for (let i = 0; i < e.photos.length; i++) {
      const id = e.photos[i];
      const blob = id !== undefined ? await lirePhoto(id) : undefined;
      if (blob) fichiers.push(new File([blob], nomFichierPhoto(e, i), { type: blob.type || 'image/jpeg' }));
    }
  }
  return fichiers;
}

// Réduit une photo (côté le plus long : 1600 px) et la ré-encode en JPEG : plus léger, et sans les métadonnées (position GPS comprise)
export async function reduirePhoto(fichier: File): Promise<Blob> {
  const bitmap = await createImageBitmap(fichier);
  const echelle = Math.min(1, COTE_MAX / Math.max(bitmap.width, bitmap.height));
  const largeur = Math.max(1, Math.round(bitmap.width * echelle));
  const hauteur = Math.max(1, Math.round(bitmap.height * echelle));
  const toile = document.createElement('canvas');
  toile.width = largeur;
  toile.height = hauteur;
  const contexte = toile.getContext('2d');
  if (!contexte) throw new Error('Photo illisible');
  contexte.drawImage(bitmap, 0, 0, largeur, hauteur);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) => toile.toBlob((b) => (b ? resolve(b) : reject(new Error('Photo illisible'))), 'image/jpeg', 0.82));
}
