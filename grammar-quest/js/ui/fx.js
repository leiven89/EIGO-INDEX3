// 演出（ダメージ数値・揺れ・バナー・オーバーレイ）
import { h, wait } from './dom.js';

let effectsOn = () => true;
export function setEffectsProvider(fn) { effectsOn = fn; }

export function popNumber(layer, text, kind = 'damage') {
  if (!layer) return;
  const el = h('div', { class: `pop pop-${kind}` }, text);
  el.style.left = `${40 + Math.random() * 20}%`;
  layer.append(el);
  setTimeout(() => el.remove(), 1200);
}

export function pulse(el, cls, ms = 450) {
  if (!el || !effectsOn()) return;
  el.classList.remove(cls);
  void el.offsetWidth; // reflow でアニメーションを再始動
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

/** 画面中央のバナー（スキル発動など） */
export async function banner(root, title, sub = '', cls = '') {
  const el = h('div', { class: `banner ${cls}` }, h('div', { class: 'banner-title' }, title), sub ? h('div', { class: 'banner-sub' }, sub) : null);
  root.append(el);
  await wait(effectsOn() ? 1100 : 500);
  el.remove();
}

/** タップで閉じるオーバーレイ（レベルアップ・ボス登場・図鑑登録など） */
export function overlay(root, { title, sub = '', body = null, cls = '', button = 'OK', autoClose = 0 }) {
  return new Promise(resolve => {
    const close = () => { el.remove(); document.removeEventListener('keydown', onKey); resolve(); };
    const onKey = e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') { e.preventDefault(); close(); } };
    const el = h('div', { class: `overlay ${cls}`, role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'overlay-card' },
        h('div', { class: 'overlay-title' }, title),
        sub ? h('div', { class: 'overlay-sub' }, sub) : null,
        body,
        button ? h('button', { class: 'btn btn-primary', onclick: close }, button) : null,
      ));
    root.append(el);
    setTimeout(() => document.addEventListener('keydown', onKey), 250);
    if (autoClose) setTimeout(close, autoClose);
  });
}

export function toast(root, text, ms = 2200) {
  const el = h('div', { class: 'toast', role: 'status' }, text);
  root.append(el);
  setTimeout(() => el.classList.add('out'), ms - 300);
  setTimeout(() => el.remove(), ms);
}

/** スタイル付き確認ダイアログ。true/false を返す */
export function confirmDialog(root, { title, sub = '', ok = 'OK', cancel = 'キャンセル', danger = false }) {
  return new Promise(resolve => {
    const done = v => { el.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') done(false); };
    const el = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'overlay-card' },
        h('div', { class: 'overlay-title small' }, title),
        sub ? h('div', { class: 'overlay-sub' }, sub) : null,
        h('div', { class: 'row gap' },
          h('button', { class: 'btn', onclick: () => done(false) }, cancel),
          h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, onclick: () => done(true), 'data-confirm': 'ok' }, ok))));
    root.append(el);
    document.addEventListener('keydown', onKey);
  });
}
