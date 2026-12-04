// « Besoin de… ? » : pharmacie, distributeur, toilettes, supermarché, hôpital, trouvés autour de soi dans Plans ou Google Maps.
// L'app n'envoie aucune position : le lien contient seulement le mot cherché, et c'est l'appli de cartes qui cherche autour du téléphone.

export type Besoin = { id: string; libelle: string; recherche: string; aide: string };

// Les mots de recherche sont en anglais : les deux applis de cartes les comprennent en Thaïlande comme aux Émirats
export const BESOINS: Besoin[] = [
  { id: 'pharmacie', libelle: 'Une pharmacie', recherche: 'pharmacy', aide: 'Médicaments, crème solaire, anti-moustiques.' },
  { id: 'distributeur', libelle: 'Un distributeur de billets', recherche: 'ATM', aide: 'Vérifie les frais et le plafond affichés avant de retirer.' },
  { id: 'toilettes', libelle: 'Des toilettes', recherche: 'public toilet', aide: 'Les centres commerciaux et les stations-service en ont presque toujours.' },
  { id: 'supermarche', libelle: 'Un supermarché ou une supérette', recherche: 'supermarket', aide: 'Eau, snacks, couches, lait.' },
  { id: 'hopital', libelle: 'Un hôpital ou une clinique', recherche: 'hospital', aide: "En cas d'urgence vitale, appelle d'abord les secours (voir la fiche Urgences de Pratique)." },
];

export type LiensBesoin = { plans: string; google: string };

export function liensBesoin(b: Pick<Besoin, 'recherche'>): LiensBesoin {
  const q = encodeURIComponent(b.recherche);
  return { plans: `https://maps.apple.com/?q=${q}`, google: `https://www.google.com/maps/search/?api=1&query=${q}` };
}
