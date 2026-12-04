'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

test('homepage is the USA application', () => {
  const page = read('public/index.html');
  assert.match(page, /USA Restaurant Finder/);
  assert.match(page, /\/app\.js/);
  assert.match(page, /\/style\.css/);
  assert.doesNotMatch(page, /finland\.js|finland\.css|Sodexo/);
});

test('only USA API routes remain', () => {
  const server = read('server.js');
  assert.match(server, /\/api\/restaurants/);
  assert.doesNotMatch(server, /\/api\/finland|FINLAND_RESTAURANTS|sodexo\.fi/);
});

test('SousLab key is used only in the backend', () => {
  const server = read('server.js');
  assert.match(server, /process\.env\.SOUSLAB_API_KEY/);
  for (const name of ['public/index.html', 'public/app.js', 'public/style.css']) {
    assert.doesNotMatch(read(name), /dk_live_|sk_live_|SOUSLAB_API_KEY/);
  }
  const ignore = read('.gitignore');
  assert.match(ignore, /^\.env\s*$/m);
});

test('all frontend controls are present', () => {
  const page = read('public/index.html');
  const script = read('public/app.js');
  for (const id of ['search-form', 'restaurant-list', 'load-more', 'show-favorites', 'menus-only', 'find-nearest', 'clear-location', 'menu-dialog', 'map-dialog']) {
    assert.ok(page.includes(`id="${id}"`), `Missing ${id}`);
    assert.ok(script.includes(`#${id}`), `Missing JS query for ${id}`);
  }
});

test('no Finland frontend files remain', () => {
  assert.equal(fs.existsSync(path.join(root, 'public', 'finland.js')), false);
  assert.equal(fs.existsSync(path.join(root, 'public', 'finland.css')), false);
  assert.equal(fs.existsSync(path.join(root, 'public', 'finland.html')), false);
});
