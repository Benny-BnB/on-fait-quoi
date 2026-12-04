import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PHRASES } from './phrases.ts';
import { CODE_VOIX, VITESSE_LENTE, VITESSE_NORMALE, choisirVoix, etatVoix, texteAPrononcer } from './voix.ts';

const voix = (lang: string, name = lang) => ({ lang, name });

test('la voix du pays demandé passe avant une autre voix de la même langue', () => {
  const liste = [voix('ar-AE'), voix('th-TH'), voix('ar-SA'), voix('fr-FR')];
  assert.equal(choisirVoix(liste, 'ar')?.lang, 'ar-SA');
  assert.equal(choisirVoix(liste, 'th')?.lang, 'th-TH');
});

test('à défaut du pays demandé, une autre voix de la même langue convient', () => {
  assert.equal(choisirVoix([voix('fr-FR'), voix('ar-AE')], 'ar')?.lang, 'ar-AE');
});

test('certains téléphones écrivent « th_TH » avec un tiret bas : la voix est quand même reconnue', () => {
  assert.equal(choisirVoix([voix('th_TH')], 'th')?.lang, 'th_TH');
});

test("aucune voix de la langue : rien n'est choisi, et le thaï n'est pas confondu avec une autre langue", () => {
  assert.equal(choisirVoix([voix('fr-FR'), voix('en-US'), voix('tr-TR')], 'th'), null);
  assert.equal(choisirVoix([], 'ar'), null);
});

test("l'état des voix : inconnu quand la liste est vide, absent quand elle ne contient pas la langue", () => {
  assert.equal(etatVoix([], 'th'), 'inconnue');
  assert.equal(etatVoix([voix('fr-FR')], 'th'), 'absente');
  assert.equal(etatVoix([voix('fr-FR'), voix('th-TH')], 'th'), 'ok');
});

test('le texte lu est celui de la phrase, sans les points de suspension « à compléter »', () => {
  const svp = PHRASES.find((p) => p.id === 'svp')!;
  assert.equal(texteAPrononcer(svp, 'th'), 'ขอ หน่อย');
  const merci = PHRASES.find((p) => p.id === 'merci')!;
  assert.equal(texteAPrononcer(merci, 'th'), merci.th.local);
  assert.equal(texteAPrononcer(merci, 'ar'), merci.ar.local);
});

test("aucune phrase ne devient vide à la lecture, et les codes de langue sont ceux des deux langues de l'app", () => {
  for (const p of PHRASES) {
    for (const l of ['th', 'ar'] as const) assert.notEqual(texteAPrononcer(p, l), '', `${p.id} ${l}`);
  }
  assert.deepEqual(CODE_VOIX, { th: 'th-TH', ar: 'ar-SA' });
  assert.ok(VITESSE_LENTE < VITESSE_NORMALE && VITESSE_LENTE > 0.1);
});
