// セーブデータ管理。バージョン番号とマイグレーションで、アップデート時に既存データを壊さない。
// storage は localStorage 互換オブジェクト（getItem/setItem/removeItem）を注入できる（テスト用）。

export const SAVE_KEY = 'grammarQuest.save';
export const SAVE_VERSION = 1;

export function defaultSave(now = Date.now()) {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    player: { name: '', level: 1, exp: 0, gold: 0, potions: 1 },
    progress: { cleared: {}, unlockedSkills: [] },
    mastery: {},
    review: { items: {} },
    seen: {},
    stats: {
      totalAnswers: 0, totalCorrect: 0, bestCombo: 0, enemiesDefeated: 0,
      playTimeMs: 0, streak: { count: 0, lastDay: '' },
    },
    settings: { speech: true, autoSpeak: false, speechRate: 1, effects: true },
  };
}

// version N → N+1 の変換関数。新しい項目を追加したら SAVE_VERSION を上げてここに追記する。
export const MIGRATIONS = {
  // 例: 1: (s) => { s.equipment = { weapon: null }; return s; },
};

function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

// 足りない項目をデフォルト値で補う（既存の値は上書きしない）
export function fillDefaults(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (!(k in target) || target[k] === undefined || target[k] === null) target[k] = structuredClone(v);
    else if (isObj(v) && isObj(target[k]) && Object.keys(v).length) fillDefaults(target[k], v);
  }
  return target;
}

export function migrate(data, migrations = MIGRATIONS, latest = SAVE_VERSION) {
  if (!isObj(data)) throw new Error('invalid save data');
  let s = data;
  let v = Number(s.version) || 1;
  if (v > latest) throw new Error(`save version ${v} is newer than this game (${latest})`);
  while (v < latest) {
    const fn = migrations[v];
    if (fn) s = fn(s) ?? s;
    v++;
    s.version = v;
  }
  return fillDefaults(s, defaultSave(s.createdAt ?? Date.now()));
}

export class SaveStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
    this.data = null;
    this.lastError = null;
  }

  load() {
    let raw = null;
    try { raw = this.storage?.getItem(SAVE_KEY); } catch (e) { this.lastError = e; }
    if (raw) {
      try {
        this.data = migrate(JSON.parse(raw));
        return this.data;
      } catch (e) {
        // 壊れたデータは消さずに退避しておく
        this.lastError = e;
        try { this.storage.setItem(`${SAVE_KEY}.broken.${Date.now()}`, raw); } catch { /* ignore */ }
      }
    }
    this.data = defaultSave();
    return this.data;
  }

  get hasSave() {
    try { return !!this.storage?.getItem(SAVE_KEY); } catch { return false; }
  }

  save() {
    if (!this.data) return false;
    this.data.updatedAt = Date.now();
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      return true;
    } catch (e) {
      this.lastError = e;
      return false;
    }
  }

  exportJson() { return JSON.stringify(this.data); }

  importJson(json) {
    const parsed = migrate(JSON.parse(json));
    this.data = parsed;
    this.save();
    return parsed;
  }

  reset() {
    try { this.storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    this.data = defaultSave();
    return this.data;
  }
}
