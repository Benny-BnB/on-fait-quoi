// Tests du réseau : Wi-Fi seulement. Aucune donnée réelle.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionAutorisee, automatiqueAutorise, ecrireWifiSeulement, etatReseau, legerAutorise, lireWifiSeulement } from './reseau.ts';

test('le réseau se lit sur la connexion du navigateur ; sans information (iPhone), il est « inconnu »', () => {
  assert.equal(etatReseau(false, { type: 'wifi' }), 'hors-ligne');
  assert.equal(etatReseau(true, { type: 'wifi' }), 'wifi');
  assert.equal(etatReseau(true, { type: 'ethernet' }), 'wifi');
  assert.equal(etatReseau(true, { type: 'cellular' }), 'mobile');
  assert.equal(etatReseau(true, undefined), 'inconnu');
  assert.equal(etatReseau(true, {}), 'inconnu');
});

test('une action demandée (envoyer, chercher une mise à jour) : Wi-Fi sûr = oui, données mobiles = non, inconnu = seulement après confirmation', () => {
  assert.equal(actionAutorisee('hors-ligne', true, true).ok, false);
  assert.equal(actionAutorisee('wifi', true, false).ok, true);
  const mobile = actionAutorisee('mobile', true, true);
  assert.equal(mobile.ok, false, 'même confirmée, une connexion mobile connue reste refusée');
  assert.match(mobile.raison, /données mobiles/);
  const inconnu = actionAutorisee('inconnu', true, false);
  assert.equal(inconnu.ok, false);
  assert.equal(inconnu.demanderConfirmation, true);
  assert.equal(actionAutorisee('inconnu', true, true).ok, true);
  // restriction levée : tout passe, sauf sans connexion
  assert.equal(actionAutorisee('mobile', false, false).ok, true);
  assert.equal(actionAutorisee('hors-ligne', false, false).ok, false);
});

test('ce que l\'app fait toute seule : seulement avec un Wi-Fi certain, ou si la restriction est levée', () => {
  assert.equal(automatiqueAutorise('wifi', true), true);
  assert.equal(automatiqueAutorise('inconnu', true), false, 'iPhone : jamais toute seule');
  assert.equal(automatiqueAutorise('mobile', true), false);
  assert.equal(automatiqueAutorise('inconnu', false), true);
  assert.equal(automatiqueAutorise('hors-ligne', false), false);
});

test('une mise à jour légère (le taux de change) se fait partout sauf hors ligne, même quand le téléphone ne dit pas son réseau', () => {
  assert.equal(legerAutorise('wifi'), true);
  assert.equal(legerAutorise('mobile'), true);
  assert.equal(legerAutorise('inconnu'), true);
  assert.equal(legerAutorise('hors-ligne'), false);
});

test('par défaut (forfait 5G illimité) rien n\'est limité au Wi-Fi ; la limite est un choix retenu sur ce téléphone', () => {
  const memoire = new Map<string, string>();
  const g = globalThis as unknown as { window?: unknown };
  const avant = g.window;
  g.window = { localStorage: { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v) } };
  try {
    assert.equal(lireWifiSeulement(), false, 'rien de choisi : pas de limite');
    ecrireWifiSeulement(true);
    assert.equal(lireWifiSeulement(), true);
    ecrireWifiSeulement(false);
    assert.equal(lireWifiSeulement(), false);
    // sans limite, l'app agit partout où il y a du réseau, même quand le téléphone ne dit pas lequel (iPhone)
    assert.equal(automatiqueAutorise('inconnu', lireWifiSeulement()), true);
    assert.equal(actionAutorisee('mobile', lireWifiSeulement(), false).ok, true);
  } finally {
    g.window = avant;
  }
});
