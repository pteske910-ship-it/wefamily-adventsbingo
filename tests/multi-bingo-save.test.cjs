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

test('Erfassung erlaubt mehrere Bingos derselben Person in derselben Runde', () => {
  assert.match(html, /id="resultBingoCount"[^>]*type="number"[^>]*min="1"[^>]*max="100"/);
  const save = source('saveResult');
  assert.match(save, /const count=Math\.floor\(Number\(\$\("resultBingoCount"\)\?\.value\)\|\|1\)/);
  assert.match(save, /count,bingoNo,points:points\*count/);
  assert.match(save, /Bingos gespeichert/);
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
  assert.match(source('saveResult'), /const savePromise=persist\(\)/);\n  assert.match(source('saveResult'), /savePromise&&typeof savePromise\.then===\"function\"/);
  assert.match(html, /Lokale Änderungen bleiben als Sicherung im Browser erhalten/);
});
