// エントリーポイント：データ読み込み → セーブ読み込み → 画面ルーター
import { loadGameData } from './core/data.js';
import { SaveStore } from './core/save.js';
import { Game } from './core/game.js';
import { Speech } from './ui/speech.js';
import { setEffectsProvider } from './ui/fx.js';
import { h, clear } from './ui/dom.js';
import * as title from './ui/screens/title.js';
import * as home from './ui/screens/home.js';
import * as stages from './ui/screens/stages.js';
import * as battle from './ui/screens/battle.js';
import * as result from './ui/screens/result.js';
import * as records from './ui/screens/records.js';
import * as shop from './ui/screens/shop.js';
import * as settings from './ui/screens/settings.js';

const SCREENS = { title, home, stages, battle, result, records, shop, settings };

async function boot() {
  const root = document.getElementById('app');
  let data;
  try {
    data = await loadGameData('./data');
  } catch (e) {
    clear(root).append(h('div', { class: 'fatal' },
      h('h1', {}, 'データを読み込めませんでした'),
      h('p', {}, String(e.message)),
      h('p', {}, 'index.html を直接開いた場合は動作しません。README の「起動方法」を参照し、ローカルサーバー経由で開いてください。')));
    return;
  }
  const store = new SaveStore(pickStorage());
  store.load();
  const game = new Game(data, store);
  const speech = new Speech(() => store.data.settings);
  setEffectsProvider(() => store.data.settings.effects);
  document.body.classList.toggle('no-fx', !store.data.settings.effects);

  let cleanup = null;
  const app = {
    root, data, store, game, speech,
    current: null,
    go(name, params = {}) {
      try { cleanup?.(); } catch (e) { console.error(e); }
      cleanup = null;
      speech.stop();
      const screen = SCREENS[name];
      if (!screen) throw new Error(`unknown screen ${name}`);
      app.current = name;
      clear(root);
      const el = h('div', { class: `screen screen-${name} enter` });
      root.append(el);
      cleanup = screen.render(app, el, params) ?? null;
      root.scrollTop = 0;
      window.scrollTo(0, 0);
    },
  };
  // テスト・デバッグ用フック（?debug を付けたときのみ）
  if (new URLSearchParams(location.search).has('debug')) window.__GQ = app;

  app.go(store.data.player.name ? 'home' : 'title');

  // バックグラウンドに回ったときもセーブ
  document.addEventListener('visibilitychange', () => { if (document.hidden) store.save(); });
}

// localStorage が使えない環境（埋め込み表示・プライベートモード等）ではメモリに保存する
function pickStorage() {
  try {
    const ls = window.localStorage;
    const k = '__gq_test__';
    ls.setItem(k, '1');
    ls.removeItem(k);
    return ls;
  } catch {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  }
}

boot();
