const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Inline-JavaScript der Webapp ist syntaktisch gültig', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .map(match => match[1])
    .filter(source => source.trim());
  assert.ok(scripts.length >= 1, 'Mindestens ein Inline-App-Script wird erwartet');
  scripts.forEach((source, index) => {
    try { new vm.Script(source); } catch (error) {
      const match = String(error.stack || '').match(/<anonymous>:(\\d+)/);
      const line = Number(match?.[1] || 0);
      const context = line ? source.split('\\n').slice(Math.max(0, line - 3), line + 2).join('\\n') : source.slice(0, 1200);
      assert.fail(`Inline-Script ${index + 1}: ${error.message}\\nZeile ${line}:\\n${context}`);
    }
  });
});

test('Spielmanager zeigt zuerst die zentrale Startseite; Adventsbingo-Intro ist eventgebunden', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="managerHome"/, 'Zentrale Startseite muss vorhanden sein');
  assert.match(html, /function openBingoEvent\(\)[\s\S]*?runBingoIntro\(\);/, 'Das Intro wird beim Öffnen des Events gestartet');
  assert.match(html, /function returnToManagerHome\(\)/, 'Rücknavigation zur Startseite muss vorhanden sein');
  assert.match(html, /id="introSplash"[^>]*hidden/, 'Das Intro muss beim Seitenstart verborgen sein');
  assert.match(html, /data-src="wefamily-sleigh\.webp"/, 'Das Schlittenbild darf nicht direkt beim Seitenstart geladen werden');
  assert.doesNotMatch(html, /\(function runIntro\(\)/, 'Ein automatischer Intro-Aufruf beim Seitenstart darf nicht existieren');
});
