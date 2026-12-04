import test from 'node:test';
import assert from 'node:assert/strict';
import { SaveStore, migrate, defaultSave, SAVE_KEY } from '../js/core/save.js';

class Mem { constructor() { this.m = new Map(); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }

test('save/load roundtrip', () => {
  const st = new Mem();
  const s = new SaveStore(st);
  s.load();
  s.data.player.name = 'Alice';
  s.data.player.gold = 77;
  assert.equal(s.save(), true);
  const s2 = new SaveStore(st);
  s2.load();
  assert.equal(s2.data.player.name, 'Alice');
  assert.equal(s2.data.player.gold, 77);
});

test('old/partial data gets defaults filled without losing values', () => {
  const old = { version: 1, player: { name: 'Bob', level: 4 } };
  const m = migrate(old);
  assert.equal(m.player.level, 4);
  assert.equal(m.player.exp, 0);
  assert.deepEqual(m.review, { items: {} });
  assert.equal(m.settings.speech, true);
});

test('migrations run in order', () => {
  const m = migrate({ version: 1, a: 1 }, { 1: s => ({ ...s, b: 2 }), 2: s => ({ ...s, c: s.b + 1 }) }, 3);
  assert.equal(m.version, 3);
  assert.equal(m.c, 3);
});

test('newer save version is rejected; broken JSON is backed up, not lost', () => {
  assert.throws(() => migrate({ version: 999 }));
  const st = new Mem();
  st.setItem(SAVE_KEY, '{broken');
  const s = new SaveStore(st);
  s.load();
  assert.equal(s.data.player.level, 1);
  assert.ok([...st.m.keys()].some(k => k.startsWith(SAVE_KEY + '.broken.')));
});

test('export/import', () => {
  const s = new SaveStore(new Mem());
  s.load();
  s.data.player.level = 9;
  const json = s.exportJson();
  const t = new SaveStore(new Mem());
  t.load();
  t.importJson(json);
  assert.equal(t.data.player.level, 9);
  assert.throws(() => t.importJson('nope'));
});
