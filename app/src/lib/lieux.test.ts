import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { donneesVides } from '../data/defauts.ts';
import type { Donnees, Logement, Lieu, SuiviLieu, Trajet, Vol } from '../data/types.ts';
import { validerImport } from '../data/validation.ts';
import {
  aCategorie,
  alertesLieux,
  estSurDemande,
  creneauDepuisLieu,
  fenetresVols,
  pointDeDepart,
  zonesProposees,
  correspondAuxMots,
  demandeVide,
  distanceKm,
  faitsAVerifier,
  filtrerLieux,
  formatDistance,
  fraicheurLieu,
  fusionnerLieux,
  jourSemaineDe,
  lieuxDeLaZone,
  mettreAJourSuivi,
  normaliserTexte,
  ouvertA,
  ouvertLe,
  validerFichierLieux,
} from './lieux.ts';
import { instantLocal } from './temps.ts';
import { classerSuggestions, correspondAuType, TYPES_ENVIE } from './suggestion.ts';

const DOSSIER = new URL('../data/lieux/', import.meta.url);

function lireBase(): Lieu[] {
  const lieux: Lieu[] = [];
  for (const nom of readdirSync(DOSSIER).filter((n) => n.endsWith('.json'))) {
    const brut: unknown = JSON.parse(readFileSync(new URL(nom, DOSSIER), 'utf8'));
    const r = validerFichierLieux(brut);
    assert.equal(r.ok, true, `${nom} : ${r.ok ? '' : r.erreurs.join(' / ')}`);
    if (r.ok) lieux.push(...r.lieux);
  }
  return lieux;
}

const base = lireBase();
const lieu = (id: string): Lieu => {
  const l = base.find((x) => x.id === id);
  assert.ok(l, `lieu ${id} introuvable dans la base`);
  return l;
};

// ---------- La base publique elle-même ----------

test('la base publique est valide, sans doublon, et contient les lieux de Bangkok attendus', () => {
  const ids = base.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ['bkk-grand-palace', 'bkk-wat-pho', 'bkk-wat-arun', 'bkk-supanniga-tha-tien', 'bkk-view-arun', 'bkk-yaowarat', 'bkk-khaosan', 'bkk-sky-bar-lebua', 'bkk-octave', 'bkk-vertigo-moon-bar']) {
    assert.ok(ids.includes(id), `${id} manque`);
  }
});

