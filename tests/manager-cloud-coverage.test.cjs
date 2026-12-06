const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('Dashboard lädt Events aus der Cloud statt nur ein fest verdrahtetes Adventsbingo zu zeigen', () => {
  assert.match(html, /id="managerEventList"/);
  assert.match(html, /async function loadManagerEvents\(\)/);
  assert.match(html, /async function openManagedEvent\(eventId\)/);
  assert.match(html, /let ACTIVE_EVENT_ID=IMPORTED_EVENT_ID/);
  assert.match(html, /p_event_id:ACTIVE_EVENT_ID/);
});

test('Gemeinsame Events und zentrale Mitglieder werden geräteübergreifend aktualisiert', () => {
  assert.match(html, /function subscribeToActiveEvent\(\)/);
  assert.match(html, /table:"events"/);
  assert.match(html, /table:"members"/);
  assert.match(html, /loadCentralMembers\(\)\.catch/);
});

test('Bei Konflikten bleiben lokale Änderungen als Sicherung erhalten', () => {
  assert.match(html, /wf-cloud-conflict-backup-/);
  assert.match(html, /Cloud-Spielstand aktiv\. Änderungen werden automatisch gespeichert/);
});

test('Veraltete lokale-only Statusmeldung ist entfernt und Testevents verfälschen Statistiken nicht', () => {
  assert.match(html, /id="cloudRuntimeNotice"/);
  assert.doesNotMatch(html, /Spielstände werden in dieser Integrationsstufe noch lokal/);
  assert.match(html, /managerStatsEvents=events\.filter\(e=>!\/\^test/);
});
