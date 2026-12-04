import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Proposition } from './lieux.ts';
import {
  abritesDAbord,
  extremesMaree,
  heureCourante,
  heureDeLaVille,
  heurePluvieuse,
  libelleHeure,
  lireCache,
  lireDecalage,
  lireHeures,
  lireMarees,
  lireMeteo,
  lireReponseMeteo,
  meteoDuJour,
  niveauUV,
  phrasePluieProche,
  pluieAnnoncee,
  pointMeteoDeLEtape,
  prochainePluie,
  reperesDuJour,
  resumeMeteo,
  tempsDuCode,
  urlMarees,
  urlMeteo,
  uvMaxDuJour,
} from './meteo.ts';
import type { HeureMeteo } from './meteo.ts';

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

// --- Météo heure par heure, UV, pluie proche, marées (données de test neutres) ---

const heureTest = (heure: string, o: Partial<HeureMeteo> = {}): HeureMeteo => ({ heure, code: 1, temp: 30, ressenti: 35, pluiePct: 0, pluieMm: 0, uv: 0, vent: 8, ...o });

test('l\'adresse de la prévision demande aussi les 48 prochaines heures, sans rien de personnel', () => {
  const u = urlMeteo({ lat: 13.75, lng: 100.5 });
  assert.ok(u.includes('hourly=') && u.includes('apparent_temperature') && u.includes('uv_index') && u.includes('forecast_hours=48'));
  assert.ok(!/nom|prenom|date/i.test(u.replace('apparent', '')), 'aucune donnée du voyage dans l\'adresse');
  const m = urlMarees({ lat: 8, lng: 98.8 });
  assert.ok(m.startsWith('https://marine-api.open-meteo.com/v1/marine?') && m.includes('sea_level_height_msl'));
});

test('les heures de la réponse se lisent, une heure incomplète est écartée, le décalage horaire aussi', () => {
  const brut = {
    utc_offset_seconds: 25200,
    daily: reponse.daily,
    hourly: {
      time: ['2030-01-10T14:00', '2030-01-10T15:00', 'pas une heure', '2030-01-10T16:00'],
      weather_code: [1, 80, 1, null],
      temperature_2m: [31, 28.5, 30, 30],
      apparent_temperature: [37, 33, 30, 30],
      precipitation_probability: [10, 90, 0, 0],
      precipitation: [0, 2.4, 0, 0],
      uv_index: [8.4, 3, 0, 0],
      wind_speed_10m: [9, 25, 0, 0],
    },
  };
  const h = lireHeures(brut);
  assert.equal(h.length, 2);
  assert.deepEqual(h[1], { heure: '2030-01-10T15:00', code: 80, temp: 28.5, ressenti: 33, pluiePct: 90, pluieMm: 2.4, uv: 3, vent: 25 });
  assert.equal(lireDecalage(brut), 25200);
  assert.equal(lireDecalage({ utc_offset_seconds: 999999 }), null);
  assert.equal(lireDecalage({}), null);
  assert.deepEqual(lireHeures({}), []);
  const tout = lireReponseMeteo(brut);
  assert.equal(tout?.jours.length, 2);
  assert.equal(tout?.heures.length, 2);
  assert.equal(tout?.decalageS, 25200);
  assert.equal(lireReponseMeteo({ hourly: brut.hourly }), null, 'sans les jours, pas de météo');
});

test('l\'heure de la ville se déduit de l\'horloge et du décalage donné par la source', () => {
  const maintenant = Date.UTC(2030, 0, 10, 8, 42);
  assert.equal(heureDeLaVille(maintenant, 7 * 3600), '2030-01-10T15:42');
  assert.equal(heureDeLaVille(maintenant, 4 * 3600), '2030-01-10T12:42');
  assert.equal(heureDeLaVille(Date.UTC(2030, 0, 10, 22, 0), 7 * 3600), '2030-01-11T05:00');
  assert.equal(libelleHeure('2030-01-10T09:00'), '9 h');
});

test('une heure est pluvieuse avec de l\'eau mesurable, jamais sur une simple probabilité sans eau', () => {
  assert.equal(heurePluvieuse(heureTest('2030-01-10T15:00', { pluieMm: 0.6 })), true);
  assert.equal(heurePluvieuse(heureTest('2030-01-10T15:00', { pluiePct: 95, pluieMm: 0 })), false);
  assert.equal(heurePluvieuse(heureTest('2030-01-10T15:00', { pluiePct: 80, pluieMm: 0.2 })), true);
  assert.equal(heurePluvieuse(heureTest('2030-01-10T15:00', { pluiePct: 30, pluieMm: 0.2 })), false);
  assert.equal(heurePluvieuse(heureTest('2030-01-10T15:00', { code: 95, pluieMm: 0.3 })), true);
});

