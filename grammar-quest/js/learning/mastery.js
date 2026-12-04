// 文法習熟度（DOM非依存）。
// 同じ問題の繰り返しだけで100%にならないよう、
//   網羅率（異なる問題への自力正解数）・直近正答率・日を空けた正解（間隔）を組み合わせる。
import { BALANCE } from '../config/balance.js';

export function emptyRecord() {
  return { attempts: 0, correct: 0, solved: {}, recent: [], days: [], lastAt: 0 };
}

export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * 回答を習熟度記録に反映する。
 * @param {object} masteryMap tag -> record（直接更新）
 * @param {object} q 問題
 * @param {{correct:boolean, assisted:boolean, now:number}} r assisted=ヒントを多用した正解
 */
export function recordAnswer(masteryMap, q, { correct, assisted = false, now = Date.now() }, balance = BALANCE) {
  const independent = correct && !assisted;
  for (const tag of q.grammarTags ?? [q.category]) {
    const rec = (masteryMap[tag] ??= emptyRecord());
    rec.attempts++;
    if (correct) rec.correct++;
    rec.recent.push(independent ? 1 : 0);
    if (rec.recent.length > balance.mastery.recentWindow) rec.recent.shift();
    if (independent) {
      rec.solved[q.id] = (rec.solved[q.id] ?? 0) + 1;
      const k = dayKey(now);
      if (!rec.days.includes(k)) {
        rec.days.push(k);
        if (rec.days.length > 30) rec.days.shift();
      }
    }
    rec.lastAt = now;
  }
}

/** 0〜100 の習熟度 */
export function masteryPercent(rec, poolSize, balance = BALANCE) {
  if (!rec || rec.attempts === 0) return 0;
  const m = balance.mastery;
  const target = Math.max(1, Math.min(poolSize || m.coverageTarget, m.coverageTarget));
  const coverage = Math.min(1, Object.keys(rec.solved).length / target);
  const acc = rec.recent.length ? rec.recent.reduce((a, b) => a + b, 0) / rec.recent.length : 0;
  const confidence = Math.min(1, rec.recent.length / m.confidenceAnswers);
  const spacing = Math.min(1, Math.max(0, rec.days.length - 1) / (m.spacingDays - 1));
  const w = m.weights;
  return Math.round(100 * (w.coverage * coverage + w.accuracy * acc * confidence + w.spacing * spacing));
}

export function masteryRank(percent, attempts, balance = BALANCE) {
  if (!attempts) return balance.mastery.ranks[balance.mastery.ranks.length - 1];
  for (const r of balance.mastery.ranks) if (percent >= r.min) return r;
  return balance.mastery.ranks[balance.mastery.ranks.length - 1];
}

export function accuracy(rec) {
  return rec && rec.attempts ? rec.correct / rec.attempts : 0;
}

/** 得意・苦手（5問以上回答した文法のみ） */
export function strengths(masteryMap, minAttempts = 5) {
  const list = Object.entries(masteryMap)
    .filter(([, r]) => r.attempts >= minAttempts)
    .map(([tag, r]) => ({ tag, acc: accuracy(r) }))
    .sort((a, b) => b.acc - a.acc);
  if (!list.length) return { strong: null, weak: null };
  return { strong: list[0], weak: list.length > 1 ? list[list.length - 1] : null };
}
