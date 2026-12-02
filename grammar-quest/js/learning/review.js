// 自動復習（間隔反復）。間違えた問題を 10分→1日→3日→7日→14日→30日 の間隔で再出題する。
import { BALANCE } from '../config/balance.js';

/** review: { items: { [qid]: {stage, due, lapses, addedAt} } } を直接更新 */
export function recordReview(review, qid, { correct, assisted = false, now = Date.now() }, balance = BALANCE) {
  const items = (review.items ??= {});
  const it = items[qid];
  const iv = balance.reviewIntervals;
  if (!correct || assisted) {
    // 間違い（またはヒント頼み）→ 最初の段階からやり直し
    items[qid] = { stage: 0, due: now + iv[0], lapses: (it?.lapses ?? 0) + (correct ? 0 : 1), addedAt: it?.addedAt ?? now };
    return { status: it ? 'reset' : 'added' };
  }
  if (!it) return { status: 'none' };
  if (it.due > now) return { status: 'notDue' }; // 期日前の正解では段階を進めない
  const stage = it.stage + 1;
  if (stage >= iv.length) {
    delete items[qid];
    return { status: 'graduated' };
  }
  it.stage = stage;
  it.due = now + iv[stage];
  return { status: 'advanced', stage };
}

export function dueItems(review, now = Date.now()) {
  return Object.entries(review.items ?? {})
    .filter(([, it]) => it.due <= now)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([qid, it]) => ({ qid, ...it }));
}

export function allItems(review) {
  return Object.entries(review.items ?? {})
    .sort((a, b) => a[1].due - b[1].due)
    .map(([qid, it]) => ({ qid, ...it }));
}

export function nextDue(review) {
  const list = allItems(review);
  return list.length ? list[0].due : null;
}
