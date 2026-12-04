import { h, fill, bar } from '../dom.js';
import { BALANCE } from '../../config/balance.js';
import { dueItems, allItems } from '../../learning/review.js';

export function render(app, el) {
  const { game, store } = app;
  const p = store.data.player;
  const st = game.playerStats();
  const need = BALANCE.expToNext(p.level);
  const due = dueItems(store.data.review).length;
  const reviewTotal = allItems(store.data.review).length;

  // 次に挑戦するステージ
  let next = null;
  for (const w of app.data.worlds) for (const s of w.stages) if (!next && game.isStageUnlocked(s.id) && !game.isCleared(s.id)) next = s;

  const card = (id, icon, title, sub, onclick, extra = {}) =>
    h('button', { class: `menu-card ${extra.cls ?? ''}`, id, onclick, disabled: extra.disabled }, 
      h('span', { class: 'menu-icon', 'aria-hidden': 'true' }, icon),
      h('span', { class: 'menu-text' }, h('span', { class: 'menu-title' }, title), h('span', { class: 'menu-sub' }, sub)),
      extra.badge ? h('span', { class: 'badge' }, extra.badge) : null);

  fill(el, 
    h('header', { class: 'player-card card' },
      h('div', { class: 'row between' },
        h('div', {},
          h('div', { class: 'player-name' }, p.name),
          h('div', { class: 'player-level' }, `Lv.${p.level}`)),
        h('div', { class: 'right' },
          h('div', { class: 'gold' }, `${p.gold.toLocaleString()} G`),
          h('div', { class: 'muted small' }, `ポーション ×${p.potions}`))),
      h('div', { class: 'exp-row' }, h('span', { class: 'small muted' }, 'EXP'), bar(p.exp, need, 'bar-exp'), h('span', { class: 'small muted' }, `${p.exp}/${need}`)),
      h('div', { class: 'stat-chips' },
        h('span', {}, `HP ${st.maxHp}`), h('span', {}, `ATK ${st.atk}`), h('span', {}, `DEF ${st.def}`),
        store.data.stats.streak.count > 0 ? h('span', { class: 'streak' }, `🔥 ${store.data.stats.streak.count}日連続`) : null)),
    h('nav', { class: 'menu-grid' },
      card('menu-adventure', '⚔️', '冒険', next ? `次：${next.id} ${next.name}` : 'ワールド1 制覇！', () => app.go('stages'), { cls: 'menu-main' }),
      card('menu-review', '🌀', '復習ダンジョン',
        reviewTotal ? `復習待ち ${due} / 登録 ${reviewTotal}` : '間違えた問題がここに集まります',
        () => app.go('battle', { stageId: 'review' }), { disabled: reviewTotal === 0, badge: due ? `${due}` : null }),
      card('menu-records', '📜', '学習記録', '文法習熟度・成績・復習リスト', () => app.go('records')),
      card('menu-shop', '🧪', '道具屋', `ポーション ${BALANCE.potion.price}G`, () => app.go('shop')),
      card('menu-settings', '⚙️', '設定', '音声・セーブデータ', () => app.go('settings')),
    ),
    h('p', { class: 'muted small center footer-note' }, '英文図鑑・装備・ミッションなどは今後のアップデートで追加予定'),
  );
}
