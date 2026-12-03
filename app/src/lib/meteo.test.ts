import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Proposition } from './lieux.ts';
import { abritesDAbord, lireCache, lireMeteo, meteoDuJour, pluieAnnoncee, pointMeteoDeLEtape, resumeMeteo, tempsDuCode, urlMeteo } from './meteo.ts';

const reponse = {
  daily: {
    time: ['2030-01-10', '2030-01-11', '2030-01-12'],
    weather_code: [0, 81, 3],
    temperature_2m_max: [31.4, 29.6, 30],
    temperature_2m_min: [24, 23.2, null],
    precipitation_probability_max: [5, 80, 20],
  },
};

test('une réponse complète donne un jour par date, un jour incomplet est écarté', () => {
  const j = lireMeteo(reponse);
  assert.equal(j?.length, 2);
  assert.deepEqual(j?.[0], { jour: '2030-01-10', code: 0, tMax: 31.4, tMin: 24, pluiePct: 5 });
});

test('une réponse inattendue ne donne rien', () => {
  assert.equal(lireMeteo(null), null);
  assert.equal(lireMeteo({}), null);
  assert.equal(lireMeteo({ daily: { time: 'x' } }), null);
  assert.equal(lireMeteo({ daily: { time: ['2030-01-10'], weather_code: [], temperature_2m_max: [], temperature_2m_min: [] } }), null);
});

test('la pluie est annoncée pour des averses, un orage ou au moins 60 % de risque', () => {
  const j = lireMeteo(reponse) ?? [];
  assert.equal(pluieAnnoncee(j[0]!), false);
  assert.equal(pluieAnnoncee(j[1]!), true);
  assert.equal(pluieAnnoncee({ jour: '2030-01-10', code: 3, tMax: 30, tMin: 24, pluiePct: 60 }), true);
  assert.equal(pluieAnnoncee({ jour: '2030-01-10', code: 3, tMax: 30, tMin: 24, pluiePct: null }), false);
  assert.equal(tempsDuCode(96).temps, 'orage');
});

test('les villes connues sont reconnues par le nom de l\'étape, les autres n\'ont pas de météo', () => {
  assert.equal(pointMeteoDeLEtape('Bangkok (centre)')?.cle, 'bangkok');
  assert.equal(pointMeteoDeLEtape('Plage de Railay')?.cle, 'railay');
  assert.equal(pointMeteoDeLEtape('Ao Nang')?.cle, 'krabi');
  assert.equal(pointMeteoDeLEtape('Dubaï')?.cle, 'dubai');
  assert.equal(pointMeteoDeLEtape('Abu Dhabi')?.cle, 'abou-dabi');
  assert.equal(pointMeteoDeLEtape('Ailleurs'), null);
});

test('l\'adresse de la prévision ne contient que des coordonnées et des champs de météo', () => {
  const u = urlMeteo({ lat: 13.75, lng: 100.5 });
  assert.ok(u.startsWith('https://api.open-meteo.com/v1/forecast?'));
  assert.ok(u.includes('latitude=13.75') && u.includes('longitude=100.5') && u.includes('forecast_days=16'));
});

test('le cache se relit, et un contenu abîmé donne un cache vide', () => {
  const j = lireMeteo(reponse) ?? [];
  const cache = lireCache(JSON.stringify({ bangkok: { chargeLe: 5, jours: j } }));
  assert.equal(meteoDuJour(cache, 'Bangkok', '2030-01-11')?.code, 81);
  assert.equal(meteoDuJour(cache, 'Bangkok', '2030-02-01'), null);
  assert.equal(meteoDuJour(cache, 'Pattaya', '2030-01-11'), null);
  assert.deepEqual(lireCache('pas du json'), {});
  assert.deepEqual(lireCache(JSON.stringify({ bangkok: { chargeLe: 'x', jours: [] } })), {});
});

test('le résumé donne le temps, les températures et le risque de pluie', () => {
  assert.equal(resumeMeteo({ jour: '2030-01-11', code: 81, tMax: 29.6, tMin: 23.2, pluiePct: 80 }), 'Averses · 23° à 30° · risque de pluie 80 %');
});

test('quand il pleut, les lieux à l\'abri passent d\'abord sans en masquer aucun', () => {
  const p = (id: string, interieur: '' | 'interieur' | 'exterieur' | 'mixte') => ({ lieu: { id, interieur } }) as unknown as Proposition;
  const ordre = abritesDAbord([p('plage', 'exterieur'), p('inconnu', ''), p('musee', 'interieur'), p('marche', 'mixte'), p('musee2', 'interieur')]).map((x) => x.lieu.id);
  assert.deepEqual(ordre, ['musee', 'musee2', 'marche', 'inconnu', 'plage']);
});
