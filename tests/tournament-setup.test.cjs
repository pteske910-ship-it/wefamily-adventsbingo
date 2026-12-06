const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Punktevergabe ist Teil der Grundeinrichtung und gilt global', () => {
  const setupStart = html.indexOf('<section id="settings"');
  const advancedStart = html.indexOf('<details class="card">', setupStart);
  const scoringStart = html.indexOf('id="scoringMode"', setupStart);
  const roundList = html.indexOf('id="roundList"', setupStart);
  assert.ok(setupStart >= 0 && advancedStart > setupStart);
  assert.ok(scoringStart > setupStart && scoringStart < advancedStart,
    'Wertungssystem muss außerhalb der optionalen Feineinstellungen liegen');
  assert.ok(roundList > advancedStart,
    'Einzelne Runden müssen optional und separat bleiben');
  assert.match(html, /Punktevergabe für das ganze Turnier/);
  assert.match(html, /Du musst keine Runde einzeln öffnen/);
});

test('Turnier-Grundeinstellung übernimmt den Modus auf alle Runden', () => {
  const start = html.indexOf('function applyTournamentSetup()');
  assert.ok(start >= 0);
  const end = html.indexOf('\nfunction applyRoundCount()', start);
  const source = html.slice(start, end);
  assert.match(source, /Array\.from\(\{length:count\}/);
  assert.match(source, /mode,n\:i\+1/);
  assert.match(source, /db\.results/);
  assert.match(source, /db\.roomStats/);
});

test('Ergebniserfassung zeigt Bingo-Nummer und automatisch berechnete Punkte', () => {
  assert.match(html, /function updateNextBingoNumber\(\)[\s\S]*?resolveBingoPoints\(round,number,db\.scoring\)/);
  assert.match(html, /Bingo Nr\. "\+number\+" · "\+points\+" Punkte/);
  assert.match(html, /function saveModePoints\(\)[\s\S]*?updateNextBingoNumber\(\)/);
});
