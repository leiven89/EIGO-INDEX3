import { h, fill } from '../dom.js';
import { toast } from '../fx.js';
import { BALANCE } from '../../config/balance.js';

export function render(app, el) {
  const { game } = app;
  const cfg = BALANCE.potion;
  const goldEl = h('div', { class: 'gold' });
  const countEl = h('div', {});
  const buyBtn = h('button', { class: 'btn btn-primary', id: 'buy-potion', onclick: () => {
    const r = game.buyPotion();
    toast(el, r.ok ? 'ポーションを買った！' : r.reason);
    refresh();
  } }, `買う（${cfg.price}G）`);
  const refresh = () => {
    goldEl.textContent = `所持金 ${game.player.gold.toLocaleString()} G`;
    countEl.textContent = `所持数 ${game.player.potions} / ${cfg.maxCarry}`;
    buyBtn.disabled = game.player.gold < cfg.price || game.player.potions >= cfg.maxCarry;
  };
  fill(el, 
    h('header', { class: 'topbar' },
      h('button', { class: 'btn btn-ghost', id: 'back-home', onclick: () => app.go('home') }, '← ホーム'),
      h('h1', { class: 'topbar-title' }, '道具屋')),
    h('section', { class: 'card' }, goldEl),
    h('section', { class: 'card shop-item' },
      h('div', { class: 'shop-icon', 'aria-hidden': 'true' }, '🧪'),
      h('div', { class: 'grow' },
        h('div', { class: 'menu-title' }, 'ポーション'),
        h('div', { class: 'small muted' }, `戦闘中に使うと最大HPの${Math.round(cfg.healRatio * 100)}%を回復。ターンは消費しない。`),
        countEl),
      buyBtn),
    h('p', { class: 'muted small center' }, '装備品は今後のアップデートで追加予定'));
  refresh();
}
