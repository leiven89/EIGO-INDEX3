import { h, fill } from '../dom.js';

export function render(app, el) {
  const input = h('input', { class: 'input', id: 'player-name', maxlength: 12, placeholder: '冒険者の名前', autocomplete: 'off', value: '' });
  const err = h('div', { class: 'form-error' });
  const start = () => {
    const name = input.value.trim();
    if (!name) { err.textContent = '名前を入力してください'; input.focus(); return; }
    app.store.data.player.name = name;
    app.store.save();
    app.go('home');
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') start(); });
  fill(el, 
    h('div', { class: 'title-wrap' },
      h('div', { class: 'title-runes', 'aria-hidden': 'true' }, 'S V O · be · do · not · ?'),
      h('h1', { class: 'logo' }, 'GRAMMAR', h('br'), 'QUEST'),
      h('p', { class: 'logo-ja' }, 'グラマークエスト'),
      h('p', { class: 'catch' }, '言葉を組み立て、世界を攻略せよ。'),
      h('div', { class: 'card title-card' },
        h('label', { for: 'player-name', class: 'label' }, 'あなたの名前'),
        input, err,
        h('button', { class: 'btn btn-primary btn-lg', id: 'start-btn', onclick: start }, '冒険を始める')),
      h('p', { class: 'muted small center' }, '英文を正しく組み立てると、攻撃が発動する。'),
    ),
  );
  setTimeout(() => input.focus(), 50);
}
