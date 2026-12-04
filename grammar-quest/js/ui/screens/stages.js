import { h, fill } from '../dom.js';

const KIND = { normal: '', elite: '強敵', boss: 'BOSS' };

export function render(app, el) {
  const { game, data } = app;
  const list = [];
  for (const w of data.worlds) {
    const cleared = w.stages.filter(s => game.isCleared(s.id)).length;
    list.push(h('section', { class: 'world card' },
      h('div', { class: 'world-head' },
        h('div', {}, h('div', { class: 'world-no' }, `WORLD ${w.number}`), h('h2', { class: 'world-name' }, w.name)),
        h('div', { class: 'muted small' }, `${cleared}/${w.stages.length}`)),
      h('p', { class: 'muted small' }, w.descriptionJa),
      h('div', { class: 'stage-list' }, w.stages.map(s => {
        const unlocked = game.isStageUnlocked(s.id);
        const done = game.isCleared(s.id);
        const grammar = s.categories.map(c => data.grammarById[c]?.nameJa ?? c);
        return h('button', {
          class: `stage ${s.kind} ${done ? 'cleared' : ''} ${unlocked ? '' : 'locked'}`,
          id: `stage-${s.id}`,
          disabled: !unlocked,
          onclick: () => app.go('battle', { stageId: s.id }),
        },
          h('span', { class: 'stage-id' }, s.id),
          h('span', { class: 'stage-body' },
            h('span', { class: 'stage-name' }, s.name, KIND[s.kind] ? h('span', { class: `kind kind-${s.kind}` }, KIND[s.kind]) : null),
            h('span', { class: 'stage-sub' }, unlocked ? `${grammar.length > 3 ? '総復習' : grammar.join('・')}　推奨Lv.${s.recommendedLevel}` : '前のステージをクリアで解放')),
          h('span', { class: 'stage-state', 'aria-label': done ? 'クリア済み' : unlocked ? '挑戦可能' : 'ロック' }, done ? '★' : unlocked ? '▶' : '🔒'));
      }))));
  }
  for (const u of data.upcomingWorlds) {
    list.push(h('section', { class: 'world card upcoming' },
      h('div', { class: 'world-no' }, `WORLD ${u.number}`),
      h('div', { class: 'world-name' }, u.name),
      h('div', { class: 'muted small' }, '今後のアップデートで追加予定')));
  }
  fill(el, 
    h('header', { class: 'topbar' },
      h('button', { class: 'btn btn-ghost', id: 'back-home', onclick: () => app.go('home') }, '← ホーム'),
      h('h1', { class: 'topbar-title' }, '冒険')),
    ...list);
}
