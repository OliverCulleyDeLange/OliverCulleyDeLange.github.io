// Run after npm run build: node --test scripts/check-shed-designer.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const built = (path) => readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');

test('the project page links to the production app, without a private repository link', async () => {
  const html = await built('projects/shed-designer/index.html');
  assert.match(html, /href="\/shed-designer\/"/);
  assert.match(html, /Open Shed Designer/);
  assert.match(html, /aria-label="2 out of 5 stars"/);
  assert.match(html, /concept design tool/);
  assert.doesNotMatch(html, /localhost:4173/);
  assert.doesNotMatch(html, /github\.com\/OliverCulleyDeLange\/shed-designer/);
});

test('the project is discoverable in the overview and desktop', async () => {
  const overview = await built('projects/index.html');
  assert.match(overview, /href="\/projects\/shed-designer\/"/);
  assert.match(overview, /data-project-id="shed-designer"/);
  const desktop = await built('index.html');
  const data = desktop.match(/<script\b[^>]*id="desktop-data"[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(data, 'desktop registry is embedded in the page');
  const registry = JSON.parse(data[1]);
  const project = registry.projects.find((entry) => entry.id === 'shed-designer');
  assert.equal(project?.name, 'Shed Designer');
  assert.equal(project?.appUrl, '/shed-designer/');
  assert.equal(project?.icon, 'home');
  assert.ok(registry.folders.find((folder) => folder.id === 'house-stuff')?.items.includes('shed-designer'));
});

test('the site worker bypasses the app and its assets, but not its project page', async () => {
  const source = await built('sw.js');
  const context = { self: { addEventListener() {} } };
  runInNewContext(source, context);
  for (const path of ['/shed-designer', '/shed-designer/', '/shed-designer/assets/model.js']) {
    assert.equal(runInNewContext(`isIndependentApp(${JSON.stringify(path)})`, context), true);
  }
  for (const path of ['/projects/shed-designer/', '/shed-designer-other', '/']) {
    assert.equal(runInNewContext(`isIndependentApp(${JSON.stringify(path)})`, context), false);
  }
});
