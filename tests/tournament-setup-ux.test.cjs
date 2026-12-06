const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Turnier-Grundeinrichtung ist auf wenige zentrale Angaben reduziert', () => {
  assert.match(html, /id="setupRoundCount"/);
  assert.match(html, /id="setupDefaultMode"/);
  assert.match(html, /onclick="applyTournamentSetup\(\)"/);
  assert.match(html, /Turnier übernehmen/);
  assert.match(html, /function applyTournamentSetup\(\)/);
});

test('Punktevergabe ist zentral sichtbar und nur einzelne Runden sind optional', () => {
  const settings = html.slice(html.indexOf('<section id="settings"'), html.indexOf('<div class="card hidden" id="registrationAdminCard"'));
  assert.ok(settings.indexOf('id="scoringMode"') < settings.indexOf('<details class="card">'));
  assert.match(settings, /<summary><strong>Optionale Feineinstellungen/);
  assert.match(settings, /id="roundList"/);
});

test('Die einfache Einrichtung erhält vorhandene Ergebnisse und verhindert unzulässiges Kürzen', () => {
  const fn = html.slice(html.indexOf('function applyTournamentSetup()'), html.indexOf('function applyRoundCount()'));
  assert.match(fn, /maxUsed/);
  assert.match(fn, /count<maxUsed/);
  assert.match(fn, /db\.rounds=Array\.from/);
  assert.match(fn, /mode,note:old\[i\]\?\.note/);
  assert.match(fn, /persist\(\)/);
});
