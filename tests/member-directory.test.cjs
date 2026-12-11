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
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '/' && n === '/') { while (i < html.length && html[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < html.length && !(html[i] === '*' && html[i+1] === '/')) i++; i++; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return html.slice(start, i + 1);
  }
  throw new Error('Funktion nicht vollständig: ' + name);
}

test('Mitgliederverwaltung enthält die sichtbare Liste, Suche und Filter', () => {
  assert.match(html, /id="memberList"/, 'Mitgliederliste muss tatsächlich im HTML vorhanden sein');
  assert.match(html, /id="memberSearch"/, 'Suchfeld fehlt');
  assert.match(html, /id="memberFilter"/, 'Filter fehlt');
  assert.match(html, /value="active"/, 'Aktiv-Filter fehlt');
  assert.match(html, /value="inactive"/, 'Inaktiv-Filter fehlt');
  assert.match(html, /value="family"/, 'Familienfilter fehlt');
  assert.match(html, /id="memberPagination"/, 'Seitennavigation fehlt');
});

test('900 Mitglieder werden seitenweise angezeigt und sind durchsuchbar', () => {
  const centralMembers = Array.from({ length: 900 }, (_, i) => ({
    id: 'm' + i,
    display_name: i % 90 === 0 ? 'Sophie' : 'Member ' + String(i).padStart(3, '0'),
    family: i % 90 === 0 ? 'Family ' + (i / 90 + 1) : '',
    is_active: i % 7 !== 0,
    is_family_member: i < 15
  }));
  const elements = {
    memberSearch: { value: '' },
    memberFilter: { value: 'all' },
    memberList: { innerHTML: '' },
    memberListSummary: { textContent: '' },
    memberPagination: { hidden: false, classList: { toggle(name, hidden) { elements.memberPagination.hidden = hidden; } } },
    memberPageLabel: { textContent: '' },
    memberPrevPage: { disabled: false },
    memberNextPage: { disabled: false }
  };
  const sandbox = {
    centralMembers,
    memberPage: 0,
    MEMBER_PAGE_SIZE: 50,
    normalizeSearchText: value => String(value ?? '').normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').replace(/ß/g, 'ss').toLocaleLowerCase('de').replace(/[^\\p{L}\\p{N}]+/gu, ' ').trim(),
    $: id => elements[id] || null,
    esc: value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  };
  vm.createContext(sandbox);
  const functions = ['changeMemberPage', 'renderMembers'].map(extractFunction);
  vm.runInContext(functions.join('\n') + '\nthis.api={changeMemberPage,renderMembers};', sandbox);

  sandbox.api.renderMembers();
  assert.equal((elements.memberList.innerHTML.match(/class="member-admin-row"/g) || []).length, 50);
  assert.equal(elements.memberListSummary.textContent, '900 Treffer von 900 Mitgliedern');
  assert.equal(elements.memberPageLabel.textContent, 'Seite 1 von 18');
  assert.equal(elements.memberNextPage.disabled, false);

  sandbox.api.changeMemberPage(1);
  assert.equal((elements.memberList.innerHTML.match(/class="member-admin-row"/g) || []).length, 50);
  assert.equal(elements.memberPageLabel.textContent, 'Seite 2 von 18');

  elements.memberSearch.value = 'Sophie';
  sandbox.api.renderMembers();
  assert.equal((elements.memberList.innerHTML.match(/class="member-admin-row"/g) || []).length, 10);
  assert.equal(elements.memberPagination.hidden, true);
  assert.match(elements.memberList.innerHTML, /Sophie/);
  assert.ok(elements.memberList.innerHTML.includes('Sophie</strong> (Family 1)'));
  assert.ok(elements.memberList.innerHTML.includes('Sophie</strong> (Family 10)'));

  elements.memberSearch.value = '';
  elements.memberFilter.value = 'family';
  sandbox.api.renderMembers();
  assert.equal((elements.memberList.innerHTML.match(/class="member-admin-row"/g) || []).length, 15);
  assert.equal(elements.memberListSummary.textContent, '15 Treffer von 900 Mitgliedern');
});


test('Anlegen aus der Suche erzeugt eine explizite, dauerhafte UUID und lädt die Liste neu', () => {
  const fn = extractFunction('createCentralMemberFromSearch');
  assert.match(fn, /crypto\.randomUUID\(\)/);
  assert.match(fn, /insert\(\{id:memberId,display_name:name,family:"",is_active:true,is_family_member:false,created_by:auth\.user\.id\}\)/);
  assert.match(fn, /select\("id,display_name,family,is_active,is_family_member"\)\.single\(\)/);
  assert.match(fn, /await loadCentralMembers\(\)/);
  assert.match(fn, /Dieses Mitglied existiert bereits/);
});
