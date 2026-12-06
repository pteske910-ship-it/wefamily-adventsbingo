const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Startseite bietet eine sichtbare Funktion zum Erstellen eines neuen Bingos', () => {
  assert.match(html, /onclick="showNewBingoForm\(\)">＋ Neues Bingo erstellen/);
  assert.match(html, /id="newBingoTitle"/);
  assert.match(html, /id="createNewBingoButton"/);
  assert.match(html, /id="newBingoStatus"/);
});

test('Neues Bingo erhält eine eigene Event-ID und startet mit leerem Spielstand', () => {
  const start = html.indexOf('async function createNewBingoEvent()');
  const end = html.indexOf('\nasync function loadManagerEvents()', start);
  assert.ok(start >= 0 && end > start);
  const source = html.slice(start, end);
  assert.match(source, /from\("events"\)\.insert/);
  assert.match(source, /event_type:"bingo"/);
  assert.match(source, /status:"draft"/);
  assert.match(source, /created_by:userData\.user\.id/);
  assert.match(source, /legacy_data=\{original:\{presence:\{\},attendance:\{\},scoring\}\}/);
  assert.match(source, /from\("rounds"\)\.insert/);
  assert.match(source, /round_number:1/);
  assert.match(source, /await openManagedEvent\(createdId\)/);
  assert.match(source, /showTab\("settings"\)/);
});

test('Erstellungsfehler werden angezeigt und ein unvollständiges Event wird bereinigt', () => {
  const start = html.indexOf('async function createNewBingoEvent()');
  const end = html.indexOf('\nasync function loadManagerEvents()', start);
  const source = html.slice(start, end);
  assert.match(source, /catch\(error\)/);
  assert.match(source, /from\("events"\)\.delete\(\)\.eq\("id",createdId\)/);
  assert.match(source, /Neues Bingo konnte nicht angelegt werden/);
});
