const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function source(name) {
  const start = html.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Funktion fehlt: ' + name);
  const next = html.indexOf('\nfunction ', start + 10);
  return html.slice(start, next < 0 ? html.indexOf('</script>', start) : next);
}

test('Mobile Sammelerfassung erlaubt mehrere Bingos pro Person und speichert alle zusammen', () => {
  assert.match(html, /id="bulkResultEntry"/);
  assert.match(html, /id="bulkPlayerSearch"/);
  assert.match(html, /id="maxBingosPerPlayer"/);
  assert.match(html, /option value="4"/);
  assert.match(source('saveBulkResults'), /querySelectorAll/);
  assert.match(source('saveBulkResults'), /db\.results\.push/);
  assert.match(source('saveBulkResults'), /persist\(\)/);
  assert.match(source('renderBulkResultEntry'), /db\.players\.filter/);
  assert.match(source('maxBingosPerPlayer'), /maxBingosPerPlayerPerRound/);
  assert.match(html, /Alle Ergebnisse speichern/);
});

test('Die Standardgrenze beträgt zwei Bingos, einstellbar bis vier pro Runde', () => {
  assert.match(html, /maxBingosPerPlayerPerRound:2/);
  assert.match(source('setMaxBingosPerPlayer'), /Math\.min\(4,Math\.max\(2/);
  assert.match(source('saveBulkResults'), /entry\.existing\+entry\.count>max/);
});
test('Mehrfach-Bingos werden vollständig in der Punktewertung berücksichtigt', () => {
  const points = source('pointsForResult');
  assert.match(points, /resolveBingoPoints\(round,Number\(result\.bingoNo\),db\.scoring\)\*Math\.max\(1,Number\(result\.count\)\|\|1\)/);
});

test('Cloud-Konflikte werden durch einen sicheren Drei-Wege-Abgleich behandelt', () => {
  assert.match(html, /function mergeCloudSnapshots\(base,local,remote\)/);
  assert.match(html, /mergeCloudRows\(base\.results,local\.results,remote\.results/);
  assert.match(html, /mergeCloudObject\(base\.roomStats,local\.roomStats,remote\.roomStats/);
  assert.match(html, /if\(!\/VERSION_CONFLICT\/i\.test/);
  assert.match(html, /const latest=await fetchCloudSnapshot\(\)/);
  assert.match(html, /target=mergeCloudSnapshots\(cloudBaseline,localNow,latest\.snapshot\)/);
});

test('Speicherfehler werden direkt an der Ergebniserfassung angezeigt', () => {
  assert.match(html, /id="resultSaveStatus"/);
  assert.match(source('saveResult'), /const savePromise=persist\(\)/);
  assert.match(source('saveResult'), /savePromise&&typeof savePromise\.then==="function"/);
  assert.match(html, /Lokale Änderungen bleiben als Sicherung im Browser erhalten/);
});

test('Sammelerfassung wird beim Öffnen und bei jedem Rundenwechsel aktualisiert', () => {
  assert.match(html, /id="resultRound" onchange="updateNextBingoNumber\(\);renderBulkResultEntry\(\);renderRoomStats\(\)"/);
  assert.match(source('renderAll'), /renderBulkResultEntry\(\)/);
});

test('Verschnörkelte Unicode-Buchstaben und normale Schreibweise sind gegenseitig auffindbar', () => {
  assert.match(source('normalizeSearchText'), /normalize\("NFKD"\)/);
  assert.match(source('normalizeSearchText'), /\\u0300-\\u036f/);
  assert.match(source('renderBulkResultEntry'), /normalizeSearchText\(p\.name/);
  assert.match(source('renderMembers'), /normalizeSearchText\(m\.display_name/);
});

test('Alle Suchfelder normalisieren Suchbegriff und Namen identisch', () => {
  assert.match(source('renderFamilyTournamentPicker'), /const q=normalizeSearchText/);
  assert.match(source('renderFamilyTournamentPicker'), /normalizeSearchText\(m\.display_name/);
  assert.match(source('renderInternalFamilyMembers'), /const q=normalizeSearchText/);
  assert.match(source('filterStatsParticipants'), /normalizeSearchText\(\$\("statsParticipantSearch"\)/);
  assert.match(source('filterFamilyProfiles'), /normalizeSearchText\(\$\("familyProfileSearch"\)/);
});
