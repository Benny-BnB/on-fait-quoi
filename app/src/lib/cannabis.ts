// Le cannabis en Thaïlande : ce que l'app affiche sur les fiches « boutiques de cannabis », avec la source de chaque fait.
// L'app n'en fait jamais la promotion : ces fiches ne se montrent que si on choisit la catégorie, et elles disent d'abord la règle.

export type SourceTexte = { libelle: string; lien: string };

// SPF Affaires étrangères (Belgique), rubrique « Drogues » de la page « Législation locale en Thaïlande », mise à jour le 18 novembre 2026
export const SOURCE_REGLES_CANNABIS: SourceTexte = {
  libelle: 'SPF Affaires étrangères de Belgique, « Législation locale en Thaïlande » (mis à jour le 18/11/2026)',
  lien: 'https://diplomatie.belgium.be/fr/pays/thailande/voyager-en-thailande-conseils-aux-voyageurs/legislation-locale-en-thailande',
};

// The Thaiger, 23 avril 2026 : le Département de la médecine thaïe et alternative a lancé MC-GIS, une carte publique des boutiques et cultures autorisées
export const SOURCE_CARTE_LICENCES: SourceTexte = {
  libelle: 'The Thaiger, « Thailand launches online map to track cannabis shops nationwide » (23 avril 2026)',
  lien: 'https://thethaiger.com/news/national/thailand-launches-cannabis-shop-tracker',
};

export const TITRE_REGLE_CANNABIS = 'Cannabis : usage médical seulement';

export const TEXTE_REGLE_CANNABIS =
  "La consommation récréative de cannabis est illégale en Thaïlande. Les fleurs ne s'achètent que pour un usage médical, sur ordonnance d'un professionnel de santé thaïlandais agréé, auprès d'un distributeur titulaire d'une licence, et à partir de 20 ans. Fumer dans un lieu public est interdit (amende de 25 000 bahts et 3 mois de prison) ; sortir du cannabis du pays est interdit, et le rapporter en Belgique aussi.";

export const TEXTE_VERIFIER_LICENCE =
  "Ces fiches viennent de guides publiés entre 2023 et 2025 : elles ne prouvent ni que la boutique existe encore, ni qu'elle a sa licence. Avant d'y aller, cherche-la sur MC-GIS, la carte officielle des boutiques autorisées lancée en avril 2026 par le Département de la médecine thaïe et alternative.";