test('chaque fait de la base a un lien https, une date de consultation et un statut officiel/secondaire', () => {
  for (const l of base) {
    const sources = [l.gps?.source, l.incontournable?.source, l.duree?.source, l.prix?.source, l.horaires?.source, l.reservation?.source, l.tenue?.source, l.public?.source];
    for (const s of sources) {
      if (!s) continue;
      assert.match(s.lien, /^https:\/\//, `${l.nom} : lien de source`);
      assert.match(s.consulteLe, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(typeof s.officielle, 'boolean');
    }
    assert.match(l.verifieLe, /^2026-1(1-(1[123]|22)|2-0[1236])$/, `${l.nom} : date de vérification`);
  }
});

test("la base publique ne contient aucun souhait ni note personnelle (le dépôt est public)", () => {
  const json = readdirSync(DOSSIER)
    .filter((n) => n.endsWith('.json'))
    .map((n) => readFileSync(new URL(n, DOSSIER), 'utf8'))
    .join('\n');
  assert.ok(!/"souhait"|"favori"|"prioritaire"/.test(json));
  assert.ok(!/"lieuId"/.test(json), 'pas de suivi personnel dans la base publique');
});

test("un prix de source secondaire n'est jamais présenté comme confirmé : seuls les prix officiels sont marqués vérifiés", () => {
  const officiels = base.filter((l) => l.prix?.source.officielle).map((l) => l.id).sort();
  // Les salons Let's Relax et le massage de Wat Pho (pages officielles, 06/12/2026) ; Grand Palace (site officiel), festival et spectacles (communiqué de l'Office du tourisme de Thaïlande), Thip Samai, Museum Siam et Underwater World Pattaya (sites officiels), puis Dubaï (dont le marché festif de Madinat Jumeirah et Wafi City, pages officielles)
  assert.deepEqual(officiels, ['bkk-grand-palace', 'bkk-vijit-chao-phraya-2026', 'bkk-vijit-drones-wat-arun', 'bkk-vijit-pont-du-memorial', 'bkk-thip-samai', 'bkk-museum-siam', 'bkk-wat-pho-massage', 'dxb-miracle-garden', 'dxb-safari-park', 'dxb-dubai-frame', 'dxb-burj-khalifa', 'dxb-legoland', 'dxb-wild-wadi', 'dxb-garden-glow', 'dxb-dxb-winter-festival', 'dxb-brunch-noel-solara', 'dxb-brunch-noel-prime68', 'dxb-noel-kitchen6', 'dxb-marche-festif-madinat-jumeirah-2026', 'dxb-wafi-festive-memories-2026', 'pat-underwater-world', ...base.filter((l) => /^(bkk|krb|pat)-massage-lets-relax-/.test(l.id)).map((l) => l.id)].sort());
  // un guide, un blog ou un revendeur n'est jamais déclaré officiel
  for (const l of base) if (l.prix?.source.officielle) assert.ok(!/guide|blog|revendeur/i.test(l.prix.source.libelle), `${l.nom} : source du prix`);
});

// ---------- Base de Dubaï (étape 9) ----------

test('Dubaï : les fiches lues sont là, et ce qui n\'a pas pu être lu reste « à vérifier » (aucun prix ni horaire inventé)', () => {
  const dubai = base.filter((l) => l.zone === 'Dubaï');
  assert.equal(dubai.length, 88);
  for (const id of ['dxb-miracle-garden', 'dxb-global-village', 'dxb-safari-park', 'dxb-dubai-frame', 'dxb-expo-city', 'dxb-burj-khalifa', 'dxb-aquarium', 'dxb-fountain', 'dxb-museum-future', 'dxb-legoland']) {
    assert.ok(dubai.some((l) => l.id === id), `${id} manque`);
  }
  // sites officiels refusés (403) ou sans chiffres : rien n'est retenu
  assert.equal(lieu('dxb-aquarium').prix, null);
  assert.equal(lieu('dxb-aquarium').horaires, null);
  assert.equal(lieu('dxb-expo-city').prix, null);
  assert.equal(lieu('dxb-fountain').horaires, null);
  // Global Village : la page n'écrit pas la devise, donc pas de prix
  assert.equal(lieu('dxb-global-village').prix, null);
  assert.ok(faitsAVerifier(lieu('dxb-global-village')).includes('prix'));
});

test('Dubaï : le Museum of the Future est fermé à la fin de 2026 (site officiel), les autres lieux restent ouverts', () => {
  const musee = lieu('dxb-museum-future');
  assert.equal(ouvertLe(musee, '2026-11-26').etat, 'non');
  assert.match(ouvertLe(musee, '2026-11-26').detail, /réouverture annoncée en 2027/);
  assert.equal(ouvertA(lieu('dxb-miracle-garden'), '2026-11-26', '10:00').etat, 'oui');
  assert.equal(ouvertA(lieu('dxb-miracle-garden'), '2026-11-26', '21:30').etat, 'non');
  assert.equal(ouvertA(lieu('dxb-safari-park'), '2026-11-26', '16:30').etat, 'oui');
  // dernière entrée à 17:00 (site officiel) : à 17:30 le parc est encore ouvert mais on n'y entre plus
  assert.equal(ouvertA(lieu('dxb-safari-park'), '2026-11-26', '17:30').etat, 'non');
  assert.equal(ouvertA(lieu('dxb-safari-park'), '2026-11-26', '18:30').etat, 'non');
});

test('Dubaï : Global Village ferme à 01:00 du jeudi au samedi et à minuit les autres jours', () => {
  const gv = lieu('dxb-global-village');
  // 26/11/2026 = jeudi, 24/11/2026 = mardi
  assert.equal(jourSemaineDe('2026-11-26'), 'jeudi');
  assert.equal(ouvertA(gv, '2026-11-26', '00:30').etat, 'non', 'avant 16:00 : fermé (la plage de la veille est suivie à part)');
  assert.equal(ouvertA(gv, '2026-11-26', '23:30').etat, 'oui');
  assert.equal(ouvertA(gv, '2026-11-24', '23:30').etat, 'oui');
  assert.equal(ouvertA(gv, '2026-11-24', '15:00').etat, 'non');
  assert.match(gv.horaires?.note ?? '', /mardi est réservé aux dames et aux familles/);
});

// ---------- Base de Krabi et Railay (étape 10) ----------

test("Krabi et Railay : 29 fiches, Railay à part ; aucune source officielle lue (pages du tourisme thaïlandais refusées), donc rien n'est présenté comme vérifié", () => {
  const krabi = base.filter((l) => l.id.startsWith('krb-') && !l.id.startsWith('krb-massage-') && !l.id.startsWith('krb-cannabis-')); // les salons de massage et les boutiques de cannabis ajoutés le 06/12 ont leurs propres tests
  assert.equal(krabi.length, 29);
  assert.deepEqual(krabi.filter((l) => l.zone === 'Railay').map((l) => l.id), ['krb-railay-beach', 'krb-phra-nang-beach', 'krb-railay-lagoon-viewpoint', 'krb-kayak-railay-phra-nang', 'krb-tonsai-beach']);
  assert.equal(krabi.filter((l) => l.zone === 'Krabi').length, 24);
  for (const l of krabi) {
    if (l.id !== 'krb-tha-pom-klong-song-nam') assert.equal(l.lienOfficiel, '', `${l.nom} : aucun site officiel lu`);
    for (const s of [l.duree?.source, l.prix?.source, l.horaires?.source, l.public?.source, l.tenue?.source]) if (s) assert.equal(s.officielle, false, `${l.nom} : source secondaire`);
  }
  // « Krabi (étape) » ne ramène pas les lieux de Railay, et inversement
  assert.equal(lieuxDeLaZone(base, 'Krabi').length, 24 + 2 + 10, '24 fiches d\'origine, 2 salons Let\'s Relax, 10 boutiques de cannabis');
  assert.equal(lieuxDeLaZone(base, 'Railay Beach').length, 5);
});

test("Tiger Cave Temple : entrée gratuite, 06:00-18:00, chaleur signalée ; on n'y monte pas à midi sans le savoir", () => {
  const l = lieu('krb-tiger-cave-temple');
  assert.equal(l.prix?.min, 0);
  assert.equal(l.prix?.source.officielle, false);
  assert.equal(ouvertA(l, '2027-03-10', '07:00').etat, 'oui');
  assert.equal(ouvertA(l, '2027-03-10', '18:30').etat, 'non');
  assert.ok(l.attention.some((a) => a.genre === 'chaleur' && /à midi/.test(a.texte)));
  assert.match(l.tenue?.texte ?? '', /Épaules et genoux couverts/);
  assert.match(l.description, /1 260 marches/);
});

test('Sa Morakot et les îles Hong : droits d\'entrée lus chez un guide (adulte et enfant), les horaires divergents sont dits', () => {
  const e = lieu('krb-sa-morakot');
  assert.equal(e.prix?.min, 400);
  assert.match(e.prix?.note ?? '', /enfant étranger : 200 THB/);
  assert.match(e.horaires?.note ?? '', /16:30/);
  assert.equal(e.gps?.lat, 7.92424);
  const h = lieu('krb-hong-islands');
  assert.equal(h.prix?.min, 300);
  assert.match(h.prix?.note ?? '', /enfant étranger 150 THB/);
  assert.match(h.prix?.note ?? '', /Le bateau est en plus/);
  assert.equal(ouvertA(h, '2027-03-10', '16:45').etat, 'non');
});

test("Railay : accès en bateau seulement, dit dans la fiche ; ce que la source ne dit pas (durée, tarif, position du point de vue) reste « à vérifier »", () => {
  const r = lieu('krb-railay-beach');
  assert.deepEqual(r.acces[0].modes, ['bateau']);
  assert.match(r.acces[0].texte, /Longtail uniquement/);
  assert.match(r.acces[0].texte, /s'arrêtent vers le coucher du soleil/);
  assert.equal(r.prix, null);
  assert.ok(faitsAVerifier(r).includes('prix'));
  const point = lieu('krb-railay-lagoon-viewpoint');
  assert.equal(point.gps, null);
  assert.ok(faitsAVerifier(point).includes('emplacement GPS') && faitsAVerifier(point).includes('durée'));
  // le cimetière de coquillages : la même page se contredit sur le prix, donc aucun prix
  const coquillages = lieu('krb-shell-cemetery');
  assert.equal(coquillages.prix, null);
  assert.match(coquillages.horaires?.note ?? '', /prix non retenu/);
});

// ---------- Les plages de chaque séjour (étape 10, suite) ----------

test("chaque séjour au bord de la mer a plusieurs plages dans la base : Pattaya, Krabi et Railay", () => {
  const plages = (zone: string): string[] => base.filter((l) => l.zone === zone && aCategorie(l, 'plages')).map((l) => l.id);
  assert.deepEqual(plages('Pattaya'), ['pat-koh-larn', 'pat-pattaya-beach', 'pat-jomtien-beach', 'pat-cozy-beach', 'pat-wong-amat-beach', 'pat-na-jomtien-beach', 'pat-plage-dongtan']);
  assert.deepEqual(plages('Krabi'), ['krb-hong-islands', 'krb-ao-nam-mao', 'krb-ao-nang-beach', 'krb-quatre-iles', 'krb-plage-nopparat-thara', 'krb-excursion-iles-phi-phi']);
  assert.deepEqual(plages('Railay'), ['krb-railay-beach', 'krb-phra-nang-beach', 'krb-tonsai-beach']);
  assert.deepEqual(plages('Bangkok'), []); // Bangkok n'a pas de plage
  // aucune plage n'est présentée comme vérifiée : toutes viennent d'un guide
  for (const id of ['pat-pattaya-beach', 'pat-jomtien-beach', 'pat-cozy-beach', 'pat-wong-amat-beach', 'krb-ao-nang-beach', 'pat-na-jomtien-beach', 'krb-plage-nopparat-thara', 'pat-plage-dongtan', 'krb-excursion-iles-phi-phi']) {
    const l = lieu(id);
    assert.equal(l.lienOfficiel, '');
    for (const s of [l.prix?.source, l.horaires?.source, l.public?.source]) if (s) assert.equal(s.officielle, false, id);
  }
});

test("Pattaya Beach : entrée libre, ouverte 24 h, location de chaises ; Cozy Beach : la grille de l'escalier ferme à 20:00 ; Jomtien : plage sans grille fermée", () => {
  const pb = lieu('pat-pattaya-beach');
  assert.equal(pb.prix?.min, 0);
  assert.match(pb.prix?.note ?? '', /chaise de plage 50 THB, lit de plage 100 THB/);
  assert.equal(ouvertA(pb, '2027-03-10', '03:00').etat, 'oui');
  assert.ok(pb.attention.some((a) => a.genre === 'foule'));
  const cozy = lieu('pat-cozy-beach');
  assert.equal(ouvertA(cozy, '2027-03-10', '10:00').etat, 'oui');
  assert.equal(ouvertA(cozy, '2027-03-10', '21:00').etat, 'non');
  assert.match(cozy.public?.texte ?? '', /escalier raide/);
  // Jomtien : « 08:00-18:00 » = nettoyage et vendeurs, donc jamais « fermé » la nuit
  const jt = lieu('pat-jomtien-beach');
  assert.equal(jt.horaires?.nature, 'animation');
  assert.notEqual(ouvertA(jt, '2027-03-10', '21:00').etat, 'non');
  assert.ok(lieu('pat-jomtien-beach').categories.includes('famille'));
});

test("Wong Amat et Ao Nang : prix lus chez un guide ; Phra Nang : entrée libre, 10 THB pour les toilettes, affluence de 11:00 à 15:00 ; marché de nuit : animé, pas « fermé »", () => {
  assert.match(lieu('pat-wong-amat-beach').prix?.note ?? '', /150 à 250 THB par jour/);
  assert.equal(lieu('krb-ao-nang-beach').prix, null);
  const pn = lieu('krb-phra-nang-beach');
  assert.equal(pn.prix?.min, 0);
  assert.match(pn.prix?.note ?? '', /10 THB pour les toilettes/);
  assert.ok(pn.attention.some((a) => a.genre === 'foule' && /11:00 à 15:00/.test(a.texte)));
  assert.ok(pn.acces.length === 3 && pn.acces[1].modes.includes('a-pied'));
  assert.match(pn.acces[2].texte, /kayak depuis Railay Ouest/i);
  const nm = lieu('krb-ao-nang-night-market');
  assert.equal(nm.horaires?.nature, 'animation');
  assert.notEqual(ouvertA(nm, '2027-03-10', '12:00').etat, 'non');
  assert.match(nm.prix?.note ?? '', /espèces/);
});

// ---------- Ajouts du 13/11/2026 : festival de lumières, listes de lieux, kayak ----------

test('festival Vijit Chao Phraya 2026 : gratuit, 18:00-22:00, seulement du 13/11 au 13/12/2026 (communiqué officiel de la TAT)', () => {
  const f = lieu('bkk-vijit-chao-phraya-2026');
  assert.equal(f.prix?.min, 0);
  assert.equal(f.prix?.source.officielle, true);
  assert.equal(f.horaires?.nature, 'animation');
  assert.equal(ouvertA(f, '2026-11-12', '19:00').etat, 'non');
  assert.match(ouvertA(f, '2026-11-12', '19:00').detail, /avant le début du festival/);
  for (const jour of ['2026-11-13', '2026-11-30', '2026-12-13']) assert.equal(ouvertA(f, jour, '19:00').etat, 'oui', jour);
  assert.equal(ouvertA(f, '2026-12-14', '19:00').etat, 'non');
  assert.equal(ouvertA(f, '2027-11-20', '19:00').etat, 'non', "l'édition de l'année suivante n'est pas annoncée");
});

test('spectacle de drones à Wat Arun : seulement les 10 soirs annoncés par la TAT, à 19:50', () => {
  const d = lieu('bkk-vijit-drones-wat-arun');
  const soirs = ['2026-11-13', '2026-11-15', '2026-11-18', '2026-11-20', '2026-11-25', '2026-11-27', '2026-12-02', '2026-12-04', '2026-12-09', '2026-12-11'];
  let ouverts = 0;
  for (let i = 0; i < 31; i++) {
    const jour = new Date(Date.UTC(2026, 10, 13 + i)).toISOString().slice(0, 10);
    if (ouvertA(d, jour, '20:00').etat === 'oui') {
      ouverts++;
      assert.ok(soirs.includes(jour), `${jour} n'est pas un soir annoncé`);
    } else {
      assert.ok(!soirs.includes(jour), `${jour} devrait être un soir de spectacle`);
    }
  }
  assert.equal(ouverts, 10);
  assert.match(d.description, /19:50/);
  assert.match(d.horaires?.note ?? '', /12 novembre au lieu du 15/);
});

test("pont du Mémorial : son et lumière chaque soir du festival, feux d'artifice à 20:45 les soirs annoncés", () => {
  const p = lieu('bkk-vijit-pont-du-memorial');
  assert.equal(ouvertA(p, '2026-11-14', '20:00').etat, 'oui');
  assert.equal(ouvertA(p, '2026-12-14', '20:00').etat, 'non');
  assert.match(p.description, /20:45 les 13, 14, 15, 21, 22, 28 et 29 novembre, puis les 5, 6, 12 et 13 décembre/);
});

test("une source Google Maps reste secondaire et ne fournit jamais un prix ; les restaurants des listes n'ont aucun prix inventé", () => {
  const issus = base.filter((l) => [l.gps?.source, l.horaires?.source].some((s) => s && /^Google Maps/.test(s.libelle)));
  assert.ok(issus.length >= 40, `${issus.length} fiches issues de Google Maps`);
  for (const l of issus) {
    for (const s of [l.gps?.source, l.horaires?.source]) if (s && /^Google Maps/.test(s.libelle)) assert.equal(s.officielle, false, l.nom);
    if (l.prix) assert.ok(!/^Google Maps/.test(l.prix.source.libelle), `${l.nom} : un prix ne vient jamais de Google Maps`);
  }
  const aunglo = lieu('bkk-aunglo-by-yangrak');
  assert.equal(aunglo.prix, null);
  assert.ok(faitsAVerifier(aunglo).includes('prix'));
  // le restaurant dont l'adresse est au nord du centre le dit, au lieu de passer pour un restaurant de Chinatown
  assert.match(lieu('bkk-tanbo-chicken-rice').notes, /Phaya Thai/);
  assert.equal(lieu('bkk-bella-beauty-vibes').reservation?.necessaire, true);
});

test('Thip Samai : prix et horaires lus sur le site officiel, fermé le mardi', () => {
  const t = lieu('bkk-thip-samai');
  assert.equal(t.prix?.min, 60);
  assert.equal(t.prix?.max, 100);
  assert.equal(t.horaires?.source.officielle, true);
  assert.equal(jourSemaineDe('2026-12-01'), 'mardi');
  assert.equal(ouvertLe(t, '2026-12-01').etat, 'non');
  assert.equal(ouvertA(t, '2026-12-02', '23:00').etat, 'oui');
});

test('kayak à Railay : tarifs divergents entre guides (dits, pas tranchés), 10 à 30 minutes de pagaie jusqu\'à Phra Nang, aucun horaire inventé', () => {
  const k = lieu('krb-kayak-railay-phra-nang');
  assert.equal(k.prix?.devise, 'THB');
  assert.match(k.prix?.note ?? '', /divergent/);
  assert.equal(k.prix?.source.officielle, false);
  assert.equal(k.duree?.minMin, 10);
  assert.equal(k.duree?.maxMin, 30);
  assert.equal(k.horaires, null);
});

// ---------- Ajouts du 22/11/2026 : Dubaï (enfants, brunchs, restaurants) et plus de lieux dans chaque ville ----------

test('Dubaï : Wild Wadi, Aquaventure et IMG Worlds ont leurs horaires officiels ; seul Wild Wadi a un prix officiel (non-résident, à partir de 199 AED)', () => {
  const ww = lieu('dxb-wild-wadi');
  assert.equal(ww.prix?.min, 199);
  assert.equal(ww.prix?.devise, 'AED');
  assert.equal(ww.prix?.source.officielle, true);
  assert.equal(ouvertA(ww, '2026-12-24', '12:00').etat, 'oui');
  assert.equal(ouvertA(ww, '2026-12-24', '19:00').etat, 'non');
  assert.equal(lieu('dxb-aquaventure').prix, null);
  assert.match(lieu('dxb-aquaventure').public?.texte ?? '', /1,20 m/);
  assert.match(lieu('dxb-aquaventure').public?.texte ?? '', /13 ans/);
  const img = lieu('dxb-img-worlds');
  assert.equal(ouvertA(img, '2026-12-24', '22:30').etat, 'non'); // jeudi : fermeture à 22:00
  assert.equal(ouvertA(img, '2026-12-25', '22:30').etat, 'oui'); // vendredi : fermeture à 23:00
});

test("DXB Winter Festival : ouvert du 01/12/2026 au 10/01/2027, jusqu'à 02:00 le vendredi et le samedi, 25 AED au minimum (site officiel)", () => {
  const f = lieu('dxb-dxb-winter-festival');
  assert.equal(f.prix?.min, 25);
  assert.equal(f.prix?.source.officielle, true);
  assert.equal(ouvertA(f, '2026-11-30', '20:00').etat, 'non');
  assert.match(ouvertA(f, '2026-11-30', '20:00').detail, /avant l'ouverture/);
  assert.equal(ouvertA(f, '2026-12-24', '20:00').etat, 'oui');
  assert.equal(ouvertA(f, '2026-12-24', '00:30').etat, 'non', 'le jeudi ferme à minuit : 00:30 suit le mercredi (plage jusqu\'à 24:00)');
  assert.equal(ouvertA(f, '2026-12-26', '01:00').etat, 'oui', 'la plage du vendredi se prolonge jusqu\'à 02:00');
  assert.equal(ouvertA(f, '2027-01-11', '20:00').etat, 'non');
  assert.match(f.description, /Under a Winter Sky/);
});

test("brunchs de Dubaï : seulement le jour du brunch, tarifs enfants par âge, prix officiels seulement pour Noël (pages des établissements)", () => {
  const brunchs = base.filter((l) => l.id.startsWith('dxb-brunch-'));
  assert.equal(brunchs.length, 21);
  for (const b of brunchs) {
    assert.equal(b.prix?.devise, 'AED', b.nom);
    const officiel = ['dxb-brunch-noel-solara', 'dxb-brunch-noel-prime68'].includes(b.id);
    assert.equal(b.prix?.source.officielle, officiel, `${b.nom} : prix ${officiel ? 'de la page officielle' : "d'un guide"}`);
    assert.match(b.horaires?.note ?? '', /Horaires du brunch seulement/, b.nom);
  }
  const bub = lieu('dxb-brunch-bubbalicious');
  assert.equal(ouvertA(bub, '2026-12-26', '14:00').etat, 'oui'); // samedi
  assert.equal(ouvertLe(bub, '2026-12-25').etat, 'non'); // vendredi
  assert.deepEqual(bub.prix?.tarifs?.map((t) => [t.ageMin, t.ageMax, t.min]), [[6, 12, 325]]);
  // Daydream : gratuit avant 6 ans, 149 AED de 6 à 11 ans, 249 AED de 12 à 20 ans : deux enfants de 6 et 12 ans tombent dans deux tranches différentes
  const dd = lieu('dxb-brunch-daydream');
  assert.deepEqual(dd.prix?.tarifs?.map((t) => [t.ageMin, t.ageMax, t.min]), [[0, 5, 0], [6, 11, 149], [12, 20, 249]]);
  assert.ok(aCategorie(dd, 'famille') && aCategorie(dd, 'nourriture'));
  // un brunch pour adultes n'est pas classé « en famille »
  assert.ok(!aCategorie(lieu('dxb-brunch-hutong'), 'famille'));
  assert.ok(brunchs.some((b) => b.horaires?.jours.dimanche !== 'ferme'), 'au moins un brunch du dimanche');
});

test("brunchs de Noël : valables seulement le vendredi 25/12/2026, avec leurs tarifs enfants (Solara : moitié prix de 5 à 12 ans ; Prime68 : à partir de 8 ans)", () => {
  const so = lieu('dxb-brunch-noel-solara');
  assert.equal(ouvertA(so, '2026-12-25', '14:00').etat, 'oui');
  assert.equal(ouvertA(so, '2026-12-25', '17:00').etat, 'non');
  assert.equal(ouvertA(so, '2026-11-27', '14:00').etat, 'non', 'un autre vendredi : pas de brunch de Noël');
  assert.match(ouvertA(so, '2026-11-27', '14:00').detail, /valable seulement le 25\/12\/2026/);
  assert.equal(ouvertA(so, '2027-12-24', '14:00').etat, 'non');
  assert.deepEqual(so.prix?.tarifs?.map((t) => [t.ageMin, t.ageMax, t.min, t.max]), [[0, 4, 0, 0], [5, 12, 197.5, 397.5]]);
  assert.equal(so.prix?.source.officielle, true);
  const pr = lieu('dxb-brunch-noel-prime68');
  assert.deepEqual(pr.prix?.tarifs?.map((t) => [t.ageMin, t.ageMax, t.min]), [[8, null, 250]]);
  assert.match(pr.notes, /enfant de 6 ans n'est pas indiqué/);
  const k6 = lieu('dxb-noel-kitchen6');
  assert.equal(ouvertA(k6, '2026-12-24', '19:00').etat, 'oui');
  assert.equal(ouvertA(k6, '2026-12-25', '14:00').etat, 'oui');
  assert.equal(ouvertA(k6, '2026-12-25', '17:00').etat, 'non');
  assert.equal(ouvertA(k6, '2026-12-26', '14:00').etat, 'non');
  assert.ok(aCategorie(lieu('dxb-brunch-noel-sloanes'), 'famille'));
});

test('brunchs du vendredi : Zeta Seventy Seven a trois services (12:30, 16:30, 20:30), les autres un seul', () => {
  const z = lieu('dxb-brunch-vendredi-zeta77');
  assert.equal(ouvertA(z, '2026-11-27', '14:00').etat, 'oui');
  assert.equal(ouvertA(z, '2026-11-27', '16:15').etat, 'non');
  assert.equal(ouvertA(z, '2026-11-27', '21:00').etat, 'oui');
  assert.equal(ouvertLe(z, '2026-11-28').etat, 'non'); // samedi
  assert.ok(base.filter((l) => l.id.startsWith('dxb-brunch-vendredi-')).length >= 5);
  assert.equal(lieu('dxb-brunch-vendredi-croft').prix?.tarifs?.[0].min, 99);
});

test('restaurants de Dubaï du Guide Michelin : source officielle pour la sélection, aucun prix ni distinction inventés', () => {
  const michelin = base.filter((l) => l.zone === 'Dubaï' && l.etiquettes.includes('guide michelin'));
  assert.ok(michelin.length >= 14, `${michelin.length} restaurants`);
  for (const r of michelin) {
    assert.equal(r.prix, null, `${r.nom} : aucun prix lu`);
    assert.match(r.notes, /Catégorie de prix Michelin/);
    assert.ok(aCategorie(r, 'nourriture'));
  }
  const fils = lieu('dxb-3fils');
  assert.match(fils.public?.texte ?? '', /Kid Maki/);
  assert.equal(fils.public?.source.officielle, true);
  // l'étoile et le Bib Gourmand ne sont écrits que quand deux sources le disent
  assert.match(lieu('dxb-orfali-bros').description, /deux étoiles/);
  assert.ok(!/étoile/.test(lieu('dxb-11-woodfire').description));
});

test("Pattaya : le parc aquatique de Na Chom Thian porte son nom actuel (Google Maps) en plus de l'ancien nom des guides", () => {
  const a = lieu('pat-columbia-pictures-aquaverse');
  assert.match(a.nom, /ex-Cartoon Network Amazone/);
  assert.equal(a.zone, 'Pattaya');
  assert.ok(base.filter((l) => l.zone === 'Pattaya').length >= 19);
});

test('chaque lieu de la base a une position sauf dix, et jamais une adresse de revendeur comme site officiel', () => {
  const sans = base.filter((l) => l.gps === null).map((l) => l.id);
  // les nouvelles : le festival de shopping se tient dans toute la ville, la piste cyclable suit toute la plage, la ferme aux serpents n'a qu'une adresse
  // et trois boutiques de cannabis dont la fiche du guide n'a pas de lien de carte
  assert.deepEqual(sans.sort(), ['auh-qasr-al-watan', 'bkk-cannabis-cannabis-x-sukhumvit-33', 'bkk-cannabis-weeden-khaosan', 'bkk-ferme-aux-serpents', 'bkk-supanniga-tha-tien', 'dxb-dubai-shopping-festival-2026', 'krb-quatre-iles', 'krb-railay-lagoon-viewpoint', 'pat-cannabis-ganjahub', 'pat-piste-cyclable-jomtien']);
  for (const l of base) {
    assert.ok(!/klook|getyourguide|viator|bit\.ly|ticket-advance|tripadvisor/i.test(l.lienOfficiel), `${l.nom} : lien officiel`);
    assert.ok(!/[?&](utm_|igsh|mibextid|fbclid|gclid)/i.test(l.lienOfficiel), `${l.nom} : paramètre de suivi`);
  }
});

test('les tarifs par âge de Dubaï viennent de la page : enfant de 3 à 12 ans, gratuit avant 3 ans', () => {
  const mg = lieu('dxb-miracle-garden').prix;
  assert.deepEqual(mg?.tarifs, [{ libelle: 'Enfant de 3 à 12 ans', ageMin: 3, ageMax: 12, min: 84, max: 84 }]);
  assert.equal(mg?.min, 105);
  const frame = lieu('dxb-dubai-frame').prix;
  assert.equal(frame?.min, 50);
  assert.equal(frame?.tarifs?.length, 2);
});

test("les faits non lus restent « à vérifier » : Supanniga Tha Tien n'a ni horaire, ni prix, ni GPS inventés", () => {
  const s = lieu('bkk-supanniga-tha-tien');
  assert.equal(s.horaires, null);
  assert.equal(s.prix, null);
  assert.equal(s.gps, null);
  assert.deepEqual(faitsAVerifier(s), ['horaires', 'prix', 'durée', 'emplacement GPS']);
  assert.equal(lieu('bkk-wat-pho').horaires, null, 'Wat Pho : sources en désaccord, donc pas d\'horaire');
  assert.equal(lieu('bkk-octave').horaires, null, 'Octave : fermeture en désaccord, donc pas d\'horaire');
});

// ---------- Validation stricte ----------

const source = { lien: 'https://exemple.test/page', libelle: 'Exemple', consulteLe: '2026-11-11', officielle: true };
const brutValide = (): Record<string, unknown> => ({
  id: 'test-1',
  nom: 'Lieu test',
  zone: 'Bangkok',
  fuseau: 'Asia/Bangkok',
  categories: ['culture'],
});
const fichier = (...lieux: unknown[]) => ({ format: 'on-fait-quoi-lieux', version: 1, lieux });

test('une fiche minimale valide est acceptée, tout le reste vaut « à vérifier »', () => {
  const r = validerFichierLieux(fichier(brutValide()));
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.lieux[0].prix, null);
    assert.equal(r.lieux[0].horaires, null);
    assert.equal(r.lieux[0].gps, null);
    assert.equal(r.lieux[0].incontournable, null);
  }
});

function refuse(brut: Record<string, unknown>, extrait: RegExp): void {
  const r = validerFichierLieux(fichier(brut));
  assert.equal(r.ok, false);
  if (!r.ok) assert.ok(r.erreurs.some((e) => extrait.test(e)), r.erreurs.join(' / '));
}

test('un prix sans source, une source sans date ou sans statut, un lien dangereux sont refusés', () => {
  refuse({ ...brutValide(), prix: { min: 10, max: 20, devise: 'THB', note: '' } }, /source est obligatoire/);
  refuse({ ...brutValide(), prix: { min: 10, max: 20, devise: 'THB', note: '', source: { ...source, consulteLe: '' } } }, /date de consultation/);
  refuse({ ...brutValide(), prix: { min: 10, max: 20, devise: 'THB', note: '', source: { ...source, officielle: 'oui' } } }, /officielle/);
  refuse({ ...brutValide(), prix: { min: 10, max: 20, devise: 'THB', note: '', source: { ...source, lien: 'javascript:alert(1)' } } }, /https/);
  refuse({ ...brutValide(), lienOfficiel: 'javascript:alert(1)' }, /lien officiel/);
});

test('catégorie, fuseau, durée, prix, GPS, identifiant : les valeurs absurdes sont refusées', () => {
  refuse({ ...brutValide(), categories: ['n-importe-quoi'] }, /catégorie inconnue/);
  refuse({ ...brutValide(), categories: [] }, /au moins une catégorie/);
  refuse({ ...brutValide(), fuseau: 'Mars/Olympus' }, /fuseau/);
  refuse({ ...brutValide(), duree: { minMin: 90, maxMin: 30, estimee: false, base: '', source } }, /minimum dépasse/);
  refuse({ ...brutValide(), duree: { minMin: 30, maxMin: 90, estimee: true, base: '', source } }, /base du calcul/);
  refuse({ ...brutValide(), prix: { min: 30, max: 10, devise: 'THB', note: '', source } }, /minimum dépasse/);
  refuse({ ...brutValide(), prix: { min: 10, max: 30, devise: 'baht', note: '', source } }, /devise/);
  refuse({ ...brutValide(), prix: { min: -5, max: 30, devise: 'THB', note: '', source } }, /entre 0 et/);
  refuse({ ...brutValide(), gps: { lat: 200, lng: 0, source } }, /GPS/);
  refuse({ ...brutValide(), id: '' }, /identifiant manquant/);
  refuse({ ...brutValide(), interieur: 'dedans' }, /interieur/);
});

test('deux fiches de même identifiant sont refusées', () => {
  const r = validerFichierLieux(fichier(brutValide(), brutValide()));
  assert.equal(r.ok, false);
});

test('horaires : jour inconnu, plage inversée à zéro, dernière entrée invalide, fermeture sans motif sont refusés', () => {
  const h = (extra: Record<string, unknown>) => ({ nature: 'ouverture', jours: { lundi: [{ ouvre: '09:00', ferme: '18:00' }] }, source, ...extra });
  refuse({ ...brutValide(), horaires: h({ jours: { lundy: 'ferme' } }) }, /jour inconnu/);
  refuse({ ...brutValide(), horaires: h({ jours: { lundi: [{ ouvre: '09:00', ferme: '09:00' }] } }) }, /plage invalide/);
  refuse({ ...brutValide(), horaires: h({ jours: { lundi: [{ ouvre: '9h', ferme: '18:00' }] } }) }, /plage invalide/);
  refuse({ ...brutValide(), horaires: h({ derniereEntree: '25:00' }) }, /dernière entrée/);
  refuse({ ...brutValide(), horaires: h({ fermetures: [{ du: '2026-12-01', au: '2026-12-02', motif: '' }] }) }, /fermeture invalide/);
  refuse({ ...brutValide(), horaires: h({ nature: 'parfois' }) }, /nature/);
});

test("un fichier d'un autre format ou d'une version plus récente est refusé", () => {
  assert.equal(validerFichierLieux({ format: 'autre', version: 1, lieux: [] }).ok, false);
  assert.equal(validerFichierLieux({ format: 'on-fait-quoi-lieux', version: 99, lieux: [] }).ok, false);
  assert.equal(validerFichierLieux(null).ok, false);
});

// ---------- Import / export des lieux de l'utilisateur ----------

test("l'import accepte lieuxPerso, suiviLieux et lieuId sur un créneau ; un suivi en double est refusé", () => {
  const creneau = { id: 'c1', jour: '2026-12-20', periode: 'soir', fuseau: 'Asia/Bangkok', titre: 'Dîner', lieuId: 'bkk-view-arun' };
  const ok = validerImport({
    format: 'on-fait-quoi',
    version: 1,
    creneaux: [creneau],
    lieuxPerso: [brutValide()],
    suiviLieux: [{ lieuId: 'bkk-view-arun', souhait: 'prioritaire', note: 'note' }],
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.donnees.creneaux?.[0].lieuId, 'bkk-view-arun');
    assert.equal(ok.donnees.lieuxPerso?.length, 1);
    assert.deepEqual(ok.donnees.suiviLieux, [{ lieuId: 'bkk-view-arun', souhait: 'prioritaire', favori: false, fait: false, note: 'note' }]);
    assert.equal(ok.avertissements.length, 0);
  }
  const doublon = validerImport({ format: 'on-fait-quoi', version: 1, suiviLieux: [{ lieuId: 'a' }, { lieuId: 'a' }] });
  assert.equal(doublon.ok, false);
  const mauvais = validerImport({ format: 'on-fait-quoi', version: 1, suiviLieux: [{ lieuId: 'a', souhait: 'urgent' }] });
  assert.equal(mauvais.ok, false);
  const sansSource = validerImport({ format: 'on-fait-quoi', version: 1, lieuxPerso: [{ ...brutValide(), prix: { min: 1, max: 2, devise: 'THB', note: '' } }] });
  assert.equal(sansSource.ok, false);
});

test("un créneau d'un ancien fichier (sans lieuId) reste valide : aucune fiche liée", () => {
  const r = validerImport({ format: 'on-fait-quoi', version: 1, creneaux: [{ id: 'c1', jour: '2026-12-20', fuseau: 'Asia/Bangkok', titre: 'Balade' }] });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.donnees.creneaux?.[0].lieuId, '');
});

// ---------- Suivi personnel ----------

test('suivi : ajout, modification, et disparition quand il ne reste rien à garder', () => {
  let suivis: SuiviLieu[] = [];
  suivis = mettreAJourSuivi(suivis, 'a', { souhait: 'prioritaire' });
  assert.deepEqual(suivis, [{ lieuId: 'a', souhait: 'prioritaire', favori: false, fait: false, note: '' }]);
  suivis = mettreAJourSuivi(suivis, 'a', { favori: true, note: 'vers 17:00' });
  assert.equal(suivis.length, 1);
  assert.equal(suivis[0].souhait, 'prioritaire');
  assert.equal(suivis[0].favori, true);
  suivis = mettreAJourSuivi(suivis, 'b', { fait: true });
  assert.equal(suivis.length, 2);
  suivis = mettreAJourSuivi(mettreAJourSuivi(suivis, 'a', { souhait: '', favori: false }), 'a', { note: '   ' });
  assert.deepEqual(suivis.map((s) => s.lieuId), ['b']);
});

test('un lieu ajouté remplace la fiche publique de même identifiant', () => {
  const perso = { ...lieu('bkk-wat-pho'), nom: 'Ma version' };
  const fusion = fusionnerLieux(base, [perso]);
  assert.equal(fusion.length, base.length);
  assert.equal(fusion.find((l) => l.id === 'bkk-wat-pho')?.nom, 'Ma version');
});

// ---------- Recherche par mots-clés ----------

test('recherche : sans accents ni majuscules, tous les mots doivent correspondre', () => {
  assert.equal(normaliserTexte('Épaules Été'), 'epaules ete');
  assert.ok(correspondAuxMots(lieu('bkk-view-arun'), 'VUE wat arun'));
  assert.ok(!correspondAuxMots(lieu('bkk-view-arun'), 'grand palace'));
  assert.ok(correspondAuxMots(lieu('bkk-chatuchak'), 'chat'), 'début de mot');
  assert.ok(!correspondAuxMots(lieu('bkk-chatuchak'), 'ata'), 'pas au milieu d\'un mot');
  assert.ok(correspondAuxMots(lieu('bkk-yaowarat'), 'chinatown néons'));
  assert.ok(correspondAuxMots(lieu('bkk-chatuchak'), 'marches'), 'la catégorie compte dans la recherche');
  assert.ok(correspondAuxMots(lieu('bkk-chatuchak'), ''), 'recherche vide = tout');
});

test('catégories : « incontournables » = cité par un guide nommé', () => {
  assert.ok(aCategorie(lieu('bkk-wat-arun'), 'incontournables'));
  assert.ok(!aCategorie(lieu('bkk-yaowarat'), 'incontournables'));
  assert.ok(aCategorie(lieu('bkk-yaowarat'), 'nourriture'));
});

test("les lieux d'une étape : « Bangkok (centre) » ramène les lieux de Bangkok, « Pattaya » ceux de Pattaya, une ville sans fiche aucun", () => {
  const bangkok = base.filter((l) => l.zone === 'Bangkok');
  const pattaya = base.filter((l) => l.zone === 'Pattaya');
  assert.ok(bangkok.length === 102 + 9 + 1 + 25 + 1 && pattaya.length === 29 + 6 + 7, 'avec les salons Let\'s Relax, Wat Pho massage, les boutiques de cannabis et Hong Sieng Kong');
  assert.deepEqual(lieuxDeLaZone(base, 'Bangkok (centre)').map((l) => l.id), bangkok.map((l) => l.id));
  assert.deepEqual(lieuxDeLaZone(base, 'Pattaya').map((l) => l.id), pattaya.map((l) => l.id));
  assert.equal(lieuxDeLaZone(base, 'Ville sans fiche').length, 0);
  assert.equal(lieuxDeLaZone(base, '').length, base.length);
});

// ---------- Distance ----------

test('distance à vol d\'oiseau : Wat Pho – Wat Arun environ 530 m, formats lisibles', () => {
  const d = distanceKm(lieu('bkk-wat-pho').gps!, lieu('bkk-wat-arun').gps!);
  assert.ok(d > 0.5 && d < 0.56, String(d));
  assert.equal(formatDistance(0.5313), '500 m');
  assert.equal(formatDistance(6.876), '6,9 km');
  assert.equal(distanceKm({ lat: 10, lng: 20 }, { lat: 10, lng: 20 }), 0);
});

// ---------- Ouverture ----------

// 2026-12-14 = lundi, 2026-12-16 = mercredi, 2026-12-18 = vendredi, 2026-12-19 = samedi
test('jour de la semaine à partir de la date', () => {
  assert.equal(jourSemaineDe('2026-12-14'), 'lundi');
  assert.equal(jourSemaineDe('2026-12-20'), 'dimanche');
  assert.equal(jourSemaineDe('2027-03-01'), 'lundi');
});

test("Grand Palace : ouvert à 10:00, plus de billet après 15:30, fermé à 17:00 ; réponse officielle", () => {
  const gp = lieu('bkk-grand-palace');
  assert.deepEqual([ouvertA(gp, '2026-12-14', '10:00').etat, ouvertA(gp, '2026-12-14', '10:00').officielle], ['oui', true]);
  assert.equal(ouvertA(gp, '2026-12-14', '15:45').etat, 'non');
  assert.match(ouvertA(gp, '2026-12-14', '15:45').detail, /Dernière entrée à 15:30/);
  assert.equal(ouvertA(gp, '2026-12-14', '17:00').etat, 'non');
  assert.equal(ouvertA(gp, '2026-12-14', '08:00').etat, 'non');
});

test("Wat Arun : ouvert, mais la réponse repose sur un guide (non officielle) ; sans horaire = à vérifier", () => {
  const o = ouvertA(lieu('bkk-wat-arun'), '2026-12-14', '09:00');
  assert.deepEqual([o.etat, o.officielle], ['oui', false]);
  assert.equal(ouvertA(lieu('bkk-wat-pho'), '2026-12-14', '09:00').etat, 'a-verifier');
  assert.equal(ouvertLe(lieu('bkk-octave'), '2026-12-14').etat, 'a-verifier');
});

test('horaire après minuit : Khaosan Road ouvert mardi à 01:00 (suite du lundi), pas mardi à 04:00', () => {
  const k = lieu('bkk-khaosan');
  assert.equal(ouvertA(k, '2026-12-15', '01:00').etat, 'oui');
  assert.equal(ouvertA(k, '2026-12-14', '16:00').etat, 'oui');
  assert.equal(ouvertA(k, '2026-12-15', '04:00').etat, 'a-verifier', 'lieu "animation" : jamais "fermé" hors des heures animées');
});

test('Chatuchak : fermé lundi, jours de semaine intermédiaires à vérifier, vendredi soir et week-end ouverts', () => {
  const c = lieu('bkk-chatuchak');
  assert.equal(ouvertA(c, '2026-12-14', '11:00').etat, 'non');
  assert.equal(ouvertA(c, '2026-12-16', '11:00').etat, 'a-verifier');
  assert.equal(ouvertA(c, '2026-12-18', '19:00').etat, 'oui');
  assert.equal(ouvertA(c, '2026-12-18', '11:00').etat, 'non');
  assert.equal(ouvertA(c, '2026-12-19', '11:00').etat, 'oui');
  assert.equal(ouvertA(c, '2026-12-19', '08:30').etat, 'non');
  assert.equal(ouvertLe(c, '2026-12-14').etat, 'non');
  assert.equal(ouvertLe(c, '2026-12-19').etat, 'oui');
});

test("une fermeture exceptionnelle (dates précises) l'emporte sur les horaires habituels", () => {
  const l: Lieu = { ...lieu('bkk-grand-palace'), horaires: { ...lieu('bkk-grand-palace').horaires!, fermetures: [{ du: '2026-12-14', au: '2026-12-15', motif: 'cérémonie' }] } };
  assert.equal(ouvertA(l, '2026-12-14', '10:00').etat, 'non');
  assert.equal(ouvertLe(l, '2026-12-15').etat, 'non');
  assert.equal(ouvertA(l, '2026-12-16', '10:00').etat, 'oui');
});

// ---------- Fraîcheur ----------

test('fraîcheur de la fiche', () => {
  const l = lieu('bkk-wat-arun');
  assert.equal(fraicheurLieu(l, '2026-11-11'), "Vérifié aujourd'hui");
  assert.equal(fraicheurLieu(l, '2026-11-12'), 'Vérifié hier');
  assert.equal(fraicheurLieu(l, '2026-12-11'), 'Vérifié il y a 30 jours');
  assert.equal(fraicheurLieu({ ...l, verifieLe: '' }, '2026-11-11'), 'À vérifier');
});

// ---------- « Quoi faire, quand ? » ----------

const suivis: SuiviLieu[] = [{ lieuId: 'bkk-view-arun', souhait: 'prioritaire', favori: false, fait: false, note: '' }];

test('demande vide : tout Bangkok, les lieux souhaités en premier, jamais de filtre caché', () => {
  const r = filtrerLieux(base, demandeVide(), suivis, []);
  assert.equal(r.length, base.filter((l) => !estSurDemande(l)).length, 'toutes les fiches, sauf les boutiques de cannabis (sur demande)');
  assert.equal(r[0].lieu.id, 'bkk-view-arun');
  assert.equal(r[0].souhait, 'prioritaire');
});

test("filtre par catégorie, mots-clés, budget et durée ; les lieux sans prix ou sans durée connus ne sont pas écartés à tort", () => {
  const nourriture = filtrerLieux(base, { ...demandeVide(), categories: ['nourriture'] }, [], []).map((p) => p.lieu.id);
  assert.ok(nourriture.includes('bkk-view-arun') && nourriture.includes('bkk-yaowarat') && !nourriture.includes('bkk-wat-arun'));
  const mots = filtrerLieux(base, { ...demandeVide(), mots: 'vue wat arun' }, [], []).map((p) => p.lieu.id);
  assert.ok(mots.includes('bkk-view-arun') && !mots.includes('bkk-wat-arun'), 'tous les mots doivent correspondre');
  const budget = filtrerLieux(base, { ...demandeVide(), budgetMax: 250 }, [], []).map((p) => p.lieu.id);
  assert.ok(!budget.includes('bkk-grand-palace') && !budget.includes('bkk-wat-pho'));
  assert.ok(budget.includes('bkk-wat-arun') && budget.includes('bkk-view-arun'), 'prix inconnu = gardé, signalé à vérifier');
  const court = filtrerLieux(base, { ...demandeVide(), dureeMax: 30 }, [], []).map((p) => p.lieu.id);
  assert.ok(!court.includes('bkk-wat-arun'));
  assert.ok(court.includes('bkk-view-arun'));
});

test('jour et heure : un lieu fermé est signalé (ou masqué si demandé), le reste est trié ouvert d\'abord', () => {
  const lundiMatin = { ...demandeVide(), jour: '2026-12-14', debut: '10:00' };
  const tout = filtrerLieux(base, lundiMatin, [], []);
  const chatuchak = tout.find((p) => p.lieu.id === 'bkk-chatuchak')!;
  assert.equal(chatuchak.ouvert.etat, 'non');
  assert.ok(chatuchak.avertissements.some((a) => /Fermé à ce moment/.test(a)));
  assert.equal(tout.find((p) => p.lieu.id === 'bkk-grand-palace')!.ouvert.etat, 'oui');
  const ordre = tout.map((p) => p.ouvert.etat);
  assert.deepEqual(ordre, [...ordre].sort((a, b) => ({ oui: 0, 'a-verifier': 1, non: 2 })[a] - ({ oui: 0, 'a-verifier': 1, non: 2 })[b]));
  const ouverts = filtrerLieux(base, { ...lundiMatin, seulementOuverts: true }, [], []).map((p) => p.lieu.id);
  assert.ok(!ouverts.includes('bkk-chatuchak') && ouverts.includes('bkk-grand-palace') && ouverts.includes('bkk-octave'), 'à vérifier = gardé');
});

test('la période sert à vérifier l\'ouverture quand il n\'y a pas d\'heure précise', () => {
  const soir = filtrerLieux(base, { ...demandeVide(), jour: '2026-12-14', periode: 'soir' }, [], []);
  assert.equal(soir.find((p) => p.lieu.id === 'bkk-grand-palace')!.ouvert.etat, 'non'); // 19:00 : fermé
  assert.equal(soir.find((p) => p.lieu.id === 'bkk-khaosan')!.ouvert.etat, 'oui');
});

test("jamais de proposition qui empêche d'attraper un vol", () => {
  // Vol qui décolle le 14/12/2026 à 14:00 heure de Bangkok ; arrivée à l'aéroport conseillée 3 h avant
  const decollageMs = instantLocal('2026-12-14', '14:00', 'Asia/Bangkok');
  const vol = { numero: 'XX1', debutMs: decollageMs - 3 * 3600000, finMs: decollageMs + 2 * 3600000 };
  const demande = { ...demandeVide(), jour: '2026-12-14', debut: '09:30' };
  // Grand Palace : durée inconnue → on prend seulement l'heure de début ; Wat Arun dure jusqu'à 2 h → 11:30, dans la fenêtre [11:00, 14:00]
  const ids = filtrerLieux(base, demande, [], [vol]).map((p) => p.lieu.id);
  assert.ok(!ids.includes('bkk-wat-arun'), 'Wat Arun (09:30 + 2 h) empiète sur la fenêtre de l\'aéroport');
  assert.ok(ids.includes('bkk-grand-palace'));
  const apres = filtrerLieux(base, { ...demande, debut: '17:00' }, [], [vol]).map((p) => p.lieu.id);
  assert.ok(apres.includes('bkk-wat-arun'), "après l'atterrissage, plus de conflit");
});

test('tri par distance depuis le logement : le plus proche d\'abord, les lieux sans GPS à la fin', () => {
  const depuis = lieu('bkk-wat-pho').gps!;
  const r = filtrerLieux(base, { ...demandeVide(), depuis, tri: 'distance' }, [], []);
  // la fiche du massage de Wat Pho a la même position que le temple : à égalité, elles se suivent
  assert.deepEqual(r.slice(0, 2).map((p) => p.lieu.id).sort(), ['bkk-wat-pho', 'bkk-wat-pho-massage']);
  // les lieux voisins suivent, du plus proche au plus lointain (Wat Arun et ses fiches du festival partagent la même position)
  const proches = r.slice(0, 9).map((p) => p.lieu.id);
  for (const id of ['bkk-view-arun', 'bkk-grand-palace', 'bkk-wat-arun', 'bkk-museum-siam']) assert.ok(proches.includes(id), `${id} parmi les 9 plus proches de Wat Pho`);
  const km = r.slice(0, 9).map((p) => p.distanceKm ?? Infinity);
  assert.deepEqual(km, [...km].sort((a, b) => a - b), 'rangés du plus proche au plus lointain');
  // les fiches sans position (Supanniga Tha Tien, le tour des 4 îles…) sont toutes à la fin
  const sansPosition = r.filter((p) => p.distanceKm === null);
  assert.ok(sansPosition.length >= 2 && sansPosition.some((p) => p.lieu.id === 'bkk-supanniga-tha-tien'));
  assert.ok(r.slice(r.length - sansPosition.length).every((p) => p.distanceKm === null));
});

test('tri par prix : le moins cher d\'abord, prix inconnu à la fin', () => {
  const r = filtrerLieux(base, { ...demandeVide(), tri: 'prix' }, [], []);
  assert.equal(r[0].lieu.prix?.min, 0);
  assert.equal(r[r.length - 1].lieu.prix, null);
});

// ---------- Liens avec le planning ----------

const volBkk = (extra: Partial<Vol> = {}): Vol => ({
  id: 'v1',
  compagnie: '',
  numero: 'XX100',
  reference: '',
  depart: { code: 'BKK', ville: '', date: '2026-12-20', heure: '14:00', fuseau: 'Asia/Bangkok', terminal: '' },
  arrivee: { code: 'DXB', ville: '', date: '2026-12-20', heure: '18:00', fuseau: 'Asia/Dubai', terminal: '' },
  portee: 'international',
  passagers: '',
  pourMoi: true,
  statut: 'confirme',
  notes: '',
  ...extra,
});

const trajetVersAeroport: Trajet = {
  id: 't1',
  de: 'Hôtel',
  a: 'Aéroport',
  mode: '',
  date: '2026-12-20',
  heure: '',
  fuseau: 'Asia/Bangkok',
  dureeMin: 60,
  dureeEstimee: false,
  prixMin: null,
  prixMax: null,
  devise: '',
  source: '',
  consulteLe: '',
  volId: 'v1',
  lienVol: 'vers',
  logementId: '',
  notes: '',
};

const logementTest = (extra: Partial<Logement> = {}): Logement => ({
  id: 'l1',
  etapeId: 'e1',
  nom: 'Hôtel test',
  statut: 'reserve',
  lien: '',
  adresse: '',
  gps: { lat: 13.75, lng: 100.49 },
  arrivee: { date: '2026-12-16', heure: '' },
  depart: { date: '2026-12-20', heure: '' },
  reference: '',
  notes: '',
  ...extra,
});

test('fenêtre de vol : du trajet vers l\'aéroport (3 h + 1 h avant) à l\'atterrissage ; un vol annulé ou des autres ne bloque rien', () => {
  const d: Donnees = { ...donneesVides(), vols: [volBkk()], trajets: [trajetVersAeroport] };
  const [f] = fenetresVols(d);
  const decollage = instantLocal('2026-12-20', '14:00', 'Asia/Bangkok');
  assert.equal(f.debutMs, decollage - 4 * 3600000);
  assert.equal(f.finMs, instantLocal('2026-12-20', '18:00', 'Asia/Dubai'));
  assert.equal(fenetresVols({ ...d, trajets: [] })[0].debutMs, decollage - 3 * 3600000);
  assert.equal(fenetresVols({ ...d, vols: [volBkk({ statut: 'annule' })] }).length, 0);
  assert.equal(fenetresVols({ ...d, vols: [volBkk({ pourMoi: false })] }).length, 0);
});

test('point de départ : le logement où l\'on dort, avec ses coordonnées ; rien sans coordonnées', () => {
  const d: Donnees = { ...donneesVides(), logements: [logementTest()] };
  assert.equal(pointDeDepart(d, '2026-12-18')?.nom, 'Hôtel test');
  assert.equal(pointDeDepart(d, '2026-12-20')?.nom, 'Hôtel test', 'le jour du départ, on est encore là le matin');
  assert.equal(pointDeDepart(d, '2026-12-25'), null);
  assert.equal(pointDeDepart({ ...d, logements: [logementTest({ gps: null })] }, '2026-12-18'), null);
  const deux = { ...d, logements: [logementTest({ id: 'a', nom: 'Avant', depart: { date: '2026-12-18', heure: '' } }), logementTest({ id: 'b', nom: 'Après', arrivee: { date: '2026-12-18', heure: '' } })] };
  assert.equal(pointDeDepart(deux, '2026-12-18')?.nom, 'Après', 'le soir du changement, on dort dans le nouveau logement');
});

test('créneau depuis une fiche : statut idée, fuseau du lieu, durée de la fiche, aucun budget inventé', () => {
  const c = creneauDepuisLieu(lieu('bkk-wat-arun'), 'c1', '2027-03-10', 'matin', '', 'THB');
  assert.equal(c.titre, 'Wat Arun');
  assert.equal(c.lieuId, 'bkk-wat-arun');
  assert.equal(c.statut, 'idee');
  assert.equal(c.fuseau, 'Asia/Bangkok');
  assert.equal(c.dureeMin, 120);
  assert.equal(c.budgetEstime, null);
  assert.equal(c.devise, 'THB');
  const avecHeure = creneauDepuisLieu(lieu('bkk-wat-arun'), 'c2', '2027-03-10', '', '09:00', 'THB');
  assert.equal(avecHeure.dureeMin, null, 'avec une heure précise, pas de durée posée d\'office');
  assert.equal(creneauDepuisLieu(lieu('bkk-supanniga-tha-tien'), 'c3', '2027-03-10', 'soir', '', '').dureeMin, null);
});

test('alerte « lieu fermé » : seulement quand la fiche dit fermé, jamais sur un simple « à vérifier »', () => {
  const base1 = { ...creneauDepuisLieu(lieu('bkk-grand-palace'), 'c1', '2026-12-14', '', '17:00', 'THB'), statut: 'prevu' as const };
  const d: Donnees = { ...donneesVides(), creneaux: [base1] };
  const alertes = alertesLieux(d, base);
  assert.equal(alertes.length, 1);
  assert.match(alertes[0].message, /^Lieu fermé : « Grand Palace \(Wat Phra Kaew\) » est prévu à 17:00\. Selon la fiche : Fermé à 17:00/);
  assert.equal(alertes[0].id, 'c1');
  // ouvert à 10:00 : pas d'alerte
  assert.equal(alertesLieux({ ...d, creneaux: [{ ...base1, debut: '10:00' }] }, base).length, 0);
  // Wat Pho : horaires inconnus, pas d'alerte
  const pho = { ...creneauDepuisLieu(lieu('bkk-wat-pho'), 'c2', '2026-12-14', '', '23:00', 'THB'), statut: 'prevu' as const };
  assert.equal(alertesLieux({ ...d, creneaux: [pho] }, base).length, 0);
  // Chatuchak le lundi sans heure : fermé ce jour-là
  const chatu = { ...creneauDepuisLieu(lieu('bkk-chatuchak'), 'c3', '2026-12-14', 'matin', '', 'THB'), statut: 'prevu' as const };
  assert.match(alertesLieux({ ...d, creneaux: [chatu] }, base)[0].message, /Selon la fiche \(source secondaire\) : Fermé ce jour-là/);
  // créneau annulé ou fait : silence ; fiche absente : silence
  assert.equal(alertesLieux({ ...d, creneaux: [{ ...base1, statut: 'annule' }] }, base).length, 0);
  assert.equal(alertesLieux({ ...d, creneaux: [{ ...base1, statut: 'fait' }] }, base).length, 0);
  assert.equal(alertesLieux(d, []).length, 0);
});

test('zones proposées : seulement les étapes dont la base connaît le lieu', () => {
  const d: Donnees = {
    ...donneesVides(),
    etapes: [
      { id: 'e1', nom: 'Bangkok (centre)', pays: '', devise: 'THB', fuseau: 'Asia/Bangkok', debut: '2026-12-16', fin: '2026-12-19' },
      { id: 'e2', nom: 'Ville sans fiche', pays: '', devise: 'THB', fuseau: 'Asia/Bangkok', debut: '2026-12-19', fin: '2026-12-24' },
    ],
  };
  assert.deepEqual(zonesProposees(d, base, ''), ['Bangkok (centre)']);
  assert.deepEqual(zonesProposees(d, base, '2026-12-20'), []);
});

test("Abou Dabi : la mosquée a les horaires, la réservation et la tenue du site officiel ; Qasr Al Watan n'a ni horaire ni prix inventés", () => {
  const mosquee = base.find((l) => l.id === 'auh-grande-mosquee-sheikh-zayed');
  assert.ok(mosquee);
  assert.equal(mosquee.horaires?.source.officielle, true);
  assert.deepEqual(mosquee.horaires?.jours.vendredi, [{ ouvre: '09:00', ferme: '11:30' }, { ouvre: '14:30', ferme: '20:30' }]);
  assert.equal(mosquee.horaires?.derniereEntree, '20:00');
  assert.equal(mosquee.reservation?.necessaire, true);
  assert.equal(mosquee.prix, null); // aucun prix lu : jamais inventé
  const qasr = base.find((l) => l.id === 'auh-qasr-al-watan');
  assert.ok(qasr);
  assert.equal(qasr.horaires, null);
  assert.equal(qasr.prix, null);
  assert.equal(qasr.gps, null);
});

// ---------- Événements de décembre 2026 et endroits calmes (2 décembre) ----------

test('événements temporaires : fermés avant et après leurs dates, « à vérifier » quand la source ne donne pas l\'heure', () => {
  // marché festif de Madinat Jumeirah : du 04/12 au 27/12/2026, heure de fermeture non donnée (« till late »)
  const marche = lieu('dxb-marche-festif-madinat-jumeirah-2026');
  assert.equal(ouvertLe(marche, '2026-12-03').etat, 'non');
  assert.equal(ouvertLe(marche, '2026-12-04').etat, 'oui'); // vendredi : dès 12:00
  assert.equal(ouvertLe(marche, '2026-12-27').etat, 'oui');
  assert.equal(ouvertLe(marche, '2026-12-28').etat, 'non');
  // en semaine, il n'ouvre qu'à 15:00 : jamais proposé le matin ; la fermeture n'est pas inventée
  assert.equal(jourSemaineDe('2026-12-21'), 'lundi');
  assert.equal(ouvertA(marche, '2026-12-21', '10:00').etat, 'non');
  assert.match(ouvertA(marche, '2026-12-21', '10:00').detail, /ouvert dès 15:00/);
  assert.equal(ouvertA(marche, '2026-12-21', '19:00').etat, 'oui');
  assert.match(ouvertA(marche, '2026-12-21', '19:00').detail, /heure de fermeture non précisée/);
  assert.equal(ouvertA(marche, '2026-12-25', '13:00').etat, 'oui'); // vendredi 25/12 : dès midi
  assert.ok(marche.horaires && Object.values(marche.horaires.jours).every((plages) => Array.isArray(plages) && plages.every((p) => p.ferme === '')));
  assert.equal(marche.prix?.max, 0);
  assert.equal(marche.prix?.source.officielle, true);
  assert.match(marche.horaires?.note ?? '', /15:00.*till late/);
  // festival de shopping : 04/12/2026 au 17/01/2027, aucune heure ni position inventée
  const dsf = lieu('dxb-dubai-shopping-festival-2026');
  assert.equal(ouvertLe(dsf, '2026-12-03').etat, 'non');
  assert.equal(ouvertLe(dsf, '2026-12-20').etat, 'a-verifier');
  assert.equal(ouvertLe(dsf, '2027-01-17').etat, 'a-verifier');
  assert.equal(ouvertLe(dsf, '2027-01-18').etat, 'non');
  assert.equal(dsf.gps, null);
  assert.equal(dsf.prix, null);
  // marché de Noël de One Bangkok : du 01/12 au 25/12/2026
  const noel = lieu('bkk-marche-de-noel-one-bangkok-2026');
  assert.equal(ouvertLe(noel, '2026-11-30').etat, 'non');
  assert.equal(ouvertLe(noel, '2026-12-25').etat, 'a-verifier');
  assert.equal(ouvertLe(noel, '2026-12-26').etat, 'non');
});

test("Jazz in the Park (One Bangkok) : jeudi au dimanche de 18:00 à 22:00, du 19/11 au 13/12/2026 seulement", () => {
  const jazz = lieu('bkk-jazz-in-the-park-one-bangkok-2026');
  assert.equal(jourSemaineDe('2026-12-06'), 'dimanche');
  assert.equal(ouvertA(jazz, '2026-12-06', '19:00').etat, 'oui');
  assert.equal(ouvertA(jazz, '2026-12-06', '22:30').etat, 'non'); // le concert est fini
  assert.equal(ouvertA(jazz, '2026-12-09', '19:00').etat, 'non'); // mercredi : pas de concert
  assert.equal(ouvertA(jazz, '2026-12-13', '20:00').etat, 'oui'); // dernier dimanche
  assert.equal(ouvertA(jazz, '2026-12-14', '20:00').etat, 'non');
  assert.equal(ouvertA(jazz, '2026-11-18', '20:00').etat, 'non');
});

test('Wafi City : activités gratuites, livret Père Noël en option (prix par livret, pas par personne), du 06/12 au 24/12/2026', () => {
  const wafi = lieu('dxb-wafi-festive-memories-2026');
  assert.equal(ouvertA(wafi, '2026-12-21', '10:00').etat, 'oui');
  assert.equal(ouvertA(wafi, '2026-12-21', '22:00').etat, 'non');
  assert.equal(ouvertLe(wafi, '2026-12-25').etat, 'non');
  assert.equal(ouvertLe(wafi, '2026-12-05').etat, 'non');
  assert.equal(wafi.prix?.max, 0, 'rien à payer pour les activités gratuites');
  assert.match(wafi.prix?.note ?? '', /100 AED \(85 AED/);
  assert.equal(wafi.reservation?.necessaire, false);
  assert.equal(wafi.prix?.source.officielle, true);
});

test("Abou Dabi : aucune journée prévue, donc seulement la mosquée, le palais et les quatre parcs de l'île de Yas pour les enfants, sans prix ni horaire inventés", () => {
  const abudhabi = base.filter((l) => l.zone === 'Abou Dabi').map((l) => l.id);
  assert.deepEqual(abudhabi, ['auh-grande-mosquee-sheikh-zayed', 'auh-qasr-al-watan', 'auh-ferrari-world', 'auh-warner-bros-world', 'auh-yas-waterworld', 'auh-seaworld-abu-dhabi']);
  for (const id of ['auh-ferrari-world', 'auh-warner-bros-world', 'auh-yas-waterworld', 'auh-seaworld-abu-dhabi']) {
    const l = lieu(id);
    assert.ok(aCategorie(l, 'famille'), id);
    assert.equal(l.prix, null, `${id} : aucun prix lisible sur la page officielle`);
    assert.equal(l.horaires, null, `${id} : aucun horaire sur la page officielle`);
    assert.equal(l.reservation?.source.officielle, true, id);
    assert.match(l.notes, /Pas de journée prévue à Abou Dabi/);
  }
  // SeaWorld : « 375 » sans devise et un supplément de changement de date sans devise : jamais présentés comme des euros ou des dirhams
  assert.match(lieu('auh-seaworld-abu-dhabi').notes, /375/);
  assert.match(lieu('auh-seaworld-abu-dhabi').public?.texte ?? '', /3 à 11 ans/);
  assert.equal(lieu('auh-yas-waterworld').tenue?.texte.includes('Maillot'), true);
  // les fiches ajoutées puis retirées le 02/12 n'existent plus
  for (const id of ['auh-guggenheim-abu-dhabi', 'auh-abrahamic-family-house', 'auh-louvre-abu-dhabi', 'auh-jubail-mangrove-park']) assert.ok(!base.some((l) => l.id === id), id);
});

test("Ras Al Khor : les deux sources divergent sur la fin de semaine, ces jours restent « à vérifier » ; l'entrée est gratuite", () => {
  const r = lieu('dxb-ras-al-khor-flamants');
  // 2026-12-21 est un lundi, 2026-12-25 un vendredi, 2026-12-26 un samedi, 2026-12-27 un dimanche
  assert.equal(ouvertA(r, '2026-12-21', '09:00').etat, 'oui');
  assert.equal(ouvertA(r, '2026-12-21', '18:00').etat, 'non');
  for (const jour of ['2026-12-25', '2026-12-26', '2026-12-27']) assert.equal(ouvertA(r, jour, '09:00').etat, 'a-verifier', jour);
  assert.equal(r.prix?.max, 0);
  assert.equal(r.reservation?.necessaire, false);
  assert.match(r.notes, /Mangrove Hide/);
});

test("bibliothèques : Neilson Hays suit son site officiel (fermée le lundi), la William Warren n'a aucun horaire (source de 2013)", () => {
  const nh = lieu('bkk-neilson-hays-library');
  assert.equal(ouvertA(nh, '2026-12-08', '10:00').etat, 'oui'); // mardi
  assert.equal(ouvertA(nh, '2026-12-07', '10:00').etat, 'non'); // lundi
  assert.equal(ouvertA(nh, '2026-12-08', '17:30').etat, 'non'); // le site officiel dit 17:00, pas les 18:00 de la presse
  assert.equal(nh.horaires?.source.officielle, true);
  assert.match(nh.horaires?.note ?? '', /se contredisent/);
  const ww = lieu('bkk-william-warren-library');
  assert.equal(ww.horaires, null);
  assert.match(ww.notes, /SOURCE ANCIENNE \(2013\)/);
});

test("fiches du 02/12/2026 : sans guide ni blog présenté comme officiel, et aucun prix de blog sans le dire", () => {
  const du2 = base.filter((l) => l.verifieLe === '2026-12-02');
  assert.ok(du2.length >= 70, `${du2.length} fiches ajoutées le 02/12`);
  for (const l of du2) {
    assert.equal(l.lienOfficiel === '' || /^https:\/\//.test(l.lienOfficiel), true);
    for (const s of [l.prix?.source, l.horaires?.source, l.duree?.source, l.public?.source, l.reservation?.source]) {
      if (s?.officielle) assert.ok(!/blog|guide|presse|Time Out|Gulf News|Khaleej|National Geographic|Platinum|Nomado|Travelguidestip|PattayaTalk|Backpacking|Wanderlust/i.test(s.libelle), `${l.nom} : source « officielle » ${s.libelle}`);
    }
    // une source de presse ou de blog ne donne jamais un horaire avec une heure inventée : toute plage vient d'une source qui la cite
    if (l.horaires && Object.keys(l.horaires.jours).length > 0) assert.ok(l.horaires.note.length > 20, `${l.nom} : les horaires sont expliqués`);
  }
});

test('horaires sans heure de fermeture : acceptés quand la source ne la donne pas, jamais sans heure d\'ouverture', () => {
  const fiche = (plage: unknown) => ({
    format: 'on-fait-quoi-lieux', version: 1,
    lieux: [{
      id: 'x-test', nom: 'Marché test', zone: 'Ville', fuseau: 'Asia/Dubai', categories: ['marches'],
      horaires: { nature: 'ouverture', jours: { lundi: [plage] }, fermetures: [], derniereEntree: '', note: '', source: { lien: 'https://exemple.test/page', libelle: 'Page de test', consulteLe: '2026-12-01', officielle: false } },
    }],
  });
  assert.equal(validerFichierLieux(fiche({ ouvre: '15:00', ferme: '' })).ok, true);
  assert.equal(validerFichierLieux(fiche({ ouvre: '15:00' })).ok, true);
  assert.equal(validerFichierLieux(fiche({ ouvre: '', ferme: '18:00' })).ok, false);
  assert.equal(validerFichierLieux(fiche({ ouvre: '15:00', ferme: '15:00' })).ok, false);
  assert.equal(validerFichierLieux(fiche({ ouvre: '15:00', ferme: '25:00' })).ok, false);
  const r = validerFichierLieux(fiche({ ouvre: '15:00', ferme: '' }));
  if (r.ok) {
    const l = r.lieux[0];
    assert.ok(l);
    assert.equal(ouvertA(l, '2026-12-21', '14:00').etat, 'non'); // lundi avant 15:00
    assert.equal(ouvertA(l, '2026-12-21', '23:30').etat, 'oui');
    assert.equal(ouvertLe(l, '2026-12-21').detail, 'dès 15:00');
  }
});

test('suggestions à Dubaï fin décembre 2026 : le marché festif et Wafi City selon leurs dates et leurs heures, le festival de shopping jusqu\'au 17/01', () => {
  const d: Donnees = { ...donneesVides(), etapes: [{ id: 'dubai', nom: 'Dubaï', pays: 'Émirats arabes unis', devise: 'AED', fuseau: 'Asia/Dubai', debut: '2026-12-20', fin: '2026-12-29' }] };
  const ids = (jour: string, periode: 'matin' | 'apres-midi'): string[] => classerSuggestions(d, base, jour, periode).map((x) => x.lieu.id);
  // mardi 22/12 l'après-midi : le marché ouvre à 15:00, Wafi City est ouvert, le festival est en cours
  const aprem = ids('2026-12-22', 'apres-midi');
  for (const id of ['dxb-marche-festif-madinat-jumeirah-2026', 'dxb-wafi-festive-memories-2026', 'dxb-dubai-shopping-festival-2026']) assert.ok(aprem.includes(id), `${id} manque l'après-midi du 22/12`);
  // lundi 21/12 le matin : le marché n'ouvre qu'à 15:00, il n'est pas proposé
  const matin = ids('2026-12-21', 'matin');
  assert.ok(!matin.includes('dxb-marche-festif-madinat-jumeirah-2026'));
  assert.ok(matin.includes('dxb-wafi-festive-memories-2026'));
  // lundi 28/12 : le marché (fini le 27) et Wafi (fini le 24) ne sont plus proposés, le festival oui
  const apres = ids('2026-12-28', 'apres-midi');
  assert.ok(!apres.includes('dxb-marche-festif-madinat-jumeirah-2026'));
  assert.ok(!apres.includes('dxb-wafi-festive-memories-2026'));
  assert.ok(apres.includes('dxb-dubai-shopping-festival-2026'));
});

test('envies précises sur la vraie base : rooftops à Bangkok, plages sans parc aquatique, balades et visites partout', () => {
  const de = (type: string) => base.filter((l) => correspondAuType(l, type));
  const zones = (type: string) => new Set(de(type).map((l) => l.zone));
  assert.deepEqual([...zones('rooftop')], ['Bangkok']);
  assert.ok(de('rooftop').length >= 4);
  assert.ok(de('bar').some((l) => l.id === 'bkk-sky-bar-lebua'));
  // une plage n'est pas un parc aquatique, même au bord de la mer
  assert.ok(!de('plage').some((l) => l.id === 'dxb-aquaventure' || l.id === 'dxb-wild-wadi'));
  assert.ok(de('plage').some((l) => l.id === 'pat-jomtien-beach') && de('plage').some((l) => l.id === 'krb-railay-beach'));
  // balades, visites, points de vue : au moins quelques idées dans chaque ville du voyage
  for (const type of ['balade', 'visite', 'vue']) for (const zone of ['Bangkok', 'Dubaï', 'Pattaya', 'Krabi']) assert.ok(de(type).filter((l) => l.zone === zone).length >= 2, `${type} à ${zone}`);
  // les bibliothèques ne sont pas des spas
  assert.ok(!de('detente').some((l) => /library|bibliotheque/.test(l.id)));
  // chaque type a une réponse dans la base, sinon il ne serait pas proposé
  for (const t of TYPES_ENVIE) assert.ok(de(t.id).length >= 3, `${t.id} : ${de(t.id).length} lieux`);
});

test('envies précises à Dubaï : un type choisi à midi ou le soir sort des repas, un filtre « extérieur » écarte les lieux couverts', () => {
  const d: Donnees = { ...donneesVides(), etapes: [{ id: 'dubai', nom: 'Dubaï', pays: 'Émirats arabes unis', devise: 'AED', fuseau: 'Asia/Dubai', debut: '2026-12-20', fin: '2026-12-29' }] };
  const balades = classerSuggestions(d, base, '2026-12-22', 'apres-midi', { types: ['balade'] });
  assert.ok(balades.length >= 5 && balades.every((x) => correspondAuType(x.lieu, 'balade')));
  const dehors = classerSuggestions(d, base, '2026-12-22', 'apres-midi', { types: ['balade'], interieur: 'exterieur' });
  assert.ok(dehors.every((x) => x.lieu.interieur !== 'interieur'));
  const gratuites = classerSuggestions(d, base, '2026-12-22', 'apres-midi', { gratuit: true });
  assert.ok(gratuites.length > 0 && gratuites.every((x) => x.lieu.prix?.max === 0));
});

test("Museum Siam et Underwater World : prix et horaires lus sur les pages du lieu ; SEA LIFE et Madame Tussauds : les tarifs affichés sont réservés aux résidents, donc aucun prix retenu", () => {
  const siam = lieu('bkk-museum-siam');
  assert.equal(siam.prix?.min, 100);
  assert.equal(siam.prix?.source.officielle, true);
  // gratuit avant 15 ans et à partir de 60 ans (page officielle)
  assert.deepEqual(siam.prix?.tarifs?.map((t) => [t.ageMin, t.ageMax, t.min]), [[null, 14, 0], [60, null, 0]]);
  assert.equal(ouvertLe(siam, '2027-03-01').etat, 'non'); // lundi : fermé
  assert.equal(ouvertA(siam, '2027-03-02', '10:30').etat, 'oui'); // mardi
  const uw = lieu('pat-underwater-world');
  assert.equal(uw.prix?.min, 550);
  assert.equal(uw.horaires?.derniereEntree, '17:30');
  assert.equal(lieu('bkk-sea-life-ocean-world').prix, null);
  assert.equal(lieu('bkk-madame-tussauds').prix, null);
  assert.ok(faitsAVerifier(lieu('bkk-sea-life-ocean-world')).includes('prix'));
  assert.equal(lieu('bkk-madame-tussauds').horaires?.derniereEntree, '19:00');
});


test('Hong Sieng Kong (Talat Noi) : café-restaurant ouvert du mardi au dimanche de 10 h à 20 h, fermé le lundi ; la divergence avec l\'article de 2021 est dite, aucun prix inventé', () => {
  const l = lieu('bkk-hong-sieng-kong');
  assert.match(l.nom, /ฮงเซียงกง/, 'le nom thaï est dans la fiche (et cherchable)');
  assert.ok(correspondAuxMots(l, 'ฮงเซียงกง'));
  assert.ok(correspondAuxMots(l, 'hong sieng'));
  assert.deepEqual(l.categories, ['nourriture']);
  assert.equal(l.prix, null);
  assert.equal(l.horaires?.jours.lundi, 'ferme');
  assert.deepEqual(l.horaires?.jours.samedi, [{ ouvre: '10:00', ferme: '20:00' }]);
  assert.equal(ouvertA(l, '2026-12-08', '19:00').etat, 'oui', 'mardi 19 h');
  assert.equal(ouvertA(l, '2026-12-08', '21:00').etat, 'non');
  assert.equal(ouvertLe(l, '2026-12-07').etat, 'non', 'lundi fermé');
  assert.match(l.horaires!.note, /2021/);
  assert.equal(l.horaires?.source.officielle, false);
  assert.equal(l.gps?.source.officielle, false);
  assert.ok(l.gps && Math.abs(l.gps.lat - 13.7347) < 0.001 && Math.abs(l.gps.lng - 100.5116) < 0.001);
  assert.ok(lieuxDeLaZone([l], 'Bangkok (centre)').length === 1);
});
