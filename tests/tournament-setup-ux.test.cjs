const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Turniereinrichtung führt in drei Schritten durch Vorlage, Punkte und Übersicht', () => {
  assert.match(html, /data-setup-step="1"/);
  assert.match(html, /data-setup-step="2"/);
  assert.match(html, /data-setup-step="3"/);
  assert.match(html, /id="setupPreset"/);
  assert.match(html, /id="setupDefaultMode"/);
  assert.match(html, /function showSetupStep\(step\)/);
  assert.match(html, /function applyTournamentSetup\(\)/);
});

test('Rundenanzahl wird nicht bei der Einrichtung abgefragt; Modi haben zentrale Punktwerte', () => {
  const settings = html.slice(html.indexOf('<section id="settings"'), html.indexOf('<div class="card hidden" id="registrationAdminCard"'));
  assert.doesNotMatch(settings, /setupRoundCount|scoringMode|placementPoints/);
  assert.match(settings, /id="normalPoints"/);
  assert.match(settings, /id="powerPoints"/);
  assert.match(settings, /id="blackoutPoints"/);
  assert.match(settings, /Punkte je Bingo-Modus/);
  assert.match(settings, /Optionale Feineinstellungen/);
});

test('Neue Runden können während des Spieltags hinzugefügt werden', () => {
  assert.match(html, /id="nextRoundMode"/);
  assert.match(html, /onclick="addRoundFromResults\(\)"/);
  assert.match(html, /function addRoundFromResults\(\)/);
  assert.match(html, /function completeRound\(\)[\s\S]*?db\.rounds\.push\(next\)/);
});
