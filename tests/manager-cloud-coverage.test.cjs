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

test('Cloud-Start lädt mit stabiler Event-Version und aktiviert die gemeinsame Bearbeitung ohne redundanten Vollvergleich', () => {
  const start = html.indexOf('async function loadCloudEvent()');
  const end = html.indexOf('async function compareCloudContent()', start);
  const loader = html.slice(start, end);
  assert.match(loader, /for\(let attempt=0;attempt<3;attempt\+\+\)/);
  assert.match(loader, /select\("id,updated_at"\)/);
  assert.match(loader, /verify\.data\.updated_at!==current\.event\.updated_at/);
  assert.match(loader, /cloudEditable=true/);
  assert.match(loader, /cloudSyncFunctionReady=true/);
  assert.match(loader, /subscribeToActiveEvent\(\)/);
  assert.doesNotMatch(loader, /await compareCloudContent\(\)/);
});

test('Ein erfolgreich gelesener Cloud-Spielstand bleibt auch bei lokalem Render- oder Speicherfehler verbunden', () => {
  const start = html.indexOf('async function loadCloudEvent()');
  const end = html.indexOf('async function compareCloudContent()', start);
  const loader = html.slice(start, end);
  assert.match(loader, /cloudEditable=true/);
  assert.match(loader, /let renderWarning=""/);
  assert.match(loader, /catch\(renderError\)/);
  assert.match(loader, /catch\(storageError\)/);
  const renderCatch = loader.match(/catch\\(renderError\\)\\{([^}]*)\\}/);\n  assert.ok(renderCatch);\n  assert.doesNotMatch(renderCatch[1], /cloudEditable=false/);
});
