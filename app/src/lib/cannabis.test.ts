// Tests des boutiques de cannabis (« sur demande ») et des salons de massage ajoutés le 06/12/2026.
// Les données sont celles de la vraie base publique ; les règles de filtre sont aussi vérifiées sur des lieux FICTIFS.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { donneesVides } from '../data/defauts.ts';
import type { Categorie, Donnees, Etape, Lieu } from '../data/types.ts';
import { CATEGORIES, LIBELLES_CATEGORIE } from '../data/types.ts';
import { SOURCE_CARTE_LICENCES, SOURCE_REGLES_CANNABIS, TEXTE_REGLE_CANNABIS, TEXTE_VERIFIER_LICENCE } from './cannabis.ts';
import { dureeEstimee } from './dureeEstimee.ts';
import { aCategorie, correspondAuxMots, demandeVide, estSurDemande, filtrerLieux, lieuxDeLaZone, ouvertA, validerFichierLieux } from './lieux.ts';
import { classerSuggestions, correspondAuType } from './suggestion.ts';

const DOSSIER = new URL('../data/lieux/', import.meta.url);
const base: Lieu[] = [];
for (const nom of readdirSync(DOSSIER).filter((n) => n.endsWith('.json'))) {
  const r = validerFichierLieux(JSON.parse(readFileSync(new URL(nom, DOSSIER), 'utf8')));
  assert.equal(r.ok, true, nom);
  if (r.ok) base.push(...r.lieux);
}
const cannabis = base.filter((l) => l.id.includes('-cannabis-'));
const lr = base.filter((l) => l.id.includes('-massage-lets-relax-'));

const lieuFictif = (id: string, categories: Categorie[]): Lieu => ({
  id, nom: `Lieu ${id}`, zone: 'Ville A', fuseau: 'Asia/Bangkok', quartier: '', adresse: '', gps: null, categories, etiquettes: [], incontournable: null, description: '', duree: null, prix: null,
  horaires: null, reservation: null, tenue: null, interieur: '', public: null, attention: [], acces: [], lienOfficiel: '', verifieLe: '2026-12-06', notes: '',
});

// ---------- La règle « sur demande » ----------

test('la catégorie « cannabis » existe, a un libellé qui dit « sur demande » et une durée habituelle courte', () => {
  assert.ok(CATEGORIES.includes('cannabis'));
  assert.match(LIBELLES_CATEGORIE.cannabis, /sur demande/);
  assert.equal(CATEGORIES[CATEGORIES.length - 1], 'cannabis', 'en dernier dans la liste des catégories');
  const duree = dureeEstimee({ ...lieuFictif('x', ['cannabis']) });
  assert.ok(duree && duree.maxMin <= 60);
});

test('une fiche « sur demande » ne se montre jamais d\'elle-même : ni liste vide, ni autres catégories, ni mots-clés', () => {
  const lieux = [lieuFictif('musee', ['culture']), lieuFictif('boutique', ['cannabis']), lieuFictif('mixte', ['culture', 'cannabis'])];
  assert.deepEqual(lieux.map(estSurDemande), [false, true, true]);
  const ids = (d: Partial<ReturnType<typeof demandeVide>>) => filtrerLieux(lieux, { ...demandeVide(), ...d }, [], []).map((p) => p.lieu.id);
  assert.deepEqual(ids({}), ['musee'], 'demande vide : pas de cannabis');
  assert.deepEqual(ids({ categories: ['culture'] }), ['musee'], 'une autre catégorie ne les fait pas apparaître, même sur une fiche mixte');
  assert.deepEqual(ids({ mots: 'lieu' }), ['musee'], 'les mots-clés seuls non plus');
  assert.deepEqual(ids({ categories: ['cannabis'] }).sort(), ['boutique', 'mixte'], 'seul le choix explicite de la catégorie les montre');
  assert.deepEqual(ids({ categories: ['culture', 'cannabis'] }).sort(), ['boutique', 'mixte', 'musee']);
});

