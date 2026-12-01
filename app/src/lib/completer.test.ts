import assert from 'node:assert/strict';
import { test } from 'node:test';
import { donneesVides } from '../data/defauts.ts';
import type { Donnees, Etape, Logement, Vol } from '../data/types.ts';
import { elementsACompleter } from './completer.ts';

const etape: Etape = { id: 'e1', nom: 'Ville A', pays: '', devise: 'THB', fuseau: 'Asia/Bangkok', debut: '2026-12-16', fin: '2026-12-20' };
const logement = (extra: Partial<Logement> = {}): Logement => ({
  id: 'l1', etapeId: 'e1', nom: 'Chez moi', statut: 'confirme', lien: '', adresse: '1 rue test', gps: null,
  arrivee: { date: '2026-12-16', heure: '15:00' }, depart: { date: '2026-12-20', heure: '11:00' }, reference: '', notes: '', ...extra,
});
const base = (): Donnees => ({ ...donneesVides(), etapes: [etape], logements: [logement()] });
const cles = (x: Donnees) => elementsACompleter(x).map((e) => e.cle);

test('rien à compléter quand les logements et les vols sont en place', () => {
  assert.deepEqual(elementsACompleter(base()), []);
});

test('l\'app ne réclame ni adresse, ni heure de check-in, ni profil, ni budget, ni taux, ni durée de trajet', () => {
  const d: Donnees = {
    ...base(),
    logements: [logement({ adresse: '', arrivee: { date: '2026-12-16', heure: '' }, depart: { date: '2026-12-20', heure: '' } })],
    personnes: [{ id: 'p1', prenom: 'Alba', notes: '', ageAns: null, tranche: '', alimentation: '', regimes: [], mobilite: [], confort: [], presence: [] }],
    trajets: [{ id: 't1', de: 'A', a: 'B', mode: '', date: '2026-12-17', heure: '', fuseau: 'Asia/Bangkok', dureeMin: null, dureeEstimee: false, prixMin: null, prixMax: null, devise: '', source: '', consulteLe: '', volId: '', lienVol: 'vers', logementId: '', notes: '' }],
  };
  assert.deepEqual(cles(d), []);
});

test('logement à trouver, ou à vérifier ; nuits sans logement', () => {
  const d = base();
  assert.deepEqual(cles({ ...d, logements: [logement({ statut: 'a-trouver', adresse: '' })] }), ['log-trouver:l1']);
  assert.ok(cles({ ...d, logements: [logement({ statut: 'a-verifier' })] }).includes('log-verifier:l1'));
  const trou = elementsACompleter({ ...d, logements: [logement({ depart: { date: '2026-12-18', heure: '11:00' } })] });
  assert.equal(trou.length, 1);
  assert.match(trou[0]!.message, /2 nuits sans logement \(du 18\/12\/2026 au 20\/12\/2026\)/);
  assert.equal(trou[0]!.genre, 'etape');
});

test('un vol à vérifier est signalé', () => {
  const vol = {
    id: 'v1', compagnie: '', numero: 'XX1', reference: '',
    depart: { code: 'AAA', ville: '', date: '2026-12-16', heure: '10:00', fuseau: 'Asia/Bangkok', terminal: '' },
    arrivee: { code: 'BBB', ville: '', date: '2026-12-16', heure: '12:00', fuseau: 'Asia/Bangkok', terminal: '' },
    portee: 'interieur', passagers: '', pourMoi: true, statut: 'a-verifier', notes: '',
  } as Vol;
  assert.deepEqual(cles({ ...base(), vols: [vol] }), ['vol:v1']);
});
