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

test('Punktevergabe und Einzelrunden sind standardmäßig in erweiterten Details verborgen', () => {
  assert.match(html, /<details class="card">[\s\S]*?Erweiterte Einstellungen[\s\S]*?Punktevergabe/);
  assert.match(html, /<summary><strong>Einzelne Runden anpassen<\/strong>/);
  assert.match(html, /id="roundList"/);
});

test('Die einfache Einrichtung erhält vorhandene Ergebnisse und verhindert unzulässiges Kürzen', () => {
  const fn = html.slice(html.indexOf('function applyTournamentSetup()'), html.indexOf('function applyRoundCount()'));
  assert.match(fn, /maxUsed/);
  assert.match(fn, /count<maxUsed/);
  assert.match(fn, /db\.rounds=Array\.from/);
  assert.match(fn, /mode,note:old\[i\]\?\.note/);
  assert.match(fn, /persist\(\)/);
});