test('« Proposer » et les idées du moment ne proposent jamais de cannabis, même avec une envie précise', () => {
  const etape: Etape = { id: 'e1', nom: 'Ville A', pays: 'Pays', devise: 'XXX', fuseau: 'Asia/Bangkok', debut: '2027-03-01', fin: '2027-03-05' };
  const d: Donnees = { ...donneesVides(), etapes: [etape] };
  const source = { lien: 'https://exemple.test', libelle: 'Source test', consulteLe: '2026-12-06', officielle: true };
  const jours = Object.fromEntries(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map((j) => [j, [{ ouvre: '00:00', ferme: '24:00' }]]));
  const ouvert = { nature: 'ouverture' as const, jours: jours as never, fermetures: [], derniereEntree: '', note: '', source };
  const lieux = [{ ...lieuFictif('musee', ['culture']), horaires: ouvert }, { ...lieuFictif('boutique', ['cannabis']), horaires: ouvert, etiquettes: ['plage', 'bar', 'spa'] }];
  for (const periode of ['matin', 'midi', 'apres-midi', 'soir'] as const) {
    for (const options of [{}, { types: ['plage'] }, { types: ['bar'] }, { types: ['detente'] }, { chill: true }]) {
      const r = classerSuggestions(d, lieux, '2027-03-02', periode, options).map((x) => x.lieu.id);
      assert.ok(!r.includes('boutique'), `${periode} ${JSON.stringify(options)} : jamais de cannabis`);
    }
  }
});

