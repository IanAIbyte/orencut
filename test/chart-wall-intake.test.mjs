import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
const json = (path) => JSON.parse(text(path));

test('chart wall recipe (#34) resolves end to end across catalogs and assets', () => {
  const catalog = json('catalog.json');
  const list = catalog.components;
  const items = list.filter((item) => item.id === '34');
  assert.equal(items.length, 1, 'Studio needs one chart wall entry');
  const [item] = items;
  assert.equal(item.frames, 102);
  assert.equal(item.fps, 30);
  assert.equal(item.audio, false);
  assert.deepEqual([item.width, item.height], [1920, 1080]);
  const source = json('src/catalog.json').find((row) => row.id === item.id);
  assert.ok(source, 'src/catalog.json must contain #34');
  assert.deepEqual(source.window, [0, item.frames]);
  assert.ok(source.sources.every((s) => existsSync(new URL(s.file, root))));
  const gallery = JSON.parse(text('index.html').match(/id="catalog-data">([^<]*)<\/script>/)[1]);
  assert.ok(gallery.some((row) => row.id === item.id && row.studioUrl === item.studioUrl));
  if (item.localOnly) {
    assert.equal(item.downloadUrl, 'downloads/orencut-34.zip');
    assert.ok(existsSync(new URL(item.downloadUrl, root)), item.downloadUrl);
  } else {
    assert.match(
      item.downloadUrl,
      /^https:\/\/github\.com\/OrenFang\/orencut\/releases\/download\/[\w.-]+\/orencut-34\.zip$/,
    );
  }
  for (const path of [item.previewPath, item.posterPath]) {
    assert.ok(existsSync(new URL(path, root)), path);
  }
  assert.equal(new Set(list.map((row) => row.id)).size, list.length);
});
