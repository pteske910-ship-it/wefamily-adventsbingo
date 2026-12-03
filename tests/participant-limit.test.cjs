const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/202612030002_enforce_100_players_per_round.sql'), 'utf8');

function extractFunction(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Produktionsfunktion fehlt: ' + name);
  const brace = html.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = brace; i < html.length; i++) {
    const c = html[i], n = html[i + 1];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\\\') escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '/' && n === '/') { while (i < html.length && html[i] !== '\\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < html.length && !(html[i] === '*' && html[i+1] === '/')) i++; i++; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error('Funktion nicht vollständig: ' + name);
}

test('100 verschiedene Personen je Runde; weitere Bingos derselben Person bleiben erlaubt', () => {
  const db = {
    players: Array.from({ length: 101 }, (_, i) => ({ id: 'p' + i, name: 'Spieler ' + i, family: '' })),
    rounds: [{ n: 1, mode: 'Normal' }],
    results: [], roomStats: {},
    scoring: { mode: 'mode', normal: 2, power: 1, blackout: 3 }
  };
  const elements = {
    resultPlayer: { value: '' },
    sessionName: { value: 'Tag 1' },
    resultRound: { value: '1' },
    roomCount: { value: '' }
  };
  const alerts = [];
  let nextId = 0;
  const sandbox = {
    db,
    MAX_PLAYERS_PER_ROUND: 100,
    $: id => elements[id] || { value: '' },
    alert: message => alerts.push(message),
    playerDisplayName: player => player.name + (player.family ? ' (' + player.family + ')' : ''),
    nextBingoNumber: () => db.results.filter(r => r.session === 'Tag 1' && r.round === 1).length + 1,
    resolveBingoPoints: () => 2,
    persist: () => {},
    updateNextBingoNumber: () => {},
    crypto: { randomUUID: () => 'result-' + (++nextId) },
    Number, String, Set, Math
  };
  vm.createContext(sandbox);
  const functions = ['saveResult', 'roomKey', 'roomRecord', 'setRoomCount'].map(extractFunction);
  vm.runInContext(functions.join('\\n') + '\\nthis.api={saveResult,roomKey,roomRecord,setRoomCount};', sandbox);

  for (let i = 0; i < 100; i++) {
    elements.resultPlayer.value = 'p' + i;
    sandbox.api.saveResult();
  }
  assert.equal(db.results.length, 100, 'Die ersten 100 unterschiedlichen Personen werden gespeichert');

  elements.resultPlayer.value = 'p100';
  sandbox.api.saveResult();
  assert.equal(db.results.length, 100, 'Person 101 wird nicht gespeichert');
  assert.ok(alerts.some(message => String(message).includes('100')), 'Die Ablehnung wird erklärt');

  elements.resultPlayer.value = 'p0';
  sandbox.api.saveResult();
  assert.equal(db.results.length, 101, 'Eine bereits gezählte Person darf ein weiteres Bingo erhalten');
});

test('Voice-Raumstand akzeptiert 100 und lehnt 101 ab', () => {
  const db = { roomStats: {} };
  const elements = {
    roomCount: { value: '100' },
    sessionName: { value: 'Tag 1' },
    resultRound: { value: '1' }
  };
  const alerts = [];
  const sandbox = {
    db,
    MAX_PLAYERS_PER_ROUND: 100,
    $: id => elements[id] || { value: '' },
    alert: message => alerts.push(message),
    persist: () => {},
    renderRoomStats: () => {},
    Number, String
  };
  vm.createContext(sandbox);
  const functions = ['roomKey', 'roomRecord', 'setRoomCount'].map(extractFunction);
  vm.runInContext(functions.join('\\n') + '\\nthis.api={setRoomCount};', sandbox);

  sandbox.api.setRoomCount();
  assert.equal(db.roomStats['Tag 1|1'].start, 100);

  elements.roomCount.value = '101';
  sandbox.api.setRoomCount();
  assert.equal(db.roomStats['Tag 1|1'].start, 100, '101 darf den gespeicherten Stand nicht überschreiben');
  assert.ok(alerts.some(message => String(message).includes('0 und 100')));
});

test('Datenbank-Trigger schützt auch direkte und parallele Schreibwege', () => {
  assert.match(migration, /before insert or update on public\\.bingo_results/i);
  assert.match(migration, /count\\(distinct participant_id\\)/i);
  assert.match(migration, /v_count >= 100/i);
  assert.match(migration, /for update/i, 'Event-Zeile wird zur Serialisierung gesperrt');
});
