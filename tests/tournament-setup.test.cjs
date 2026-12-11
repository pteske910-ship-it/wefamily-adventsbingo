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


test('Turnierassistent zeigt Wiederholungsregeln und eine Runden-Vorschau', () => {
  assert.match(html, /id="roundRulesList"/);
  assert.match(html, /id="roundSchedulePreview"/);
  assert.match(html, /Jede 6\. Runde Blackout/);
  assert.match(html, /function addRoundRule\(\)/);
  assert.match(html, /function renderRoundSchedulePreview\(\)/);
});

test('Automatische Rundenregeln bestimmen den Modus nach der Rundennummer', () => {
  const start = html.indexOf('function roundRuleMode(');
  const end = html.indexOf('\nfunction renderRoundRules()', start);
  assert.ok(start >= 0 && end > start, 'roundRuleMode muss vorhanden sein');
  const sandbox = { db: { scoring: {
    defaultMode: 'Normal',
    roundRules: [{ every: 6, mode: 'Blackout' }, { every: 4, mode: 'Power-up' }]
  } } };
  require('node:vm').runInNewContext(html.slice(start, end) + '\nthis.getMode=roundRuleMode;', sandbox);
  assert.equal(sandbox.getMode(1), 'Normal');
  assert.equal(sandbox.getMode(4), 'Power-up');
  assert.equal(sandbox.getMode(6), 'Blackout');
  assert.equal(sandbox.getMode(8), 'Power-up');
  assert.equal(sandbox.getMode(12), 'Power-up', 'Bei Überschneidungen gilt die zuletzt angelegte Regel');
});

test('Neue lokale Turniere starten ohne künstliche 25-Runden-Vorgabe', () => {
  assert.match(html, /const defaultRounds=\[\{n:1,mode:"Normal",note:""\}\]/);
  assert.doesNotMatch(html, /Array\.from\(\{length:25\}/);
});

test('Bereits gespielte Runden bleiben beim Übernehmen der Rundenregeln unverändert', () => {
  const start = html.indexOf('function applyTournamentSetup()');
  const end = html.indexOf('\nfunction addRoundFromResults()', start);
  const source = html.slice(start, end);
  assert.match(source, /new Set\(db\.results\.map\(result=>Number\(result\.round\)\)\)/);
  assert.match(source, /if\(!playedRounds\.has\(Number\(round\.n\)\)\)/);
  assert.match(source, /round\.mode=roundRuleMode/);
});


test('Advent preset and new events include the recurring Blackout rule', () => {
  assert.match(html, /roundRules:\[\{every:6,mode:"Blackout"\}\]/);
  assert.match(html, /if\(!Array\.isArray\(db\.scoring\.roundRules\)\|\|!db\.scoring\.roundRules\.length\)db\.scoring\.roundRules=\[\{every:6,mode:"Blackout"\}\]/);
  assert.match(html, /settings=\{scoring:\{\.\.\.scoring\}/);
});

test('Schedule preview clearly separates upcoming rounds from editable saved rounds', () => {
  const start = html.indexOf('function renderRoundSchedulePreview()');
  const end = html.indexOf('\nfunction applySetupPreset', start);
  const source = html.slice(start, end);
  assert.match(source, /validRules/);
  assert.match(source, /Automatische Vorschau · nächste 12 Rundennummern/);
  assert.match(source, /Vorhandene Runden direkt bearbeiten/);
  assert.match(source, /setRound\(/);
});
