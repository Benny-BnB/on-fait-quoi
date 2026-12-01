// Lever et coucher du soleil, calculés d'après la date et la position (algorithme astronomique standard, précis à quelques
// minutes près). Sans Internet. C'est un calcul, pas une donnée lue : on l'affiche « à quelques minutes près ».

const RAD = Math.PI / 180;

export type SoleilJour = { leverMs: number; coucherMs: number };

export function leverCoucherSoleil(jour: string, lat: number, lng: number): SoleilJour | null {
  const [a, m, j] = jour.split('-').map(Number);
  if (!a || !m || !j) return null;
  const jd = Date.UTC(a, m - 1, j, 12) / 86400000 + 2440587.5; // jour julien à midi UTC
  const n = Math.ceil(jd - 2451545.0 + 0.0008);
  const jEtoile = n - lng / 360;
  const M = (357.5291 + 0.98560028 * jEtoile) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const lambda = (M + C + 180 + 102.9372) % 360;
  const transit = 2451545.0 + jEtoile + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDecl = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
  const cosDecl = Math.cos(Math.asin(sinDecl));
  const cosH = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDecl) / (Math.cos(lat * RAD) * cosDecl);
  if (cosH < -1 || cosH > 1) return null; // soleil de minuit ou nuit polaire
  const H = Math.acos(cosH) / RAD;
  const enMs = (jj: number): number => (jj - 2440587.5) * 86400000;
  return { leverMs: enMs(transit - H / 360), coucherMs: enMs(transit + H / 360) };
}
