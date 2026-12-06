const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Punktevergabe ist zentral je Bingo-Modus konfigurierbar', () => {
  const setupStart = html.indexOf('<section id="settings"');
  const advancedStart = html.indexOf('<details class="card">', setupStart);
  assert.ok(setupStart >= 0 && advancedStart > setupStart);
  for (const id of ['normalPoints', 'powerPoints', 'blackoutPoints']) {
    const position = html.indexOf('id="' + id + '"', setupStart);
    assert.ok(position > setupStart && position < advancedStart, id + ' muss in der Grundeinrichtung stehen');
  }
  assert.match(html, /Punkte je Bingo-Modus/);
  assert.match(html, /keine Zusatzpunkte für Supersterne/);
});

test('Grundeinstellungen ändern nur Standardmodus und Punkte, nicht bestehende Runden', () => {
  const start = html.indexOf('function applyTournamentSetup()');
  const end = html.indexOf('\nfunction addRoundFromResults()', start);
  const source = html.slice(start, end);
  assert.match(source, /db\.scoring\.defaultMode/);
  assert.match(source, /saveModePoints\(\)/);
  assert.doesNotMatch(source, /db\.rounds\s*=/);
  assert.doesNotMatch(source, /db\.results\s*=/);
});

test('Ergebniserfassung berechnet Punkte ausschließlich anhand des Rundenmodus', () => {
  assert.match(html, /function resolveBingoPoints\(round,bingoNo,scoring\)[\s\S]*?round\?\.mode==="Blackout"/);
  assert.doesNotMatch(html, /scoring\.mode==="place"/);
  assert.match(html, /function saveModePoints\(\)[\s\S]*?updateNextBingoNumber\(\)/);
});
