import { h, fill } from '../dom.js';
import { toast, confirmDialog } from '../fx.js';

export function render(app, el) {
  const { store, speech } = app;
  const st = store.data.settings;
  const saveAndToast = msg => { store.save(); toast(el, msg); };

  const nameInput = h('input', { class: 'input', id: 'name-input', maxlength: 12, value: store.data.player.name });
  const toggle = (key, label, desc) => {
    const cb = h('input', { type: 'checkbox', id: `set-${key}`, checked: !!st[key] });
    cb.addEventListener('change', () => {
      st[key] = cb.checked;
      if (key === 'effects') document.body.classList.toggle('no-fx', !cb.checked);
      saveAndToast('設定を保存しました');
    });
    return h('label', { class: 'setting-row', for: `set-${key}` }, h('span', {}, h('div', {}, label), desc ? h('div', { class: 'small muted' }, desc) : null), cb);
  };
  const rate = h('input', { type: 'range', min: '0.6', max: '1.4', step: '0.1', value: String(st.speechRate), id: 'set-rate' });
  const rateLabel = h('span', { class: 'small' }, `${st.speechRate}x`);
  rate.addEventListener('input', () => { rateLabel.textContent = `${rate.value}x`; });
  rate.addEventListener('change', () => { st.speechRate = Number(rate.value); saveAndToast('読み上げ速度を保存しました'); });

  const io = h('textarea', { class: 'input mono', rows: 4, id: 'save-io', placeholder: 'エクスポートしたセーブデータ（JSON）を貼り付けてインポート' });

  fill(el, 
    h('header', { class: 'topbar' },
      h('button', { class: 'btn btn-ghost', id: 'back-home', onclick: () => app.go('home') }, '← ホーム'),
      h('h1', { class: 'topbar-title' }, '設定')),
    h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, 'プレイヤー名'),
      h('div', { class: 'row gap' }, nameInput, h('button', { class: 'btn', onclick: () => {
        const n = nameInput.value.trim();
        if (!n) return toast(el, '名前を入力してください');
        store.data.player.name = n;
        saveAndToast('名前を変更しました');
      } }, '変更'))),
    h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, '音声読み上げ'),
      speech.supported ? null : h('p', { class: 'small bad-text' }, 'このブラウザは音声読み上げに対応していません。'),
      toggle('speech', '読み上げボタンを表示', '解説画面で英文を読み上げます'),
      toggle('autoSpeak', '正解時に自動で読み上げ'),
      h('div', { class: 'setting-row' }, h('span', {}, '読み上げ速度'), h('span', { class: 'row gap' }, rate, rateLabel)),
      h('button', { class: 'btn btn-small', onclick: () => speech.speak('He plays soccer every day.') }, '🔊 テスト再生')),
    h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, '表示'),
      toggle('effects', '演出アニメーション', 'オフにすると揺れや点滅を減らします')),
    h('section', { class: 'card' },
      h('h2', { class: 'section-title' }, 'セーブデータ'),
      h('p', { class: 'small muted' }, 'セーブデータはこのブラウザ内（localStorage）に自動保存されます。別の端末に移すときはエクスポート／インポートを使ってください。'),
      io,
      h('div', { class: 'row gap wrap' },
        h('button', { class: 'btn', id: 'export-btn', onclick: async () => {
          io.value = store.exportJson();
          io.select();
          try { await navigator.clipboard.writeText(io.value); toast(el, 'クリップボードにコピーしました'); } catch { toast(el, '上の欄からコピーしてください'); }
        } }, 'エクスポート'),
        h('button', { class: 'btn', id: 'import-btn', onclick: async () => {
          if (!io.value.trim()) return toast(el, 'インポートするデータを貼り付けてください');
          const ok = await confirmDialog(el, { title: 'インポートしますか？', sub: '現在のセーブデータは上書きされます。', ok: 'インポート' });
          if (!ok) return;
          try { store.importJson(io.value.trim()); toast(el, 'インポートしました'); app.go('home'); }
          catch (e) { toast(el, `読み込めませんでした：${e.message}`, 3500); }
        } }, 'インポート'))),
    h('section', { class: 'card danger-zone' },
      h('h2', { class: 'section-title' }, 'データ初期化'),
      h('button', { class: 'btn btn-danger', id: 'reset-btn', onclick: async () => {
        const ok = await confirmDialog(el, { title: '本当に初期化しますか？', sub: 'レベル・進行状況・学習記録がすべて消えます。元に戻せません。', ok: '初期化する', danger: true });
        if (!ok) return;
        store.reset();
        app.go('title');
      } }, 'セーブデータを初期化')),
    h('p', { class: 'muted small center' }, 'GRAMMAR QUEST v0.1 (Phase 1)'),
  );
}
