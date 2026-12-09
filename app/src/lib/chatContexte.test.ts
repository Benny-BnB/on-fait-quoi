// Tests du contexte donné à Claude : ce qu'il reçoit du voyage, et surtout ce qu'il ne reçoit PAS. Données FICTIVES.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { donneesVides } from '../data/defauts.ts';
import type { Donnees, Etape, Logement, Vol } from '../data/types.ts';
import { contexteMinimal, contexteVoyage } from './chatContexte.ts';
import { instantLocal } from './temps.ts';

const bangkok: Etape = { id: 'e1', nom: 'Bangkok', pays: 'Thaïlande', devise: 'THB', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-05' };
const phuket: Etape = { id: 'e2', nom: 'Krabi', pays: 'Thaïlande', devise: 'THB', fuseau: 'Asia/Bangkok', debut: '2027-03-05', fin: '2027-03-09' };

const vol: Vol = {
  id: 'v1',
  compagnie: 'Compagnie Test',
  numero: 'CT 123',
  reference: 'ZXCV12',
  depart: { code: 'BRU', ville: 'Bruxelles', date: '2027-02-28', heure: '21:30', fuseau: 'Europe/Brussels', terminal: '' },
  arrivee: { code: 'BKK', ville: 'Bangkok', date: '2027-03-01', heure: '15:10', fuseau: 'Asia/Bangkok', terminal: '' },
  portee: 'international',
  passagers: 'Prénom Nom Secret',
  pourMoi: true,
  statut: 'confirme',
  notes: 'note privée du vol',
};

const logement: Logement = {
  id: 'l1',
  etapeId: 'e1',
  nom: 'Hôtel du Test',
  statut: 'confirme',
  lien: 'https://reservation.exemple/secret-lien',
  adresse: '12 rue Privée, Bangkok',
  telephone: '+66 12 345 678',
  gps: { lat: 13.75, lng: 100.5 },
  arrivee: { date: '2027-03-01', heure: '16:00' },
  depart: { date: '2027-03-05', heure: '' },
  reference: 'RESA-9876',
  notes: 'code de la porte 4321',
};

const voyage = (): Donnees => ({ ...donneesVides(), etapes: [bangkok, phuket], vols: [vol], logements: [logement] });
const maintenant = instantLocal('2027-03-02', '10:30', 'Asia/Bangkok');

test('le contexte donne la date, l\'heure locale, l\'étape du moment, les étapes, les vols et les logements', () => {
  const t = contexteVoyage(voyage(), [], '2027-03-02', maintenant, 'Europe/Brussels');
  assert.match(t, /Date et heure : mar\. 02\/03\/2027, 10:30 \(heure de Asia\/Bangkok\)/);
  assert.match(t, /Étape du moment : Bangkok \(Thaïlande\), du 01\/03\/2027 au 05\/03\/2027\. Devise : THB\./);
  assert.match(t, /- Krabi \(Thaïlande\) : du 05\/03\/2027 au 09\/03\/2027/);
  assert.match(t, /Compagnie Test CT 123 : BRU 28\/02\/2027 21:30 → BKK 01\/03\/2027 15:10/);
  assert.match(t, /Hôtel du Test \(Bangkok\) : du 01\/03\/2027 au 05\/03\/2027/);
  assert.match(t, /Programme des prochains jours/);
});

test('le contexte ne contient ni référence, ni téléphone, ni adresse, ni lien, ni note, ni nom de passager', () => {
  const t = contexteVoyage(voyage(), [], '2027-03-02', maintenant, 'Europe/Brussels');
  for (const secret of ['ZXCV12', 'RESA-9876', '+66', '12 rue Privée', 'secret-lien', 'code de la porte', 'note privée', 'Prénom Nom Secret', '13.75', '100.5']) {
    assert.ok(!t.includes(secret), `« ${secret} » ne doit pas partir chez Anthropic`);
  }
});

test('un vol annulé n\'est pas communiqué', () => {
  const d = voyage();
  d.vols = [{ ...vol, statut: 'annule' }];
  assert.doesNotMatch(contexteVoyage(d, [], '2027-03-02', maintenant, 'Europe/Brussels'), /CT 123/);
});

test('hors du voyage ou sans rien de saisi : le contexte reste valable et honnête', () => {
  const vide = contexteVoyage(donneesVides(), [], '2027-03-02', maintenant, 'Europe/Brussels');
  assert.match(vide, /aucune étape prévue aujourd'hui/);
  assert.match(vide, /heure de Europe\/Brussels/);
  const apres = contexteVoyage(voyage(), [], '2027-06-01', maintenant, 'Europe/Brussels');
  assert.match(apres, /aucune étape prévue aujourd'hui/);
});

test('le contexte reste borné même avec énormément de données', () => {
  const d = voyage();
  d.logements = Array.from({ length: 200 }, (_, i) => ({ ...logement, id: `l${i}`, nom: `Logement ${i} ${'x'.repeat(200)}` }));
  assert.ok(contexteVoyage(d, [], '2027-03-02', maintenant, 'Europe/Brussels').length <= 7010);
});

test('le contexte minimal : seulement la date et l\'heure du téléphone', () => {
  const t = contexteMinimal('2027-03-02', maintenant, 'Europe/Brussels');
  assert.match(t, /mar\. 02\/03\/2027/);
  assert.match(t, /n'est pas communiqué/);
  assert.doesNotMatch(t, /Bangkok|Thaïlande/);
});
