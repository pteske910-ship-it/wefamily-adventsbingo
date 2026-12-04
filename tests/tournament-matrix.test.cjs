const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function extractFunction(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Produktionsfunktion fehlt: ' + name);
  const brace = html.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
  for (let i = brace; i < html.length; i++) {
    const c = html[i], n = html[i + 1];
    if (quote) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'" || c === '\`') { quote = c; continue; }
    if (c === '/' && n === '/') { while (i < html.length && html[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < html.length && !(html[i] === '*' && html[i+1] === '/')) i++; i++; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error('Funktion nicht vollständig: ' + name);
}

const names = ['statSessions', 'tally', 'statData', 'compareDays', 'resolveBingoPoints', 'pointsForResult'];
const sandbox = { db: null, Object, Number, String, Math, Set };
vm.createContext(sandbox);
vm.runInContext(names.map(extractFunction).join('\n') + '\nthis.api={statSessions,tally,statData,compareDays,resolveBingoPoints,pointsForResult};', sandbox);
const api = sandbox.api;
const fixedDays = ['1. Advent', '2. Advent', '3. Advent', '4. Advent'];
const scenarios = Array.from({ length: 25 }, (_, i) => {
  const n = i + 1;
  const scoringMode = n % 3 === 0 ? 'place' : 'mode';
  const playerCount = [5, 12, 27, 45, 80, 100, 125, 180, 250, 400, 600, 900][(n - 1) % 12];
  const roundCount = 1 + ((n * 7) % 25);
  const scoring = scoringMode === 'place'
    ? { mode: 'place', placements: Array.from({ length: 20 + n % 6 }, (_, j) => Math.max(0, 30 - j * (1 + n % 3))) }
    : { mode: 'mode', normal: 1 + n % 5, power: 1 + (n * 2) % 7, blackout: 2 + (n * 3) % 11 };
  const modeCycle = n % 4 === 0 ? ['Blackout'] : n % 4 === 1 ? ['Normal'] : n % 4 === 2 ? ['Power-up', 'Normal'] : ['Normal', 'Power-up', 'Blackout'];
  return { n, playerCount, roundCount, scoring, modeCycle, attendancePattern: n % 5, roomPattern: n % 4, extraDay: n % 6 === 0 };
});

const report = [];
let assertionCount = 0, resultRows = 0, maxRoster = 0, maxRounds = 0, maxResults = 0;
function eq(actual, expected, message) { assertionCount++; assert.equal(actual, expected, message); }

test('25 unterschiedliche vollständige Turnierprofile gegen Produktionsfunktionen', () => {
  for (const sc of scenarios) {
    const players = Array.from({ length: sc.playerCount }, (_, i) => ({
      id: 't' + sc.n + '-p' + i,
      name: i % 17 === 0 ? 'Sophie' : 'Spieler ' + String(i + 1).padStart(3, '0'),
      family: i % 17 === 0 ? 'Familie ' + (i % 5 + 1) : (i % 29 === 0 ? 'Ravens' : '')
    }));
    const rounds = Array.from({ length: sc.roundCount }, (_, i) => ({
      n: i + 1, mode: sc.modeCycle[(i + sc.n) % sc.modeCycle.length],
      note: 'Profil ' + sc.n + ' / Runde ' + (i + 1)
    }));
    const sessions = sc.extraDay ? [...fixedDays, 'Sondertermin ' + sc.n] : fixedDays;
    const results = [], roomStats = {};
    for (let dayIndex = 0; dayIndex < sessions.length; dayIndex++) {
      const session = sessions[dayIndex];
      for (const round of rounds) {
        const eligible = Math.min(sc.playerCount, 100);
        const activeLimit = Math.max(1, Math.min(eligible, 1 + ((sc.n * 13 + dayIndex * 17 + round.n * 11) % eligible)));
        let bingoNo = 0;
        for (let p = 0; p < activeLimit; p++) {
          if ((p * 3 + round.n * 5 + dayIndex * 7 + sc.n) % (2 + sc.attendancePattern) === 0 || p === 0) {
            bingoNo++;
            results.push({ id: 't' + sc.n + '-r' + results.length, session, round: round.n, playerId: players[p].id, count: 1, bingoNo, points: 9999 });
          }
        }
        if (sc.roomPattern !== 0 || (round.n + dayIndex) % 3 === 0) {
          const current = 8 + ((sc.n * 19 + dayIndex * 23 + round.n * 7) % 140);
          roomStats[session + '|' + round.n] = { round: round.n, start: current - 3, current, peak: current + 9, low: Math.max(0, current - 12), changes: [current - 3, current, current + 9] };
        }
      }
    }
    if (sc.n % 5 === 0) results.push({ id: 'legacy-' + sc.n, session: fixedDays[sc.n % 4], round: 1, playerId: players[players.length - 1].id, count: 3, points: 14 });
    sandbox.db = { players, rounds, results, roomStats, scoring: sc.scoring };

    const expectedSessions = [...fixedDays, ...(sc.extraDay ? ['Sondertermin ' + sc.n] : [])];
    eq(JSON.stringify(api.statSessions()), JSON.stringify(expectedSessions), 'Profil ' + sc.n + ': Spieltagserkennung');
    const all = api.statData('__all');
    eq(all.players.length, sc.playerCount, 'Profil ' + sc.n + ': Teilnehmerstamm');
    eq(all.results.length, results.length, 'Profil ' + sc.n + ': vollständige Ergebnisübernahme');
    eq(all.total, results.reduce((sum, r) => sum + Number(r.count || 0), 0), 'Profil ' + sc.n + ': Bingo-Gesamtsumme');
    eq(all.daily.length, expectedSessions.length, 'Profil ' + sc.n + ': Tagesanzahl');
    eq(all.roundDaily.length, expectedSessions.length * sc.roundCount, 'Profil ' + sc.n + ': Tages-/Rundenraster');
    eq(all.roomPeriodValues.length, Object.keys(roomStats).length, 'Profil ' + sc.n + ': Raumstatistik-Datensätze');

    const expectedByPlayer = new Map(players.map(p => [p.id, { count: 0, points: 0 }]));
    for (const r of results) {
      const e = expectedByPlayer.get(r.playerId);
      if (!e) continue;
      e.count += Math.max(0, Number(r.count) || 0);
      if (r.bingoNo) {
        const round = rounds.find(x => x.n === Number(r.round));
        const pts = sc.scoring.mode === 'place'
          ? Math.max(0, Math.floor(Number(sc.scoring.placements[r.bingoNo - 1]) || 0))
          : sc.scoring[round.mode === 'Blackout' ? 'blackout' : round.mode === 'Power-up' ? 'power' : 'normal'];
        e.points += pts;
      } else e.points += Number(r.points) || 0;
    }
    const dailyExpected = new Map(expectedSessions.map(s => [s, { count: 0, participants: new Set() }]));
    for (const r of results) {
      const d = dailyExpected.get(r.session);
      d.count += Number(r.count) || 0;
      if ((Number(r.count) || 0) > 0) d.participants.add(r.playerId);
    }
    for (const d of all.daily) {
      const e = dailyExpected.get(d.session);
      eq(d.total, e.count, 'Profil ' + sc.n + ': Tages-Bingos ' + d.session);
      eq(d.participants, e.participants.size, 'Profil ' + sc.n + ': aktive Teilnehmer ' + d.session);
    }

    const dayRows = results.filter(r => r.session === fixedDays[0]);
    for (const row of api.tally(fixedDays[0])) {
      let count = 0, points = 0;
      for (const r of dayRows.filter(r => r.playerId === row.id)) {
        count += Math.max(0, Number(r.count) || 0);
        if (r.bingoNo) {
          const round = rounds.find(x => x.n === Number(r.round));
          points += sc.scoring.mode === 'place'
            ? Math.max(0, Math.floor(Number(sc.scoring.placements[r.bingoNo - 1]) || 0))
            : sc.scoring[round.mode === 'Blackout' ? 'blackout' : round.mode === 'Power-up' ? 'power' : 'normal'];
        } else points += Number(r.points) || 0;
      }
      eq(row.total, count, 'Profil ' + sc.n + ': Tagesrangliste Bingos ' + row.id);
      eq(row.points, points, 'Profil ' + sc.n + ': Tagesrangliste Punkte ' + row.id);
    }

    const compared = api.compareDays(all.daily);
    eq(compared[0].returning, null, 'Profil ' + sc.n + ': Tag 1 hat keinen Vorvergleich');
    eq(compared[0].newcomers, null, 'Profil ' + sc.n + ': Tag 1 hat keine Neu-dabei-Klassifizierung');
    for (let d = 1; d < compared.length; d++) {
      const prior = all.daily[d - 1].bingoPlayers, current = all.daily[d].bingoPlayers;
      eq(compared[d].returning, [...current].filter(id => prior.has(id)).length, 'Profil ' + sc.n + ': Wiederkehrer Tag ' + d);
      eq(compared[d].newcomers, [...current].filter(id => !prior.has(id)).length, 'Profil ' + sc.n + ': Neu dabei Tag ' + d);
    }

    const expectedRoom = Object.values(roomStats).map(x => Number(x.current));
    const expectedAverage = expectedRoom.length ? expectedRoom.reduce((a, b) => a + b, 0) / expectedRoom.length : null;
    eq(all.roomPeriodAverage, expectedAverage, 'Profil ' + sc.n + ': Raumdurchschnitt');
    for (const p of all.personal) eq(p.total, expectedByPlayer.get(p.id).count, 'Profil ' + sc.n + ': persönliche Statistik ' + p.id);
    eq(Object.values(all.distribution).reduce((a, b) => a + b, 0),
      players.filter(p => expectedByPlayer.get(p.id).count > 0).length,
      'Profil ' + sc.n + ': Bingo-Verteilung enthält aktive Mitglieder');

    report.push({
      profil: sc.n, teilnehmer: sc.playerCount, runden: sc.roundCount,
      wertung: sc.scoring.mode === 'place' ? 'Platzierung' : 'Spielmodus',
      spielmodi: [...new Set(rounds.map(r => r.mode))].join(', '),
      spieltage: expectedSessions.length, ergebnisse: results.length,
      bingos: all.total, raumwerte: Object.keys(roomStats).length
    });
    resultRows += results.length;
    maxRoster = Math.max(maxRoster, sc.playerCount);
    maxRounds = Math.max(maxRounds, sc.roundCount);
    maxResults = Math.max(maxResults, results.length);
  }

  fs.mkdirSync(path.join(__dirname, '..', 'test-results'), { recursive: true });
  const lines = [
    '# WeFamily Spielmanager – 25er Turnier-Prüfbericht', '',
    '- Quelle: index.html aus dem main-Branch; produktive Funktionen direkt extrahiert',
    '- Methode: isolierte, deterministische Testdaten; keine Daten werden in Supabase oder im echten Spielstand angelegt',
    '- Prüfumfang: Statistiken, Ranglisten, Punkte, Spieltage, Neu-dabei/Wiederkehrer, persönliche Werte, Raumstatistiken und Altbestand',
    '- Szenarien: ' + report.length,
    '- Geprüfte Ergebnisdatensätze: ' + resultRows,
    '- Größter Teilnehmerstamm: ' + maxRoster,
    '- Größte Rundenzahl: ' + maxRounds,
    '- Größtes Einzelszenario: ' + maxResults + ' Ergebnisdatensätze',
    '- Assertions: ' + assertionCount,
    '- Ergebnis: alle Assertions bestanden, sofern dieser Testlauf erfolgreich abgeschlossen wurde',
    '',
    '| Profil | Teilnehmer | Runden | Wertung | Spielmodi | Spieltage | Ergebnisse | Bingos | Raumwerte |',
    '|---:|---:|---:|---|---|---:|---:|---:|---:|',
    ...report.map(x => '| ' + [x.profil, x.teilnehmer, x.runden, x.wertung, x.spielmodi, x.spieltage, x.ergebnisse, x.bingos, x.raumwerte].join(' | ') + ' |'),
    ''
  ];
  fs.writeFileSync(path.join(__dirname, '..', 'test-results', '25-turnier-pruefbericht.md'), lines.join('\n'));
  eq(report.length, 25, 'Genau 25 unterschiedliche Profile müssen geprüft sein.');
});
