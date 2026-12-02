import { h, fill, bar, formatDuration } from '../dom.js';
import { masteryPercent, masteryRank, accuracy, strengths } from '../../learning/mastery.js';
import { allItems, dueItems } from '../../learning/review.js';

export function render(app, el) {
  const { data, store, speech } = app;
  const s = store.data.stats;
  const m = store.data.mastery;
  const accAll = s.totalAnswers ? Math.round((s.totalCorrect / s.totalAnswers) * 100) : 0;
  const rows = data.grammar.map(g => {
    const rec = m[g.id];
    const pct = masteryPercent(rec, data.tagPool[g.id]);
    const rank = masteryRank(pct, rec?.attempts ?? 0);
    return { g, rec, pct, rank };
  });
  const mastered = rows.filter(r => r.rank.level === 5).length;
  const { strong, weak } = strengths(m);
  const name = tag => data.grammarById[tag]?.nameJa ?? tag;
  const reviews = allItems(store.data.review);
  const due = dueItems(store.data.review).length;

  fill(el, 
    h('header', { class: 'topbar' },
      h('button', { class: 'btn btn-ghost', id: 'back-home', onclick: () => app.go('home') }, '← ホーム'),
      h('h1', { class: 'topbar-title' }, '学習記録')),
    h('section', { class: 'card result-stats' },
      stat('総回答数', s.totalAnswers), stat('総正解数', s.totalCorrect), stat('正答率', `${accAll}%`),
      stat('最高コンボ', s.bestCombo), stat('倒した敵', s.enemiesDefeated), stat('学習時間', formatDuration(s.playTimeMs)),
      stat('連続学習', `${s.streak.count}日`), stat('マスター文法', `${mastered}/${rows.length}`)),
    h('section', { class: 'card' },
      h('div', { class: 'row gap wrap' },
        h('span', { class: 'pill good' }, `得意：${strong ? `${name(strong.tag)}（${Math.round(strong.acc * 100)}%）` : '—'}`),
        h('span', { class: 'pill bad' }, `苦手：${weak ? `${name(weak.tag)}（${Math.round(weak.acc * 100)}%）` : '—'}`)),
      h('p', { class: 'small muted' }, '※ 5問以上回答した文法から判定します')),
    h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, '文法習熟度'),
      h('p', { class: 'small muted' }, '色々な問題に自力で正解し、日を空けて復習するほど上がります。同じ問題の繰り返しだけでは最大になりません。'),
      h('div', { class: 'mastery-list' }, rows.map(({ g, rec, pct, rank }) => h('div', { class: 'mastery-row' },
        h('div', { class: 'row between' },
          h('span', { class: 'mastery-name' }, g.nameJa),
          h('span', { class: `rank rank-${rank.level}` }, `Lv.${rank.level} ${rank.name}`)),
        h('div', { class: 'hp-row' }, bar(pct, 100, 'bar-mastery'), h('span', { class: 'small' }, `${pct}%`)),
        h('div', { class: 'small muted' }, rec ? `正答率 ${Math.round(accuracy(rec) * 100)}%（${rec.correct}/${rec.attempts}）・正解した問題 ${Object.keys(rec.solved).length}種` : 'まだ回答していません'))))),
    h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, `復習リスト（${reviews.length}問・復習待ち${due}問）`),
      reviews.length ? h('ul', { class: 'missed-list' }, reviews.slice(0, 30).map(it => {
        const q = data.questionById[it.qid];
        if (!q) return null;
        const dueIn = it.due - Date.now();
        return h('li', {},
          h('div', { class: 'missed-en' }, q.acceptedAnswers[0],
            speech.supported && store.data.settings.speech ? h('button', { class: 'btn btn-ghost btn-small', onclick: () => speech.speak(q.acceptedAnswers[0]), 'aria-label': '読み上げ' }, '🔊') : null),
          h('div', { class: 'small muted' }, `${q.questionJa}　${dueIn <= 0 ? '復習できます' : `次の復習まで ${fmt(dueIn)}`}　段階 ${it.stage + 1}/6`));
      })) : h('p', { class: 'muted small' }, '間違えた問題はここに登録され、10分後・1日後・3日後…と間隔をあけて復習ダンジョンに出題されます。'),
      reviews.length ? h('button', { class: 'btn btn-primary', onclick: () => app.go('battle', { stageId: 'review' }) }, '復習ダンジョンへ') : null),
  );
}

function stat(label, value) {
  return h('div', { class: 'stat' }, h('div', { class: 'stat-label' }, label), h('div', { class: 'stat-value' }, String(value)));
}
function fmt(ms) {
  const m = Math.ceil(ms / 60000);
  if (m < 60) return `${m}分`;
  const hr = Math.round(m / 60);
  if (hr < 24) return `${hr}時間`;
  return `${Math.round(hr / 24)}日`;
}
