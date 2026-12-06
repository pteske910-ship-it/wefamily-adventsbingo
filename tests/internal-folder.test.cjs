const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const listsMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/20261206120000_add_private_family_gift_lists.sql'), 'utf8');
const policiesMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/20261206120100_tighten_family_gift_list_policies.sql'), 'utf8');

test('Interner Familienordner bietet private Datei-Uploads, Downloads und Löschen', () => {
  assert.match(html, /id="internalFileInput"/);
  assert.match(html, /async function uploadInternalFiles\(event\)/);
  assert.match(html, /async function downloadInternalFile\(folderId,encodedName\)/);
  assert.match(html, /async function deleteInternalFile\(folderId,encodedName\)/);
  assert.match(html, /INTERNAL_FILES_BUCKET="wefamily-family-files"/);
  assert.match(html, /createSignedUrl\(/);
});

test('Geschenkelisten können gemeinsam bearbeitet und für WePlay kopiert werden', () => {
  assert.match(html, /async function createGiftList\(\)/);
  assert.match(html, /async function addGiftListItem\(listId\)/);
  assert.match(html, /async function toggleGiftListItem\(id,checked\)/);
  assert.match(html, /async function copyGiftList\(id\)/);
  assert.match(html, /Liste kopieren für WePlay/);
});

test('Geschenkelisten und Einträge haben serverseitige Kontoberechtigungen', () => {
  assert.match(listsMigration, /alter table public\.internal_gift_lists enable row level security/);
  assert.match(listsMigration, /alter table public\.internal_gift_list_items enable row level security/);
  assert.match(policiesMigration, /create policy internal_gift_lists_select/);
  assert.match(policiesMigration, /create policy internal_gift_list_items_insert/);
  assert.match(policiesMigration, /public\.app_is_owner\(\)/);
  assert.match(policiesMigration, /internal_folder_access/);
});

test('Der Datei-Bucket bleibt privat und ist auf 20 MB je Datei begrenzt', () => {
  assert.match(listsMigration, /'wefamily-family-files','wefamily-family-files',false,20971520/);
});