test('la pluie proche : la prochaine heure de pluie dans les 6 prochaines heures, ou rien', () => {
  const heures = ['12', '13', '14', '15', '16', '17', '18', '19', '20'].map((hh) => heureTest(`2030-01-10T${hh}:00`, hh === '15' || hh === '16' ? { pluieMm: 1.2, code: 80 } : hh === '20' ? { pluieMm: 3, code: 80 } : {}));
  const p = prochainePluie(heures, '2030-01-10T13:20');
  assert.equal(p?.dansH, 2);
  assert.equal(p?.enCours, false);
  assert.equal(p?.heure, '2030-01-10T15:00');
  assert.equal(phrasePluieProche(p!), 'Pluie annoncée vers 15 h (dans 2 h)');
  // une fois la pluie passée : rien tant que la suivante est hors des 6 heures ; sinon elle est annoncée
  assert.equal(prochainePluie(heures.slice(0, 8), '2030-01-10T17:10'), null);
  assert.equal(prochainePluie(heures, '2030-01-10T17:10')?.dansH, 3);
  assert.equal(prochainePluie(heures, '2030-01-10T13:20', 1), null, 'horizon d\'une heure : la pluie de 15 h est trop loin');
  // pluie à l'heure courante
  const en = prochainePluie(heures, '2030-01-10T15:30');
  assert.equal(en?.enCours, true);
  assert.equal(phrasePluieProche(en!), 'Pluie prévue en ce moment');
  assert.equal(prochainePluie([], '2030-01-10T13:20'), null);
  assert.equal(heureCourante(heures, '2030-01-10T13:20')?.heure, '2030-01-10T13:00');
  assert.equal(heureCourante(heures, '2030-01-11T13:20'), null);
  const orage = prochainePluie([heureTest('2030-01-10T14:00', { code: 95, pluieMm: 4 })], '2030-01-10T13:00');
  assert.equal(phrasePluieProche(orage!), 'Orage annoncé vers 14 h (dans 1 h)');
});

test('les repères du jour sont 8 h, 11 h, 14 h, 17 h et 20 h, seulement quand la prévision les connaît', () => {
  const heures = Array.from({ length: 30 }, (_, i) => {
    const t = new Date(Date.UTC(2030, 0, 10, 6 + i)).toISOString().slice(0, 13) + ':00';
    return heureTest(t);
  });
  assert.deepEqual(reperesDuJour(heures, '2030-01-10').map((h) => libelleHeure(h.heure)), ['8 h', '11 h', '14 h', '17 h', '20 h']);
  assert.deepEqual(reperesDuJour(heures, '2030-01-11').map((h) => libelleHeure(h.heure)), ['8 h', '11 h']);
  assert.deepEqual(reperesDuJour(heures, '2031-01-01'), []);
});

test('l\'indice UV suit l\'échelle de l\'OMS et le maximum du jour est le plus fort de la journée', () => {
  assert.equal(niveauUV(1.9).niveau, 'faible');
  assert.equal(niveauUV(3).niveau, 'modéré');
  assert.equal(niveauUV(6.4).niveau, 'élevé');
  assert.equal(niveauUV(8).niveau, 'très élevé');
  assert.equal(niveauUV(11).niveau, 'extrême');
  const heures = [heureTest('2030-01-10T10:00', { uv: 5 }), heureTest('2030-01-10T12:00', { uv: 9.1 }), heureTest('2030-01-11T12:00', { uv: 10 })];
  assert.equal(uvMaxDuJour(heures, '2030-01-10'), 9.1);
  assert.equal(uvMaxDuJour(heures, '2030-01-12'), null);
});

test('les marées : on trouve les pleines et basses mers de la journée dans la courbe horaire', () => {
  // une marée simulée : période d'environ 12 h, amplitude 1,5 m
  const points = Array.from({ length: 72 }, (_, i) => {
    const t = new Date(Date.UTC(2030, 0, 10, i)).toISOString().slice(0, 13) + ':00';
    return { heure: t, niveau: Math.round(Math.cos(((i - 3) / 12.4) * 2 * Math.PI) * 150) / 100 };
  });
  const ex = extremesMaree(points, '2030-01-10');
  assert.ok(ex.length >= 3 && ex.length <= 5, 'environ 4 extrêmes par jour');
  assert.equal(ex[0]?.genre, 'haute', 'la première est la pleine mer à 3 h');
  assert.equal(ex[0]?.heure, '2030-01-10T03:00');
  for (let i = 1; i < ex.length; i++) assert.notEqual(ex[i]!.genre, ex[i - 1]!.genre, 'haute et basse alternent');
  assert.deepEqual(extremesMaree(points, '2031-01-01'), []);
  assert.equal(lireMarees({ hourly: { time: ['2030-01-10T00:00', 'x', '2030-01-10T02:00'], sea_level_height_msl: [0.1, 0.2, null] } }).length, 1);
  assert.deepEqual(lireMarees({}), []);
});

test('le cache garde les heures, le décalage et les marées, et ignore ce qui est abîmé', () => {
  const j = lireMeteo(reponse) ?? [];
  const heures = [heureTest('2030-01-10T14:00', { pluieMm: 1 }), heureTest('2030-01-10T15:00')];
  const marees = [{ heure: '2030-01-10T14:00', niveau: 1.2 }];
  const cache = lireCache(JSON.stringify({ bangkok: { chargeLe: 5, jours: j, heures, decalageS: 25200, marees } }));
  assert.deepEqual(cache.bangkok?.heures, heures);
  assert.equal(cache.bangkok?.decalageS, 25200);
  assert.deepEqual(cache.bangkok?.marees, marees);
  // un ancien cache (sans heures) se relit toujours
  const ancien = lireCache(JSON.stringify({ bangkok: { chargeLe: 5, jours: j } }));
  assert.equal(ancien.bangkok?.heures, undefined);
  assert.equal(ancien.bangkok?.jours.length, 2);
  // des heures abîmées sont écartées sans abîmer le reste
  const abime = lireCache(JSON.stringify({ bangkok: { chargeLe: 5, jours: j, heures: [{ heure: 'x' }, 4, null], marees: 'oups' } }));
  assert.equal(abime.bangkok?.heures, undefined);
  assert.equal(abime.bangkok?.marees, undefined);
  assert.equal(abime.bangkok?.jours.length, 2);
});
