// 問題データの検証。問題を追加したら `npm run validate` を実行してください。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize, judge } from '../js/learning/judge.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));

export function validateAll() {
  const errors = [];
  const grammar = read('grammar.json').grammar;
  const worlds = read('worlds.json');
  const gIds = new Set(grammar.map(g => g.id));
  const index = read('questions/index.json');
  const questions = index.files.flatMap(f => read(`questions/${f}`).questions.map(q => ({ ...q, __file: f })));
  const ids = new Set();
  const sorted = s => normalize(s).split(' ').sort().join(' ');

  for (const q of questions) {
    const E = msg => errors.push(`[${q.__file} ${q.id}] ${msg}`);
    if (!q.id) E('id がありません');
    if (ids.has(q.id)) E('id が重複しています');
    ids.add(q.id);
    if (!['reorder', 'choice', 'fix'].includes(q.type)) E(`未対応の type: ${q.type}`);
    if (!gIds.has(q.category)) E(`未定義の category: ${q.category}`);
    for (const t of q.grammarTags ?? []) if (!gIds.has(t)) E(`未定義の grammarTag: ${t}`);
    if (!(q.grammarTags ?? []).includes(q.category)) E('grammarTags に category が含まれていません');
    if (!q.questionJa) E('questionJa がありません');
    if (!q.explanationJa) E('explanationJa がありません');
    if (!(q.difficulty >= 1 && q.difficulty <= 5)) E('difficulty は1〜5');
    if (!Array.isArray(q.acceptedAnswers) || !q.acceptedAnswers.length) { E('acceptedAnswers がありません'); continue; }
    for (const a of q.acceptedAnswers) if (!/[.?!]$/.test(a.trim())) E(`正解文の末尾に句読点がありません: ${a}`);

    if (q.type === 'reorder') {
      if (!Array.isArray(q.words) || q.words.length < 2) { E('words が2つ以上必要'); continue; }
      const built = q.words.join(' ');
      if (normalize(built) !== normalize(q.acceptedAnswers[0])) E(`words の順に並べた文が acceptedAnswers[0] と一致しません: ${built}`);
      for (const a of q.acceptedAnswers) if (sorted(a) !== sorted(built)) E(`別解が words だけで作れません: ${a}`);
      for (const x of q.extraWords ?? []) if (q.words.includes(x)) E(`extraWords と words が重複: ${x}`);
      if (q.structure && q.structure.length !== q.words.length) E('structure の数が words と一致しません');
    }
    if (q.type === 'choice') {
      if ((q.sentence?.match(/___/g) ?? []).length !== 1) E('sentence に ___ がちょうど1つ必要');
      if (!q.choices?.includes(q.answer)) E('answer が choices に含まれていません');
      if (new Set(q.choices).size !== q.choices?.length) E('choices が重複しています');
      if (q.sentence && normalize(q.sentence.replace('___', q.answer)) !== normalize(q.acceptedAnswers[0])) E('sentence に answer を入れた文が acceptedAnswers[0] と一致しません');
      for (const c of q.choices ?? []) if (c !== q.answer && judge(q, q.sentence.replace('___', c)).correct) E(`誤答の選択肢「${c}」でも正解になってしまいます`);
      for (const k of Object.keys(q.choiceNotes ?? {})) if (!q.choices.includes(k)) E(`choiceNotes のキー「${k}」が choices にありません`);
    }
    if (q.type === 'fix') {
      if (!q.wrongSentence) E('wrongSentence がありません');
      else if (judge(q, q.wrongSentence).correct) E('wrongSentence がそのまま正解になってしまいます');
    }
  }

  // 各ステージの問題数
  for (const w of worlds.worlds) for (const s of w.stages) {
    for (const c of s.categories) if (!gIds.has(c)) errors.push(`[worlds ${s.id}] 未定義の category: ${c}`);
    for (const e of s.enemies) if (!worlds.enemies[e]) errors.push(`[worlds ${s.id}] 未定義の enemy: ${e}`);
    const n = questions.filter(q => s.categories.includes(q.category) && q.difficulty <= (s.maxDifficulty ?? 99)).length;
    if (n < 8) errors.push(`[worlds ${s.id}] 出題候補が少なすぎます (${n}問)`);
  }
  return { errors, count: questions.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { errors, count } = validateAll();
  if (errors.length) {
    console.error(errors.join('\n'));
    console.error(`\n${errors.length} 件のエラー（${count}問中）`);
    process.exit(1);
  }
  console.log(`OK: ${count}問すべて検証に合格しました`);
}
