// 戦闘画面。ロジックは core/game.js・game/battle.js、判定は learning/judge.js に任せ、ここは表示と入力のみ。
import { h, clear, fill, bar, setBar, wait } from '../dom.js';
import { popNumber, pulse, banner, overlay, confirmDialog, toast } from '../fx.js';
import { monsterSvg } from '../monsters.js';
import { judge, buildSentence, describeDiffs, explainChoice, terminalOf } from '../../learning/judge.js';
import { prepareQuestion } from '../../learning/selector.js';
import { hintText, MAX_HINT } from '../../learning/hints.js';
import { BALANCE } from '../../config/balance.js';

const TYPE_LABEL = { reorder: '並べ替え', choice: '穴埋め', fix: '間違い修正' };

export function render(app, el, { stageId }) {
  const { game, data, speech } = app;
  const ctx = game.createStageBattle(stageId);
  if (!ctx) { app.go('home'); return; }
  const B = ctx.battle;

  // 1問ごとの状態
  const S = { prep: null, q: null, hint: 0, picked: [], answered: false, busy: false, skill: null, feedback: false };

  // ---------- レイアウト ----------
  const enemyName = h('div', { class: 'enemy-name' });
  const enemyHpBar = bar(1, 1, 'bar-enemy');
  const enemyHpText = h('span', { class: 'hp-text' });
  const countdown = h('div', { class: 'countdown', hidden: true });
  const sprite = h('div', { class: 'enemy-sprite' });
  const enemyFx = h('div', { class: 'fx-layer' });
  const wave = h('div', { class: 'wave' });
  const statusRow = h('div', { class: 'status-row' });

  const qMeta = h('div', { class: 'q-meta' });
  const qJa = h('div', { class: 'q-ja', id: 'q-ja' });
  const qBody = h('div', { class: 'q-body' });
  const hintBox = h('div', { class: 'hint-box', hidden: true, 'aria-live': 'polite' });
  const hintBtn = h('button', { class: 'btn btn-ghost', id: 'hint-btn', onclick: () => useHint() }, 'ヒント');
  const clearBtn = h('button', { class: 'btn btn-ghost', id: 'clear-btn', onclick: () => resetInput() }, 'やり直す');
  const submitBtn = h('button', { class: 'btn btn-primary', id: 'submit-btn', onclick: () => submit() }, '回答する');
  const actions = h('div', { class: 'q-actions' }, hintBtn, clearBtn, submitBtn);

  const playerHpBar = bar(B.player.hp, B.player.maxHp, 'bar-hp');
  const playerHpText = h('span', { class: 'hp-text' });
  const comboEl = h('div', { class: 'combo', id: 'combo' });
  const gaugeBar = bar(0, BALANCE.skillGauge.max, 'bar-gauge');
  const gaugeText = h('span', { class: 'small muted' });
  const skillRow = h('div', { class: 'skill-row' });
  const potionBtn = h('button', { class: 'btn btn-small', id: 'potion-btn', onclick: () => drinkPotion() });
  const playerFx = h('div', { class: 'fx-layer' });
  const sheet = h('div', { class: 'sheet', hidden: true, 'aria-live': 'polite' });

  const zone = {
    enemy: h('section', { class: 'enemy-zone' },
      h('div', { class: 'enemy-info' },
        h('div', { class: 'row between' }, enemyName, wave),
        h('div', { class: 'hp-row' }, enemyHpBar, enemyHpText),
        statusRow),
      countdown, sprite, enemyFx),
    question: h('section', { class: 'question-panel card' }, qMeta, qJa, qBody, hintBox, actions),
    player: h('section', { class: 'player-zone' },
      h('div', { class: 'row between' },
        h('div', { class: 'player-tag' }, `${game.player.name}  Lv.${game.player.level}`),
        comboEl),
      h('div', { class: 'hp-row' }, h('span', { class: 'small label-hp' }, 'HP'), playerHpBar, playerHpText),
      h('div', { class: 'hp-row' }, h('span', { class: 'small label-sp' }, 'SP'), gaugeBar, gaugeText),
      h('div', { class: 'row gap wrap' }, skillRow, potionBtn),
      playerFx),
  };

  fill(el, 
    h('header', { class: 'topbar battle-bar' },
      h('button', { class: 'btn btn-ghost btn-small', id: 'retreat-btn', onclick: () => retreat() }, '撤退'),
      h('div', { class: 'topbar-title small' }, ctx.stage.id === 'review' ? '復習ダンジョン' : `${ctx.stage.id} ${ctx.stage.name}`)),
    zone.enemy, zone.question, zone.player, sheet);

  // ---------- 表示更新 ----------
  function renderEnemy(spawn = false) {
    const e = B.enemy;
    enemyName.textContent = `${e.boss ? '👑 ' : e.elite ? '⚡ ' : ''}${e.name}  Lv.${e.level}`;
    wave.textContent = B.enemies.length > 1 ? `${B.enemyIndex + 1} / ${B.enemies.length}` : '';
    if (spawn) {
      sprite.innerHTML = monsterSvg(e.sprite, e.tint);
      sprite.className = `enemy-sprite ${e.boss ? 'boss' : ''} spawn`;
    }
    updateEnemy();
  }
  function updateEnemy() {
    const e = B.enemy;
    setBar(enemyHpBar, e.hp, e.maxHp);
    enemyHpText.textContent = `${e.hp}/${e.maxHp}`;
    countdown.hidden = !(e.attackInterval > 0) || e.defeated;
    countdown.textContent = `攻撃まで ${e.countdown}`;
    countdown.classList.toggle('urgent', e.countdown <= 1);
    clear(statusRow);
    if (e.enraged) statusRow.append(h('span', { class: 'status bad' }, '怒り'));
    if (e.defMult < 1) statusRow.append(h('span', { class: 'status good' }, 'DEF↓'));
    sprite.classList.toggle('enraged', e.enraged);
  }
  function updatePlayer() {
    setBar(playerHpBar, B.player.hp, B.player.maxHp);
    playerHpText.textContent = `${B.player.hp}/${B.player.maxHp}`;
    playerHpBar.classList.toggle('danger', B.player.hp / B.player.maxHp <= 0.3);
    setBar(gaugeBar, B.gauge, BALANCE.skillGauge.max);
    gaugeText.textContent = `${B.gauge}`;
    const mult = comboMult();
    comboEl.textContent = B.combo >= 2 ? `${B.combo} COMBO${mult > 1 ? `  攻撃×${mult}` : ''}` : '';
    comboEl.classList.toggle('hot', B.combo >= 5);
    potionBtn.textContent = `🧪 ポーション ×${game.player.potions}`;
    potionBtn.disabled = game.player.potions <= 0 || S.answered || B.player.hp >= B.player.maxHp;
    renderSkills();
  }
  function comboMult() {
    for (const r of BALANCE.comboTable) if (B.combo >= r.min) return r.mult;
    return 1;
  }
  function renderSkills() {
    clear(skillRow);
    const skills = game.unlockedSkills();
    if (!skills.length) {
      skillRow.append(h('span', { class: 'small muted' }, 'スキル：ステージ1-1クリアで解放'));
      return;
    }
    for (const sk of skills) {
      const active = S.skill?.id === sk.id;
      skillRow.append(h('button', {
        class: `skill-btn ${active ? 'active' : ''}`,
        disabled: S.answered || (!active && (B.gauge < sk.cost || !!S.skill)),
        title: sk.descJa,
        'data-skill': sk.id,
        onclick: () => toggleSkill(sk),
      }, h('span', { class: 'skill-name' }, sk.name), h('span', { class: 'skill-cost' }, `SP${sk.cost}`)));
    }
  }

  // ---------- 出題 ----------
  function newQuestion() {
    const q = game.nextQuestion(ctx, S.skill);
    S.q = q;
    S.prep = prepareQuestion(q);
    S.hint = 0;
    S.picked = [];
    S.input = null;
    S.answered = false;
    S.feedback = false;
    sheet.hidden = true;
    renderQuestion();
    updatePlayer();
  }

  function renderQuestion() {
    const q = S.q;
    const g = data.grammarById[q.category];
    fill(qMeta, 
      h('span', { class: 'tag' }, TYPE_LABEL[q.type]),
      h('span', { class: 'tag tag-grammar' }, g?.nameJa ?? q.category),
      S.skill ? h('span', { class: 'tag tag-skill' }, `${S.skill.name} 発動待機`) : null,
      ctx.kind === 'review' || game.save.review.items[q.id] ? h('span', { class: 'tag tag-review' }, '復習') : null);
    qJa.textContent = q.questionJa;
    hintBox.hidden = true;
    clear(hintBox);
    hintBtn.textContent = 'ヒント';
    hintBtn.disabled = false;
    clear(qBody);
    clearBtn.hidden = q.type === 'choice';
    submitBtn.hidden = q.type === 'choice';
    if (q.type === 'reorder') renderReorder();
    else if (q.type === 'choice') renderChoice();
    else renderFix();
  }

  function renderReorder() {
    const term = terminalOf(S.q.acceptedAnswers[0]);
    const line = h('div', { class: 'answer-line', id: 'answer-line' });
    const preview = h('div', { class: 'preview' });
    const pool = h('div', { class: 'chip-pool', id: 'chip-pool' });
    const refresh = () => {
      clear(line);
      if (!S.picked.length) line.append(h('span', { class: 'placeholder' }, '下の語句をタップして英文を組み立てよう'));
      S.picked.forEach((id, i) => {
        const c = S.prep.chips.find(x => x.id === id);
        line.append(h('button', { class: 'chip picked', 'data-chip': id, onclick: () => { if (!S.answered) { S.picked.splice(i, 1); refresh(); } } }, c.text));
      });
      const words = S.picked.map(id => S.prep.chips.find(x => x.id === id).text);
      preview.textContent = words.length ? buildSentence(words, term) : `（文末は「${term}」）`;
      clear(pool);
      S.prep.chips.forEach((c, idx) => {
        const used = S.picked.includes(c.id);
        pool.append(h('button', {
          class: `chip ${used ? 'used' : ''}`, disabled: used || S.answered, 'data-chip': c.id,
          onclick: () => { if (!S.answered && !S.picked.includes(c.id)) { S.picked.push(c.id); refresh(); } },
        }, h('span', { class: 'kbd' }, String(idx + 1)), c.text));
      });
      submitBtn.disabled = !S.picked.length || S.answered;
    };
    S.refresh = refresh;
    qBody.append(line, preview, pool);
    refresh();
  }

  function renderChoice() {
    const q = S.q;
    const [before, after] = q.sentence.split('___');
    qBody.append(h('div', { class: 'sentence' }, before, h('span', { class: 'blank' }, '＿＿'), after));
    const grid = h('div', { class: 'choice-grid' });
    S.prep.choices.forEach((c, i) => grid.append(h('button', {
      class: 'choice', 'data-choice': c, onclick: () => submit(c),
    }, h('span', { class: 'kbd' }, String(i + 1)), c)));
    qBody.append(grid);
    S.refresh = () => {};
  }

  function renderFix() {
    const q = S.q;
    const input = h('textarea', { class: 'input fix-input', id: 'fix-input', rows: 2, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off' });
    input.value = q.wrongSentence;
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });
    qBody.append(
      h('div', { class: 'small muted' }, '間違っている英文を正しく書き直そう'),
      h('div', { class: 'sentence wrong-sentence' }, q.wrongSentence),
      input);
    S.input = input;
    S.refresh = () => { submitBtn.disabled = S.answered; };
    submitBtn.disabled = false;
    if (matchMedia('(hover: hover)').matches) setTimeout(() => input.focus(), 50);
  }

  function resetInput() {
    if (S.answered) return;
    if (S.q.type === 'reorder') { S.picked = []; S.refresh(); }
    if (S.q.type === 'fix') { S.input.value = S.q.wrongSentence; S.input.focus(); }
  }

  function useHint() {
    if (S.answered || S.hint >= MAX_HINT) return;
    S.hint++;
    hintBox.hidden = false;
    clear(hintBox);
    for (let i = 1; i <= S.hint; i++) hintBox.append(h('div', { class: `hint hint-${i}` }, h('b', {}, `ヒント${i} `), hintText(i, S.q, data.grammarById[S.q.category])));
    hintBtn.textContent = S.hint >= MAX_HINT ? 'ヒント（最大）' : `ヒント ${S.hint}/${MAX_HINT}`;
    hintBtn.disabled = S.hint >= MAX_HINT;
  }

  function toggleSkill(sk) {
    if (S.answered || S.busy) return;
    if (S.skill?.id === sk.id) { S.skill = null; renderQuestion(); updatePlayer(); return; }
    if (B.gauge < sk.cost) return;
    S.skill = sk;
    toast(el, `${sk.name}：${data.grammarById[sk.grammar]?.nameJa}の問題に正解で発動！`);
    newQuestion();
  }

  function drinkPotion() {
    const healed = game.usePotion(ctx);
    if (healed > 0) {
      popNumber(playerFx, `+${healed}`, 'heal');
      pulse(zone.player, 'heal-glow', 600);
    }
    updatePlayer();
  }

  // ---------- 回答 ----------
  async function submit(choice) {
    if (S.answered || S.busy) return;
    const q = S.q;
    let answerText;
    if (q.type === 'reorder') {
      if (!S.picked.length) return;
      answerText = buildSentence(S.picked.map(id => S.prep.chips.find(x => x.id === id).raw), terminalOf(q.acceptedAnswers[0]));
    } else if (q.type === 'choice') {
      answerText = q.sentence.replace('___', choice);
    } else {
      answerText = S.input.value;
      if (!answerText.trim()) return;
    }
    const verdict = judge(q, answerText);
    const correct = q.type === 'choice' ? choice === q.answer : verdict.correct;
    S.answered = true;
    S.busy = true;
    S.refresh();
    if (q.type === 'choice') {
      for (const b of qBody.querySelectorAll('.choice')) {
        b.disabled = true;
        if (b.dataset.choice === q.answer) b.classList.add('right');
        else if (b.dataset.choice === choice) b.classList.add('wrong');
      }
    }
    if (S.input) S.input.disabled = true;
    submitBtn.disabled = true;
    hintBtn.disabled = true;
    updatePlayer();

    const skill = S.skill;
    const { events, review, assisted } = game.answer(ctx, q, { correct, hintLevel: S.hint, skill });
    S.skill = null;
    await playEvents(events);
    showFeedback({ q, correct, verdict, answerText, choice, review, assisted });
    S.busy = false;
  }

  async function playEvents(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'skill':
          await banner(el, ev.skill.name, data.grammarById[ev.skill.grammar]?.nameJa, 'banner-skill');
          break;
        case 'skillFailed':
          toast(el, `${ev.skill.name} 失敗… SP${ev.refund}が戻った`);
          break;
        case 'playerAttack':
          pulse(zone.question, 'cast', 400);
          await wait(120);
          pulse(sprite, 'hit', 420);
          popNumber(enemyFx, ev.bonus ? `${ev.damage}+${ev.bonus}` : `${ev.damage}`, ev.skill ? 'crit' : 'damage');
          if (ev.combo >= 3) popNumber(enemyFx, `${ev.combo} COMBO!`, 'combo');
          updateEnemy();
          pulse(comboEl, 'bump', 300);
          await wait(380);
          break;
        case 'shield':
          popNumber(playerFx, 'SHIELD', 'heal');
          break;
        case 'defBreak':
          popNumber(enemyFx, 'DEF DOWN', 'combo');
          updateEnemy();
          break;
        case 'enrage':
          await banner(el, `${ev.enemy.name}が怒り狂った！`, '攻撃力上昇', 'banner-danger');
          updateEnemy();
          break;
        case 'enemyDefeated':
          sprite.classList.add('defeated');
          popNumber(enemyFx, `+${ev.exp} EXP`, 'exp');
          await wait(650);
          break;
        case 'enemyAttack':
          await wait(150);
          pulse(sprite, 'lunge', 380);
          await wait(160);
          pulse(el, 'shake', 400);
          pulse(zone.player, 'hurt', 400);
          popNumber(playerFx, `-${ev.damage}`, 'hurt');
          if (ev.reason === 'interval') popNumber(enemyFx, '攻撃！', 'combo');
          updatePlayer();
          updateEnemy();
          await wait(350);
          break;
        default:
          break;
      }
    }
    updateEnemy();
    updatePlayer();
  }

  function showFeedback({ q, correct, verdict, answerText, choice, review, assisted }) {
    S.feedback = true;
    const correctSentence = correct ? (verdict.matched ?? q.acceptedAnswers[0]) : (q.type === 'choice' ? q.acceptedAnswers[0] : verdict.closest || q.acceptedAnswers[0]);
    const g = data.grammarById[q.category];
    const lines = [];
    let head, cls;
    if (correct) { head = assisted ? '正解（ヒントあり）' : '正解！'; cls = 'ok'; }
    else if (verdict.verdict === 'spelling') { head = '惜しい！スペルミス'; cls = 'near'; }
    else { head = '不正解…'; cls = 'ng'; }

    if (!correct) {
      lines.push(h('div', { class: 'fb-row' }, h('span', { class: 'fb-label' }, 'あなたの答え'), h('span', { class: 'fb-user' }, answerText)));
      if (q.type === 'choice') lines.push(h('div', { class: 'fb-note' }, explainChoice(q, choice, g)));
      else {
        const d = describeDiffs(verdict.diffs, verdict.verdict);
        if (d.length) lines.push(h('ul', { class: 'fb-diffs' }, d.slice(0, 4).map(t => h('li', {}, t))));
        if (verdict.verdict === 'spelling') lines.push(h('div', { class: 'fb-note' }, '文法は合っています。単語のつづりを確認しましょう。'));
      }
    }
    const speak = (opts) => speech.speak(correctSentence, opts);
    const speechRow = speech.supported && game.save.settings.speech ? h('div', { class: 'speech-row' },
      h('button', { class: 'btn btn-small', onclick: () => speak({}), 'aria-label': '読み上げ' }, '🔊 再生'),
      h('button', { class: 'btn btn-small', onclick: () => speak({ slow: true }), 'aria-label': 'ゆっくり読み上げ' }, '🐢 ゆっくり'),
      h('button', { class: 'btn btn-small', onclick: () => speak({ repeat: 3 }), 'aria-label': '3回繰り返し' }, '🔁 ×3'),
      h('button', { class: 'btn btn-small', onclick: () => speech.stop(), 'aria-label': '停止' }, '⏹')) : null;

    const reviewNote = review.status === 'added' ? '復習リストに登録しました（10分後から復習ダンジョンに出現）'
      : review.status === 'reset' ? '復習リストの間隔をリセットしました'
      : review.status === 'advanced' ? '復習成功！次の復習まで間隔が延びました'
      : review.status === 'graduated' ? '復習完了！この問題は復習リストから卒業です' : null;

    fill(sheet, 
      h('div', { class: `fb-head ${cls}` }, head),
      ...lines,
      h('div', { class: 'fb-row' }, h('span', { class: 'fb-label' }, '正しい英文'), h('span', { class: 'fb-answer', id: 'fb-answer' }, correctSentence)),
      speechRow,
      h('div', { class: 'fb-ja' }, q.questionJa),
      h('div', { class: 'fb-exp' }, h('b', {}, '解説 '), q.explanationJa),
      q.structure ? h('div', { class: 'structure' }, q.structure.map(s => h('div', { class: 'st-cell' }, h('div', { class: 'st-text' }, s.text), h('div', { class: 'st-role' }, s.role)))) : null,
      reviewNote ? h('div', { class: 'fb-review' }, reviewNote) : null,
      h('button', { class: 'btn btn-primary btn-lg', id: 'next-btn', onclick: () => next() }, B.isOver ? '結果を見る' : B.enemy.defeated ? '次の敵へ' : '次の問題へ'));
    sheet.hidden = false;
    sheet.className = `sheet ${cls}`;
    requestAnimationFrame(() => sheet.querySelector('#next-btn')?.focus({ preventScroll: true }));
    if (correct && game.save.settings.autoSpeak) speak({});
  }

  async function next() {
    if (!S.feedback || S.busy) return;
    S.feedback = false;
    sheet.hidden = true;
    speech.stop();
    if (B.isOver) return finish();
    if (B.enemy.defeated) {
      B.nextEnemy();
      renderEnemy(true);
      if (B.enemy.boss) await bossIntro();
    }
    newQuestion();
  }

  async function bossIntro() {
    await overlay(el, { title: 'WARNING', sub: `${B.enemy.name} が現れた！`, cls: 'boss-intro', button: '戦う', body: h('div', { class: 'small muted' }, `${B.enemy.attackInterval}ターンごとに攻撃してくる。HPが半分を切ると怒り状態に…`) });
  }

  function finish() {
    const summary = game.finishBattle(ctx);
    app.go('result', { summary, stageId: ctx.stage.id, stageName: ctx.stage.id === 'review' ? '復習ダンジョン' : `${ctx.stage.id} ${ctx.stage.name}` });
  }

  async function retreat() {
    if (S.busy) return;
    const ok = await confirmDialog(el, { title: '撤退しますか？', sub: 'ここまでに得た経験値とゴールドは持ち帰れます。', ok: '撤退する', cancel: '戦い続ける' });
    if (ok) finish();
  }

  // ---------- キーボード操作（PC） ----------
  const onKey = e => {
    if (el.querySelector('.overlay')) return;
    const inInput = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
    if (S.feedback) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); }
      return;
    }
    if (S.answered || inInput) return;
    const q = S.q;
    if (/^[1-9]$/.test(e.key)) {
      const i = Number(e.key) - 1;
      if (q.type === 'reorder') qBody.querySelectorAll('.chip-pool .chip')[i]?.click();
      if (q.type === 'choice') qBody.querySelectorAll('.choice')[i]?.click();
    } else if (e.key === 'Backspace' && q.type === 'reorder') {
      e.preventDefault();
      if (S.picked.length) { S.picked.pop(); S.refresh(); }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    } else if (e.key.toLowerCase() === 'h') {
      useHint();
    }
  };
  document.addEventListener('keydown', onKey);

  // テスト用フック（?debug のときのみ main.js が window.__GQ を設定）
  if (window.__GQ) window.__GQ.battle = { S, ctx };

  // ---------- 開始 ----------
  renderEnemy(true);
  updatePlayer();
  (async () => {
    if (B.enemy.boss) await bossIntro();
    newQuestion();
  })();

  return () => document.removeEventListener('keydown', onKey);
}