test('les textes de règle citent leurs sources : la page du SPF (mise à jour le 18/11/2026) et la carte des licences (23/04/2026)', () => {
  assert.match(SOURCE_REGLES_CANNABIS.lien, /^https:\/\/diplomatie\.belgium\.be\//);
  assert.match(SOURCE_REGLES_CANNABIS.libelle, /18\/11\/2026/);
  assert.match(SOURCE_CARTE_LICENCES.lien, /^https:\/\/thethaiger\.com\//);
  assert.match(SOURCE_CARTE_LICENCES.libelle, /23 avril 2026/);
  for (const mot of ['usage médical', 'ordonnance', '20 ans', 'licence', '25 000 bahts', '3 mois']) assert.ok(TEXTE_REGLE_CANNABIS.includes(mot), `règle : « ${mot} »`);
  assert.match(TEXTE_VERIFIER_LICENCE, /MC-GIS/);
});

// ---------- Les boutiques de cannabis de la base ----------

test('boutiques de cannabis : 25 à Bangkok, 10 à Krabi (Ao Nang et Krabi Town), 7 à Pattaya ; aucune à Dubaï ni à Abou Dabi (illégal)', () => {
  const par = (zone: string) => cannabis.filter((l) => l.zone === zone).length;
  assert.deepEqual([par('Bangkok'), par('Krabi'), par('Pattaya')], [25, 10, 7]);
  assert.equal(cannabis.length, 42);
  assert.ok(base.filter((l) => l.categories.includes('cannabis')).every((l) => /^(bkk|krb|pat)-cannabis-/.test(l.id)), 'aucune fiche de cannabis hors Thaïlande');
  assert.equal(base.filter((l) => /^(dxb|auh)-/.test(l.id) && (l.categories.includes('cannabis') || /cannabis|weed/i.test(l.nom))).length, 0);
  assert.equal(new Set(cannabis.map((l) => l.id)).size, cannabis.length);
});

test('chaque boutique : seulement « cannabis », la règle des 20 ans et de l\'ordonnance avec sa source officielle, l\'avis de vérifier la licence', () => {
  for (const l of cannabis) {
    assert.deepEqual(l.categories, ['cannabis'], `${l.nom} : une seule catégorie`);
    assert.ok(l.public, `${l.nom} : public`);
    assert.match(l.public.texte, /20 ans/);
    assert.match(l.public.texte, /ordonnance/);
    assert.equal(l.public.source.lien, SOURCE_REGLES_CANNABIS.lien);
    assert.equal(l.public.source.officielle, true, 'organisme officiel');
    assert.equal(l.public.source.consulteLe, '2026-12-06');
    assert.match(l.notes, /MC-GIS/, `${l.nom} : renvoi vers la carte des licences`);
    assert.match(l.notes, /ne prouve ni que la boutique existe encore, ni qu'elle a sa licence/);
    assert.equal(l.lienOfficiel, '', `${l.nom} : aucun site officiel lu`);
    assert.equal(l.prix, null, `${l.nom} : aucun prix de cannabis dans l'app`);
    assert.equal(l.verifieLe, '2026-12-06');
    assert.ok(l.adresse !== '' && l.quartier !== '', `${l.nom} : adresse et quartier`);
    assert.ok(!/(enfant|famille)/i.test(l.description), `${l.nom} : jamais présentée comme une sortie pour enfants`);
  }
});

test('les horaires des boutiques sont ceux d\'un guide (source secondaire, jamais « officiels »), avec le nom et la date du guide', () => {
  for (const l of cannabis.filter((x) => x.horaires)) {
    const h = l.horaires!;
    assert.equal(h.source.officielle, false, `${l.nom} : source secondaire`);
    assert.match(h.source.lien, /^https:\/\/thethaiger\.com\/guides\/cannabis\//);
    assert.match(h.note, /ont pu|peuvent avoir changé/);
    assert.equal(Object.keys(h.jours).length, 7, `${l.nom} : sept jours renseignés`);
  }
  // Pattaya : le guide date de 2023, ce que la fiche dit
  for (const l of cannabis.filter((x) => x.id.startsWith('pat-'))) assert.match(l.notes, /15 février 2023/, `${l.nom} : date du guide`);
  for (const l of cannabis.filter((x) => x.id.startsWith('krb-'))) assert.match(l.notes, /22 mai 2025/);
  // une fiche sans horaires structurés les garde en toutes lettres (Bongsai : deux adresses, deux horaires)
  const bongsai = base.find((l) => l.id === 'pat-cannabis-bongsai-express')!;
  assert.equal(bongsai.horaires, null);
  assert.match(bongsai.notes, /fermé le vendredi/);
});

test('horaires lus dans les guides : Weed 4 Less 8h–1h, Four Twenty Thonglor jusqu\'à 2h, Lady Weed Shop le mardi jusqu\'à 0h30, HollyWeed fermé le mardi', () => {
  const get = (id: string) => base.find((l) => l.id === id)!;
  const w4l = get('bkk-cannabis-weed-4-less');
  assert.equal(ouvertA(w4l, '2026-12-08', '23:30').etat, 'oui');
  assert.equal(ouvertA(w4l, '2026-12-08', '03:00').etat, 'non');
  const lady = get('krb-cannabis-lady-weed-shop');
  assert.deepEqual(lady.horaires!.jours.mardi, [{ ouvre: '09:00', ferme: '00:30' }]);
  assert.deepEqual(lady.horaires!.jours.jeudi, [{ ouvre: '08:30', ferme: '24:00' }]);
  const holly = get('bkk-cannabis-hollyweed-on-nut');
  assert.equal(holly.horaires!.jours.mardi, 'ferme');
  assert.deepEqual(get('bkk-cannabis-thai-cannabis-club-khaosan').horaires!.jours.lundi, [{ ouvre: '00:00', ferme: '24:00' }]);
  assert.deepEqual(get('bkk-cannabis-stoned-and-co-thonglor').horaires!.jours.vendredi, [{ ouvre: '10:00', ferme: '03:00' }]);
});

test('positions : lues sur le lien de carte du guide, dans la bonne ville ; trois boutiques sans lien de carte restent sans position', () => {
  const zones: Record<string, [number, number, number, number]> = { Bangkok: [13.6, 13.9, 100.4, 100.7], Krabi: [7.9, 8.2, 98.7, 99.0], Pattaya: [12.7, 13.1, 100.8, 101.0] };
  for (const l of cannabis) {
    if (l.gps === null) continue;
    const [a, b, c, d] = zones[l.zone]!;
    assert.ok(l.gps.lat >= a && l.gps.lat <= b && l.gps.lng >= c && l.gps.lng <= d, `${l.nom} : position dans ${l.zone}`);
    assert.equal(l.gps.source.officielle, false);
    assert.match(l.gps.source.lien, /^https:\/\/www\.google\.com\/maps\/place\//);
    assert.ok(!/[?&](utm_|g_ep|entry|skid|coh)/.test(l.gps.source.lien), 'aucun paramètre de suivi dans le lien');
  }
  assert.deepEqual(cannabis.filter((l) => l.gps === null).map((l) => l.id).sort(), ['bkk-cannabis-cannabis-x-sukhumvit-33', 'bkk-cannabis-weeden-khaosan', 'pat-cannabis-ganjahub']);
});

test('les boutiques de cannabis ne contiennent aucune donnée personnelle ni numéro de téléphone', () => {
  const json = cannabis.map((l) => [l.nom, l.adresse, l.description, l.notes, l.quartier, l.etiquettes.join(' ')].join(' ')).join('\n'); // (les liens de carte contiennent « @ » et des coordonnées)
  assert.ok(!/\+66|\b0[689]\d[ -]?\d{3}[ -]?\d{4}\b|@/.test(json), 'ni téléphone, ni courriel');
});

test('la zone d\'une étape ramène ses boutiques, mais la liste d\'une étape ne les montre pas sans demande', () => {
  assert.equal(lieuxDeLaZone(base, 'Krabi').filter((l) => l.categories.includes('cannabis')).length, 10);
  const r = filtrerLieux(base, { ...demandeVide(), zone: 'Krabi' }, [], []);
  assert.ok(r.length > 0 && r.every((p) => !estSurDemande(p.lieu)));
  const sur = filtrerLieux(base, { ...demandeVide(), zone: 'Krabi', categories: ['cannabis'] }, [], []);
  assert.equal(sur.length, 10);
  assert.ok(sur.every((p) => aCategorie(p.lieu, 'cannabis') && p.lieu.zone === 'Krabi'));
  const khaosan = filtrerLieux(base, { ...demandeVide(), zone: 'Bangkok', categories: ['cannabis'], mots: 'khaosan' }, [], []);
  assert.ok(khaosan.length >= 4 && khaosan.every((p) => correspondAuxMots(p.lieu, 'khaosan')));
});

// ---------- Les salons de massage ----------

test('massages : 17 salons Let\'s Relax (9 à Bangkok, 6 à Pattaya, 2 à Ao Nang) lus sur leurs pages officielles, plus Wat Pho', () => {
  const par = (z: string) => lr.filter((l) => l.zone === z).length;
  assert.deepEqual([par('Bangkok'), par('Pattaya'), par('Krabi')], [9, 6, 2]);
  const wat = base.find((l) => l.id === 'bkk-wat-pho-massage')!;
  assert.equal(wat.prix?.source.officielle, true);
  assert.deepEqual([wat.prix?.min, wat.prix?.max, wat.prix?.devise], [340, 1360, 'THB']);
  assert.deepEqual(wat.horaires?.jours.lundi, [{ ouvre: '08:00', ferme: '19:30' }]);
  assert.match(wat.horaires!.source.lien, /^https:\/\/watpho\.com\//);
  assert.match(wat.notes, /position GPS : celle du temple/i);
});

test('chaque salon Let\'s Relax : page officielle du salon, adresse, tarifs 350 à 5 100 THB, ouvert de 10 h à 23 h ou minuit, jamais fermé un jour de la semaine', () => {
  for (const l of lr) {
    assert.deepEqual(l.categories, ['bien-etre']);
    assert.ok(l.etiquettes.includes('massage thaï') && l.etiquettes.includes('spa'));
    assert.match(l.lienOfficiel, /^https:\/\/letsrelaxspa\.com\/branches\//);
    assert.equal(l.prix?.source.officielle, true);
    assert.deepEqual([l.prix?.min, l.prix?.max, l.prix?.devise], [350, 5100, 'THB']);
    assert.equal(l.horaires?.source.officielle, true);
    for (const j of ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'] as const) {
      const p = l.horaires!.jours[j];
      assert.ok(Array.isArray(p) && p[0]!.ouvre === '10:00' && ['23:00', '24:00'].includes(p[0]!.ferme), `${l.nom} ${j}`);
    }
    assert.ok(l.adresse !== '' && l.gps !== null, `${l.nom} : adresse et position`);
    assert.match(l.notes, /\+66/, 'téléphone du salon (page officielle)');
    assert.ok(correspondAuType(l, 'detente'), `${l.nom} : proposé pour une envie de détente`);
    assert.equal(ouvertA(l, '2026-12-08', '15:00').etat, 'oui');
    assert.equal(ouvertA(l, '2026-12-08', '08:00').etat, 'non');
  }
  // aucune fiche de massage n'est une fiche « sur demande » : elles se montrent comme le reste de la catégorie Bien-être
  const bienEtre = filtrerLieux(base, { ...demandeVide(), zone: 'Krabi', categories: ['bien-etre'] }, [], []).map((p) => p.lieu.id);
  assert.ok(bienEtre.includes('krb-massage-lets-relax-centara-ao-nang') && bienEtre.includes('krb-massage-lets-relax-centara-anda-dhevi'));
});

test('« massage » et « spa » trouvent les salons par mots-clés', () => {
  const r = filtrerLieux(base, { ...demandeVide(), zone: 'Pattaya', mots: 'massage' }, [], []).map((p) => p.lieu.id);
  assert.ok(r.length >= 6 && lr.filter((l) => l.zone === 'Pattaya').every((l) => r.includes(l.id)));
});
