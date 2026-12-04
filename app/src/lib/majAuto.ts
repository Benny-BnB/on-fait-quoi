// Installation automatique d'une nouvelle version : seulement à un moment sans risque.
// On n'interrompt jamais quelqu'un qui est en train d'écrire ou de remplir un écran : la bannière « Mettre à jour » reste alors là.

export type SituationMaj = {
  /** nom de l'écran affiché (voir ui/routeur.ts) */
  ecran: string;
  /** la personne est dans un champ de saisie (clavier ouvert, texte en cours) */
  enSaisie: boolean;
  /** l'app est au premier plan */
  visible: boolean;
};

// Vrai si l'app peut se recharger toute seule : sur l'accueil, au premier plan, sans saisie en cours.
export function peutInstallerSeul(s: SituationMaj): boolean {
  return s.visible && s.ecran === 'accueil' && !s.enSaisie;
}
