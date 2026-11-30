const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const migration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/202611300001_enforce_explicit_member_identity.sql'), 'utf8');

test('Teilnehmer werden über die ausgewählte zentrale UUID hinzugefügt', () => {
  assert.match(html, /<select id="playerMemberSelect">/, 'Teilnehmerauswahl muss UUID-Werte verwenden');
  assert.match(html, /function addPlayer\(\)[\s\S]*?centralMembers\.find\(x=>x\.id===memberId&&x\.is_active\)/,
    'Hinzufügen muss das Mitglied über seine ID auflösen');
  assert.match(html, /db\.players\.some\(p=>p\.memberId===member\.id\)/,
    'Doppelte Teilnahme wird nur anhand derselben Personen-ID verhindert');
  assert.doesNotMatch(html, /db\.players\.forEach\(p=>\{const match=centralMembers\.find/,
    'Beim Laden dürfen lokale Teilnehmer nicht anhand von Name/Familie verknüpft werden');
});

test('Familienzusatz bleibt sichtbar und ist Teil der eindeutigen Auswahlbeschriftung', () => {
  assert.match(html, /m\.family\?" \("\+esc\(m\.family\)\+"\)"/,
    'Familienname wird als Klammerzusatz dargestellt');
  assert.match(html, /m\.family\?\" \(\"\+esc\(m\.family\)\+\"\)\"/);
});

test('Datenbank erlaubt Namensdopplungen und verlangt UUID bei neuen Teilnahmen', () => {
  assert.match(migration, /drop index if exists public\.members_name_family_ci_uidx/i);
  assert.match(migration, /drop trigger if exists event_participants_link_member/i);
  assert.match(migration, /new\.member_id is null/i);
  assert.match(migration, /before insert on public\.event_participants/i);
});
