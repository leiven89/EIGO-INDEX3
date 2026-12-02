// 出題選択（DOM非依存）。復習期日の問題・未出題の問題を優先し、直近に出た問題は避ける。
import { displayChunk } from './judge.js';

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class QuestionPicker {
  /**
   * @param {object} o
   * @param {Array} o.pool 出題候補
   * @param {object} [o.review] セーブデータのreview
   * @param {object} [o.seen] qid -> 出題回数
   * @param {() => number} [o.rng]
   * @param {number} [o.now]
   */
  constructor({ pool, review = { items: {} }, seen = {}, rng = Math.random, now = Date.now() }) {
    this.pool = pool;
    this.review = review;
    this.seen = seen;
    this.rng = rng;
    this.now = now;
    this.recent = [];
  }

  weight(q) {
    const r = this.review.items?.[q.id];
    if (r && r.due <= this.now) return 6;
    const n = this.seen[q.id] ?? 0;
    if (n === 0) return 3;
    return 1 / (1 + n * 0.3);
  }

  /** @param {(q)=>boolean} [filter] */
  pick(filter) {
    let cands = filter ? this.pool.filter(filter) : this.pool;
    if (!cands.length) return null;
    const avoid = Math.min(this.recent.length, Math.max(0, cands.length - 1), 8);
    const recentSet = new Set(this.recent.slice(-avoid));
    const fresh = cands.filter(q => !recentSet.has(q.id));
    if (fresh.length) cands = fresh;
    const ws = cands.map(q => this.weight(q));
    const total = ws.reduce((a, b) => a + b, 0);
    let x = this.rng() * total;
    let chosen = cands[cands.length - 1];
    for (let i = 0; i < cands.length; i++) {
      x -= ws[i];
      if (x <= 0) { chosen = cands[i]; break; }
    }
    this.recent.push(chosen.id);
    if (this.recent.length > 20) this.recent.shift();
    return chosen;
  }
}

/** 画面表示用に問題を準備（並べ替えの語句・選択肢をシャッフル） */
export function prepareQuestion(q, rng = Math.random) {
  const out = { q };
  if (q.type === 'reorder') {
    const chips = [...q.words, ...(q.extraWords ?? [])].map((w, i) => ({ id: i, text: displayChunk(w), raw: w }));
    let order = shuffle(chips, rng);
    // 正解順のまま出題しない
    for (let t = 0; t < 10 && order.slice(0, q.words.length).every((c, i) => c.id === i); t++) order = shuffle(chips, rng);
    out.chips = order;
  } else if (q.type === 'choice') {
    out.choices = shuffle(q.choices, rng);
  }
  return out;
}
