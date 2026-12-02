// 英文判定モジュール（DOM非依存・純粋関数）。
// 完全一致ではなく、大文字小文字・句読点・空白・短縮形・英米スペル差を吸収して比較する。

const CONTRACTIONS = [
  [/\bcan't\b/g, 'can not'],
  [/\bcannot\b/g, 'can not'],
  [/\bwon't\b/g, 'will not'],
  [/\bshan't\b/g, 'shall not'],
  [/\bain't\b/g, 'is not'],
  [/\b(\w+)n't\b/g, '$1 not'],
  [/\bi'm\b/g, 'i am'],
  [/\b(you|we|they)'re\b/g, '$1 are'],
  [/\b(he|she|it|that|what|where|who|there|here)'s\b/g, '$1 is'],
  [/\b(i|you|we|they)'ve\b/g, '$1 have'],
  [/\b(i|you|we|they|he|she|it)'ll\b/g, '$1 will'],
  [/\b(i|you|we|they|he|she|it)'d\b/g, '$1 would'],
  [/\blet's\b/g, 'let us'],
];

// 英米スペル差（イギリス綴り → アメリカ綴り に寄せる）
const UK_US = {
  colour: 'color', favourite: 'favorite', centre: 'center', theatre: 'theater',
  practise: 'practice', practises: 'practices', travelling: 'traveling', organise: 'organize',
  realise: 'realize', neighbour: 'neighbor', honour: 'honor', grey: 'gray', programme: 'program',
  metre: 'meter', litre: 'liter', defence: 'defense', licence: 'license', catalogue: 'catalog',
};

export function normalize(text) {
  if (typeof text !== 'string') return '';
  let s = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[“”]/g, '"');
  for (const [re, rep] of CONTRACTIONS) s = s.replace(re, rep);
  s = s.replace(/[.,!?;:"()—–\-]+/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s
    .split(' ')
    .map(w => UK_US[w] ?? w)
    .join(' ');
}

export function tokens(text) {
  const n = normalize(text);
  return n ? n.split(' ') : [];
}

export function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

const BE = new Set(['am', 'is', 'are', 'was', 'were', 'be', 'been', 'being']);
const AUX = new Set(['do', 'does', 'did', 'have', 'has', 'had']);

// 語形変化（文法上の変化）で結びつく2語か？ 例: play/plays, study/studies, have/has, is/are
export function isInflectionPair(a, b) {
  if (a === b) return false;
  if (BE.has(a) && BE.has(b)) return true;
  if (AUX.has(a) && AUX.has(b)) return true;
  const stem = w => w.replace(/ies$/, 'y').replace(/(ch|sh|s|x|o)es$/, '$1').replace(/s$/, '');
  if (stem(a) === stem(b)) return true;
  const sa = stem(a), sb = stem(b);
  return (sa === b || sb === a);
}

/**
 * 回答を判定する。
 * @param {object} question 問題データ
 * @param {string} answer プレイヤーの回答文
 * @returns {{correct:boolean, verdict:'correct'|'spelling'|'grammar'|'wrong'|'unknown', matched?:string, closest:string, diffs:Array}}
 */
export function judge(question, answer) {
  const user = normalize(answer);
  const accepted = (question.acceptedAnswers ?? []).map(a => ({ raw: a, norm: normalize(a) }));
  if (!user) return { correct: false, verdict: 'wrong', closest: accepted[0]?.raw ?? '', diffs: [] };

  for (const a of accepted) {
    if (a.norm === user) {
      if (question.mustInclude && !question.mustInclude.every(p => new RegExp(p, 'i').test(answer))) break;
      return { correct: true, verdict: 'correct', matched: a.raw, closest: a.raw, diffs: [] };
    }
  }

  if (!accepted.length) return { correct: false, verdict: 'unknown', closest: '', diffs: [] };

  // 最も近い正解を探す
  const ut = user.split(' ');
  let best = null;
  for (const a of accepted) {
    const d = levenshtein(user, a.norm);
    if (!best || d < best.d) best = { ...a, d };
  }
  const diffs = diffTokens(ut, best.norm.split(' '));
  return { correct: false, verdict: classify(diffs), closest: best.raw, diffs };
}

// トークン列の差分（LCSベース）。{type:'same'|'missing'|'extra'|'replace', user?, expected?}
export function diffTokens(user, expected) {
  const m = user.length, n = expected.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--)
      dp[i][j] = user[i] === expected[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (user[i] === expected[j]) { out.push({ type: 'same', user: user[i], expected: expected[j] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'extra', user: user[i] }); i++; }
    else { out.push({ type: 'missing', expected: expected[j] }); j++; }
  }
  while (i < m) out.push({ type: 'extra', user: user[i++] });
  while (j < n) out.push({ type: 'missing', expected: expected[j++] });
  // 隣り合う extra + missing を replace にまとめる
  const merged = [];
  for (let k = 0; k < out.length; k++) {
    const a = out[k], b = out[k + 1];
    if (b && ((a.type === 'extra' && b.type === 'missing') || (a.type === 'missing' && b.type === 'extra'))) {
      merged.push({ type: 'replace', user: a.user ?? b.user, expected: a.expected ?? b.expected });
      k++;
    } else merged.push(a);
  }
  return merged;
}

// 差分がスペルミスだけか、文法（語形・語順・語の過不足）の誤りかを分類
function classify(diffs) {
  const bad = diffs.filter(d => d.type !== 'same');
  if (!bad.length) return 'grammar'; // 正規化後同一だがmustInclude不一致など
  const allSpelling = bad.every(d =>
    d.type === 'replace' &&
    !isInflectionPair(d.user, d.expected) &&
    d.expected.length >= 3 &&
    levenshtein(d.user, d.expected) <= (d.expected.length >= 6 ? 2 : 1),
  );
  return allSpelling ? 'spelling' : 'grammar';
}

// 差分を日本語で説明する
export function describeDiffs(diffs, verdict) {
  const lines = [];
  for (const d of diffs) {
    if (d.type === 'replace') {
      if (verdict === 'spelling') lines.push(`スペルミス：「${d.user}」→「${d.expected}」`);
      else if (isInflectionPair(d.user, d.expected)) lines.push(`形の間違い：「${d.user}」ではなく「${d.expected}」`);
      else lines.push(`「${d.user}」ではなく「${d.expected}」`);
    } else if (d.type === 'missing') lines.push(`「${d.expected}」が足りません`);
    else if (d.type === 'extra') lines.push(`「${d.user}」は不要です`);
  }
  return lines;
}

// 並べ替え：選んだ語句から文を組み立てる
export function buildSentence(chunks, terminal = '.') {
  const s = chunks.join(' ').trim();
  if (!s) return '';
  return s.charAt(0).toUpperCase() + s.slice(1) + terminal;
}

// 選択問題：誤答の理由を推定する（問題固有の注記 → 文法別の注記 → 語形からの推測）
export function explainChoice(question, chosen, grammarInfo) {
  if (question.choiceNotes?.[chosen]) return question.choiceNotes[chosen];
  const notes = grammarInfo?.distractorNotes ?? {};
  if (notes[chosen.toLowerCase()]) return notes[chosen.toLowerCase()];
  const c = chosen.toLowerCase(), a = question.answer.toLowerCase();
  if (isInflectionPair(c, a)) {
    if (a.length > c.length && /s$/.test(a)) return `主語が三人称単数（he・she・itなど）なので、「${chosen}」ではなく「${question.answer}」の形にします。`;
    if (c.length > a.length && /s$/.test(c)) return `この文では動詞にsを付けない形（${question.answer}）を使います。`;
  }
  if (/ing$/.test(c)) return `「${chosen}」（-ing形）はこの文では使えません。`;
  return `この文に合うのは「${question.answer}」です。`;
}

// 並べ替え：最初に表示する語句の大文字小文字（文頭の大文字をヒントにしない）
const LOWERABLE = new Set(['he', 'she', 'it', 'we', 'they', 'you', 'this', 'that', 'these', 'those', 'my', 'your', 'his', 'her', 'our', 'their', 'its', 'the', 'a', 'an', 'do', 'does', 'did', 'is', 'are', 'am', 'was', 'were', 'what', 'where', 'who', 'when', 'why', 'how', 'there', 'every', 'can', 'will', 'everyone']);
export function displayChunk(chunk) {
  const first = chunk.split(' ')[0];
  if (LOWERABLE.has(first.toLowerCase()) && first !== first.toLowerCase()) {
    return chunk.charAt(0).toLowerCase() + chunk.slice(1);
  }
  return chunk;
}

export function terminalOf(sentence) {
  const m = sentence.trim().match(/[.?!]$/);
  return m ? m[0] : '.';
}
