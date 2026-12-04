// Réseau. Par défaut l'app se connecte librement (forfait 5G illimité sur place) ; la personne peut choisir de la limiter au Wi-Fi.
// Quand cette limite est choisie : un iPhone ne dit jamais au navigateur s'il est en Wi-Fi ou en données mobiles (pas d'API),
// alors on le dit, et on demande de confirmer qu'on est en Wi-Fi avant d'envoyer ou de chercher une mise à jour.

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

// Ce que l'app fait sans qu'on le lui demande (chercher une nouvelle version) :
// partout où il y a du réseau tant que la restriction au Wi-Fi n'est pas choisie ; sinon seulement si le Wi-Fi est certain.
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

// La restriction au Wi-Fi est une préférence de ce téléphone (pas une donnée du voyage) : levée par défaut (5G illimitée),
// à cocher dans Plus › État de l'app si on veut économiser ses données.
export function lireWifiSeulement(): boolean {
  try {
    return window.localStorage.getItem(CLE_PREF) === '1';
  } catch {
    return false;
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
