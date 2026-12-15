const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function source(name) {
  const start = html.indexOf('async function ' + name + '(');
  assert.notEqual(start, -1, 'Funktion fehlt: ' + name);
  const end = html.indexOf('\nlet managerStatsTab', start);
  return html.slice(start, end < 0 ? undefined : end);
}

test('Statistiken bestimmen zuerst die produktiven Events und laden danach nur deren Daten', () => {
  const code = source('loadManagerStats');
  const eventLoad = code.indexOf('const events=await fetchAllStatsRows');
  const eventFilter = code.indexOf('managerStatsEvents=events.filter');
  const participantQuery = code.indexOf('.from("event_participants")');
  const roundsQuery = code.indexOf('.from("rounds")');
  const resultsQuery = code.indexOf('.from("bingo_results")');
  assert.ok(eventLoad >= 0 && eventFilter > eventLoad, 'Event-Auswahl muss vor den Detailabfragen stattfinden');
  for (const query of [participantQuery, roundsQuery, resultsQuery]) {
    assert.ok(query > eventFilter, 'Detailabfragen müssen nach dem Ausschluss der Test-Events starten');
  }
  assert.equal((code.match(/\.in\("event_id",visibleEventIds\)/g) || []).length, 3,
    'Teilnehmer, Runden und Ergebnisse müssen auf sichtbare Events begrenzt werden');
  assert.match(code, /managerStatsCache=\{participants,rounds,results,members\}/);
  assert.doesNotMatch(code, /participants\.filter\(|rounds\.filter\(|results\.filter\(/,
    'Nach dem gezielten Laden ist kein nachträgliches Wegfiltern nötig');
});

test('Leere Auswahl sichtbarer Events löst keine unbeschränkten Detailabfragen aus', () => {
  const code = source('loadManagerStats');
  assert.equal((code.match(/visibleEventIds\.length\?/g) || []).length, 3);
  assert.match(code, /Promise\.resolve\(\[\]\)/);
});
