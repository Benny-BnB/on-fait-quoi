// Réseau : l'app ne se connecte pas toute seule en données mobiles à l'étranger.
// Un iPhone ne dit jamais au navigateur s'il est en Wi-Fi ou en données mobiles (pas d'API) : dans ce cas on le dit,
// et on demande à la personne de confirmer qu'elle est en Wi-Fi avant d'envoyer ou de chercher une mise à jour.

export type Reseau = 'hors-ligne' | 'wifi' | 'mobile' | 'inconnu';
export type ConnexionLike = { type?: string } | null | undefined;

export function etatReseau(enLigne: boolean, connexion: ConnexionLike): Reseau {
  if (!enLigne) return 'hors-ligne';
  const type = connexion?.type;
  if (type === 'wifi' || type === 'ethernet') return 'wifi';
  if (type === 'cellular') return 'mobile';
  return 'inconnu';
}

export const LIBELLE_RESEAU: Record<Reseau, string> = {
  'hors-ligne': 'Pas de connexion',
  wifi: 'Wi-Fi',
  mobile: 'Données mobiles',
  inconnu: 'Connexion en ligne (Wi-Fi ou données mobiles : ton téléphone ne le dit pas)',
};

export type Autorisation = { ok: boolean; raison: string; demanderConfirmation: boolean };

// Une action demandée par la personne (envoyer la boîte, chercher une mise à jour)
export function actionAutorisee(reseau: Reseau, wifiSeulement: boolean, confirmeWifi: boolean): Autorisation {
  if (reseau === 'hors-ligne') return { ok: false, raison: 'Pas de connexion pour le moment.', demanderConfirmation: false };
  if (!wifiSeulement || reseau === 'wifi') return { ok: true, raison: '', demanderConfirmation: false };
  if (reseau === 'mobile') return { ok: false, raison: 'Tu es en données mobiles : attends le Wi-Fi (ce soir, à l\'hôtel).', demanderConfirmation: false };
  return confirmeWifi
    ? { ok: true, raison: '', demanderConfirmation: false }
    : { ok: false, raison: 'Ton téléphone ne dit pas s\'il est en Wi-Fi : confirme que tu y es connecté.', demanderConfirmation: true };
}

// Ce que l'app fait sans qu'on le lui demande (chercher une nouvelle version, rafraîchir les taux) :
// seulement si le Wi-Fi est certain, ou si la restriction est levée.
export function automatiqueAutorise(reseau: Reseau, wifiSeulement: boolean): boolean {
  if (reseau === 'hors-ligne') return false;
  return !wifiSeulement || reseau === 'wifi';
}

// Ce qui ne pèse presque rien (le taux de change du jour : quelques Ko) peut se faire sans Wi-Fi : le coût en données,
// même à l'étranger, est négligeable, et sans cela un iPhone (qui ne dit jamais s'il est en Wi-Fi) n'aurait jamais de taux à jour.
export function legerAutorise(reseau: Reseau): boolean {
  return reseau !== 'hors-ligne';
}

const CLE_PREF = 'on-fait-quoi:wifi-seulement';

// La restriction est une préférence de ce téléphone (pas une donnée du voyage) : active par défaut
export function lireWifiSeulement(): boolean {
  try {
    return window.localStorage.getItem(CLE_PREF) !== '0';
  } catch {
    return true;
  }
}

export function ecrireWifiSeulement(valeur: boolean): void {
  try {
    window.localStorage.setItem(CLE_PREF, valeur ? '1' : '0');
  } catch {
    // sans importance : le choix n'est simplement pas retenu
  }
}

export function reseauActuel(): Reseau {
  const connexion = (navigator as Navigator & { connection?: ConnexionLike }).connection;
  return etatReseau(navigator.onLine, connexion);
}
