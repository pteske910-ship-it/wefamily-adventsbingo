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

test('Bingo-Erfassung bietet Schnellhinzufügen direkt in der Teilnehmersuche', () => {
  assert.match(html, /function quickAddResultPlayer\(\)/);
  assert.match(html, /id="playerSearch"/);
  assert.match(html, /quickPlayerFamily/);
  assert.match(source('fillPlayerOptions'), /Noch nicht im Mitgliederstamm/);
  assert.match(source('fillPlayerOptions'), /zum Spieltag hinzufügen/);
});

test('Bereits vorhandene Mitglieder können ohne Umweg in den Spieltag übernommen werden', () => {
  const fn = source('addCentralMemberToResults');
  assert.match(fn, /centralMembers\.find/);
  assert.match(fn, /memberId:member\.id/);
  assert.match(fn, /crypto\.randomUUID\(\)/);
  assert.match(fn, /persist\(\)/);
  assert.match(fn, /resultPlayer/);
});

test('Schnellhinzufügen legt einen zentralen Datensatz mit UUID an und übernimmt ihn als Teilnehmer', () => {
  const fn = source('quickAddResultPlayer');
  assert.match(fn, /crypto\.randomUUID\(\)/);
  assert.match(fn, /from\("members"\)\.insert\(\{id:memberId,display_name:name,family,is_active:true,is_family_member:false,created_by:auth\.user\.id\}\)/);
  assert.match(fn, /centralMembers\.push\(created\)/);
  assert.match(fn, /addCentralMemberToResults\(created\.id\)/);
});
