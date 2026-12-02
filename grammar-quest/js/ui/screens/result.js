import { h, fill } from '../dom.js';
import { overlay } from '../fx.js';
import { BALANCE } from '../../config/balance.js';

const TITLES = { win: ['VICTORY', 'ステージクリア！'], lose: ['DEFEAT', '力尽きた…でも経験は無駄にならない'], retreat: ['RETREAT', '撤退した'] };

export function render(app, el, { summary, stageId, stageName }) {
  const { data, speech, game } = app;
  const [title, sub] = TITLES[summary.result] ?? TITLES.retreat;
  const acc = summary.answered ? Math.round((summary.correct / summary.answered) * 100) : 0;
  const p = game.player;

  const missed = summary.missed.map(id => data.questionById[id]).filter(Boolean);
  fill(el, 
    h('div', { class: `result-head ${summary.result}` },
      h('div', { class: 'result-title' }, title),
      h('div', { class: 'muted' }, stageName),
      h('div', { class: 'result-sub' }, sub)),
    h('section', { class: 'card result-stats' },
      stat('獲得EXP', `+${summary.exp}`),
      stat('獲得ゴールド', `+${summary.gold} G`),
      stat('正解数', `${summary.correct} / ${summary.answered}`),
      stat('正答率', `${acc}%`),
      stat('最大コンボ', `${summary.maxCombo}`),
      stat('現在のレベル', `Lv.${p.level}  (${p.exp}/${BALANCE.expToNext(p.level)})`)),
    summary.firstClear ? h('div', { class: 'card notice good' }, '初回クリアボーナス：ゴールド1.5倍！') : null,
    missed.length ? h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, '復習リストに追加された問題'),
      h('ul', { class: 'missed-list' }, missed.map(q => h('li', {},
        h('div', { class: 'missed-en' }, q.acceptedAnswers[0],
          speech.supported && game.save.settings.speech ? h('button', { class: 'btn btn-ghost btn-small', onclick: () => speech.speak(q.acceptedAnswers[0]), 'aria-label': '読み上げ' }, '🔊') : null),
        h('div', { class: 'small muted' }, q.questionJa),
        h('div', { class: 'small' }, q.explanationJa))))) : null,
    h('div', { class: 'col gap' },
      stageId !== 'review' || Object.keys(game.save.review.items).length
        ? h('button', { class: 'btn btn-primary btn-lg', id: 'retry-btn', onclick: () => app.go('battle', { stageId }) }, summary.result === 'win' ? 'もう一度挑戦' : '再挑戦')
        : null,
      h('button', { class: 'btn', id: 'to-stages', onclick: () => app.go('stages') }, 'ステージ選択へ'),
      h('button', { class: 'btn btn-ghost', id: 'to-home', onclick: () => app.go('home') }, 'ホームへ')),
  );

  // 演出：レベルアップ → スキル解放 → ステージ解放
  (async () => {
    const lv = summary.level;
    if (lv.levelsGained > 0) {
      await overlay(el, {
        title: 'LEVEL UP!', sub: `Lv.${lv.from} → Lv.${lv.to}`, cls: 'levelup',
        body: h('div', { class: 'lv-stats' },
          row('最大HP', lv.statsBefore.maxHp, lv.statsAfter.maxHp),
          row('攻撃力', lv.statsBefore.atk, lv.statsAfter.atk),
          row('防御力', lv.statsBefore.def, lv.statsAfter.def)),
      });
    }
    if (summary.unlocked.skill) {
      const s = summary.unlocked.skill;
      await overlay(el, { title: 'NEW SKILL', sub: s.name, cls: 'skill-unlock', body: h('div', { class: 'small' }, s.descJa, h('br'), `消費SP ${s.cost}`) });
    }
    if (summary.unlocked.stage) {
      await overlay(el, { title: 'STAGE UNLOCKED', sub: `${summary.unlocked.stage.id} ${summary.unlocked.stage.name}`, cls: 'stage-unlock' });
    }
  })();
}

function stat(label, value) {
  return h('div', { class: 'stat' }, h('div', { class: 'stat-label' }, label), h('div', { class: 'stat-value' }, value));
}
function row(label, a, b) {
  return h('div', { class: 'lv-row' }, h('span', {}, label), h('span', {}, `${a} → `, h('b', {}, b), h('span', { class: 'up' }, ` (+${b - a})`)));
}
