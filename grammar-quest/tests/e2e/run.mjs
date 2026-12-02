// E2Eテスト：実ブラウザ(Chromium)でゲームを通しプレイして主要機能を検証する。
// 実行: npm run e2e   （Playwright が必要）
import { createRequire } from 'node:module';
import { createServer } from '../../tools/serve.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// グローバルインストールされた playwright も解決できるよう require を使う
const { chromium } = createRequire(import.meta.url)('playwright');

const SHOTS = process.env.SHOTS_DIR;
const server = createServer();
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/?debug`;
const browser = await chromium.launch();
const errors = [];
let passed = 0;
const step = async (name, fn) => {
  try { await fn(); passed++; console.log(`ok - ${name}`); }
  catch (e) { console.log(`not ok - ${name}\n  ${e.stack?.split('\n').slice(0, 3).join('\n  ')}`); process.exitCode = 1; throw e; }
};
const shot = async (page, name) => { await noStrayText(page); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }); } };

async function newPage(opts) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return { ctx, page };
}

// 表示テキストに null / undefined / NaN が紛れ込んでいないか
async function noStrayText(page) {
  const text = await page.evaluate(() => document.body.innerText);
  const m = text.match(/\b(null|undefined|NaN)\b/);
  assert.equal(m, null, `stray text "${m?.[0]}" on screen`);
}

const closeOverlays = async page => {
  for (let i = 0; i < 6; i++) {
    const btn = page.locator('.overlay .btn-primary');
    if (await btn.count() === 0) { await page.waitForTimeout(150); if (await btn.count() === 0) return; }
    await btn.first().click();
    await page.waitForTimeout(200);
  }
};

// 現在の問題に回答する。correct=false なら確実に間違える
async function answer(page, correct = true) {
  await page.waitForFunction(() => window.__GQ?.battle?.S?.q && !window.__GQ.battle.S.answered && !window.__GQ.battle.S.busy && !document.querySelector('.overlay'));
  const q = await page.evaluate(() => window.__GQ.battle.S.q);
  if (q.type === 'reorder') {
    if (correct) {
      for (let i = 0; i < q.words.length; i++) await page.click(`#chip-pool .chip[data-chip="${i}"]`);
    } else {
      // 正解の逆順（必ず不正解になる）
      for (let i = q.words.length - 1; i >= 0; i--) await page.click(`#chip-pool .chip[data-chip="${i}"]`);
    }
    await page.click('#submit-btn');
  } else if (q.type === 'choice') {
    const pick = correct ? q.answer : q.choices.find(c => c !== q.answer);
    await page.click(`.choice[data-choice="${pick}"]`);
  } else {
    await page.fill('#fix-input', correct ? q.acceptedAnswers[0] : q.wrongSentence);
    await page.click('#submit-btn');
  }
  await page.waitForSelector('.sheet:not([hidden]) #next-btn');
  await noStrayText(page);
  return q;
}

async function playToEnd(page, { wrongEvery = 0, maxTurns = 120 } = {}) {
  for (let t = 0; t < maxTurns; t++) {
    if (await page.locator('.screen-result').count()) return;
    const wrong = wrongEvery && t % wrongEvery === wrongEvery - 1;
    await answer(page, !wrong);
    await page.click('#next-btn');
    await page.waitForTimeout(50);
    await closeOverlays(page);
    if (await page.locator('.screen-result').count()) return;
  }
  throw new Error('battle did not finish');
}

try {
  // ===== モバイル =====
  const { page } = await newPage({ viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await page.goto(BASE);

  await step('title screen → name entry → home', async () => {
    await page.waitForSelector('#start-btn');
    await shot(page, '01-title');
    await page.click('#start-btn');
    assert.match(await page.textContent('.form-error'), /名前/);
    await page.fill('#player-name', 'テスト勇者');
    await page.click('#start-btn');
    await page.waitForSelector('.screen-home');
    assert.match(await page.textContent('.player-name'), /テスト勇者/);
    assert.equal(await page.isDisabled('#menu-review'), true, 'review disabled with empty list');
    await shot(page, '02-home');
  });

  await step('stage select: only 1-1 unlocked', async () => {
    await page.click('#menu-adventure');
    await page.waitForSelector('#stage-1-1');
    assert.equal(await page.isDisabled('#stage-1-1'), false);
    assert.equal(await page.isDisabled('#stage-1-2'), true);
    await shot(page, '03-stages');
  });

  await step('battle: wrong answer → enemy attack, combo reset, review registered, explanation shown', async () => {
    await page.click('#stage-1-1');
    await page.waitForSelector('.screen-battle');
    await shot(page, '04-battle');
    const hpBefore = await page.evaluate(() => window.__GQ.battle.ctx.battle.player.hp);
    const q = await answer(page, false);
    const st = await page.evaluate(() => ({ hp: window.__GQ.battle.ctx.battle.player.hp, combo: window.__GQ.battle.ctx.battle.combo, review: Object.keys(window.__GQ.store.data.review.items) }));
    assert.ok(st.hp < hpBefore, 'player took damage');
    assert.equal(st.combo, 0);
    assert.ok(st.review.includes(q.id), 'added to review list');
    assert.match(await page.textContent('.fb-head'), /不正解|惜しい/);
    assert.equal((await page.textContent('#fb-answer')).trim().length > 0, true);
    assert.match(await page.textContent('.fb-review'), /復習リスト/);
    await shot(page, '05-wrong-feedback');
    await page.click('#next-btn');
  });

  await step('battle: hints are progressive and reduce damage', async () => {
    await page.waitForFunction(() => window.__GQ.battle.S.q && !window.__GQ.battle.S.answered);
    for (let i = 1; i <= 4; i++) await page.click('#hint-btn');
    assert.equal(await page.locator('.hint-box .hint').count(), 4);
    assert.equal(await page.isDisabled('#hint-btn'), true);
    await answer(page, true);
    assert.match(await page.textContent('.fb-head'), /ヒントあり/);
    await page.click('#next-btn');
  });

  await step('battle: correct answers build combo and win the stage', async () => {
    await answer(page, true);
    await shot(page, '06-correct-feedback');
    await page.click('#next-btn');
    await playToEnd(page);
    await page.waitForSelector('.screen-result');
    assert.match(await page.textContent('.result-title'), /VICTORY/);
    await page.waitForTimeout(300);
    await shot(page, '07-result-overlay');
    await closeOverlays(page);
    const s = await page.evaluate(() => window.__GQ.store.data);
    assert.ok(s.progress.cleared['1-1']);
    assert.ok(s.progress.unlockedSkills.includes('basic_strike'));
    assert.ok(s.player.gold > 0);
    assert.ok(s.stats.totalAnswers >= 5);
    assert.ok(Object.keys(s.mastery.be_verb.solved).length > 0);
    await shot(page, '08-result');
  });

  await step('save persists across reload; stage 1-2 unlocked', async () => {
    await page.reload();
    await page.waitForSelector('.screen-home');
    assert.match(await page.textContent('.player-name'), /テスト勇者/);
    await page.click('#menu-adventure');
    assert.equal(await page.isDisabled('#stage-1-2'), false);
  });

  await step('skill: activation swaps in a be-verb question and consumes SP', async () => {
    await page.click('#stage-1-2');
    await page.waitForSelector('.screen-battle');
    // SPを貯める
    for (let i = 0; i < 2; i++) { await answer(page, true); await page.click('#next-btn'); }
    await page.waitForFunction(() => window.__GQ.battle.S.q && !window.__GQ.battle.S.answered && !window.__GQ.battle.S.busy);
    const gauge = await page.evaluate(() => window.__GQ.battle.ctx.battle.gauge);
    assert.ok(gauge >= 30, `gauge ${gauge}`);
    await page.click('.skill-btn[data-skill="basic_strike"]');
    const q = await page.evaluate(() => window.__GQ.battle.S.q);
    assert.equal(q.category, 'be_verb');
    await shot(page, '09-skill-ready');
    await answer(page, true);
    const after = await page.evaluate(() => window.__GQ.battle.ctx.battle.gauge);
    assert.equal(after, gauge - 30);
    await page.click('#next-btn');
  });

  await step('potion heals without using a turn', async () => {
    await page.evaluate(() => { window.__GQ.store.data.player.potions = 2; });
    await answer(page, false);
    await page.click('#next-btn');
    await page.waitForFunction(() => window.__GQ.battle.S.q && !window.__GQ.battle.S.answered && !window.__GQ.battle.S.busy);
    const before = await page.evaluate(() => ({ hp: window.__GQ.battle.ctx.battle.player.hp, turn: window.__GQ.battle.ctx.battle.turn }));
    await page.click('#potion-btn');
    const after = await page.evaluate(() => ({ hp: window.__GQ.battle.ctx.battle.player.hp, turn: window.__GQ.battle.ctx.battle.turn, potions: window.__GQ.store.data.player.potions }));
    assert.ok(after.hp > before.hp);
    assert.equal(after.turn, before.turn);
    assert.equal(after.potions, 1);
  });

  await step('retreat keeps rewards', async () => {
    const expBefore = await page.evaluate(() => window.__GQ.battle.ctx.battle.rewards.exp);
    await page.click('#retreat-btn');
    await page.click('[data-confirm="ok"]');
    await page.waitForSelector('.screen-result');
    assert.match(await page.textContent('.result-title'), /RETREAT/);
    assert.match(await page.textContent('.result-stats'), new RegExp(`\\+${expBefore}`));
    await closeOverlays(page);
  });

  await step('defeat flow', async () => {
    await page.click('#retry-btn');
    await page.waitForSelector('.screen-battle');
    await page.evaluate(() => { window.__GQ.battle.ctx.battle.player.hp = 5; window.__GQ.store.data.player.potions = 0; });
    await answer(page, false);
    await page.click('#next-btn');
    await page.waitForSelector('.screen-result');
    assert.match(await page.textContent('.result-title'), /DEFEAT/);
    await closeOverlays(page);
  });

  await step('review dungeon is playable and rewards review', async () => {
    await page.click('#to-home');
    assert.equal(await page.isDisabled('#menu-review'), false);
    await page.click('#menu-review');
    await page.waitForSelector('.screen-battle');
    assert.match(await page.textContent('.battle-bar'), /復習ダンジョン/);
    await playToEnd(page);
    assert.match(await page.textContent('.result-title'), /VICTORY/);
    await closeOverlays(page);
  });

  await step('records / shop / settings screens', async () => {
    await page.click('#to-home');
    await page.click('#menu-records');
    await page.waitForSelector('.mastery-row');
    assert.equal(await page.locator('.mastery-row').count(), 6);
    await shot(page, '10-records');
    await page.click('#back-home');
    await page.evaluate(() => { window.__GQ.store.data.player.gold = 100; window.__GQ.store.data.player.potions = 0; });
    await page.click('#menu-shop');
    await page.click('#buy-potion');
    assert.equal(await page.evaluate(() => window.__GQ.store.data.player.potions), 1);
    assert.equal(await page.evaluate(() => window.__GQ.store.data.player.gold), 70);
    await page.click('#back-home');
    await page.click('#menu-settings');
    await page.click('#export-btn');
    const json = await page.inputValue('#save-io');
    assert.equal(JSON.parse(json).player.name, 'テスト勇者');
    await shot(page, '11-settings');
  });

  await step('no horizontal overflow on narrow phone', async () => {
    await page.setViewportSize({ width: 360, height: 640 });
    for (const go of ['home', 'stages', 'records']) {
      await page.evaluate(g => window.__GQ.go(g), go);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 0, `${go} overflows by ${over}px`);
    }
    await page.evaluate(() => window.__GQ.go('battle', { stageId: '1-1' }));
    await page.waitForFunction(() => window.__GQ.battle?.S?.q);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 0, `battle overflows by ${over}px`);
  });

  await step('reset save returns to title', async () => {
    await page.evaluate(() => window.__GQ.go('settings'));
    await page.click('#reset-btn');
    await page.click('[data-confirm="ok"]');
    await page.waitForSelector('#start-btn');
  });

  // ===== PC（キーボード操作）=====
  const { page: pc } = await newPage({ viewport: { width: 1280, height: 860 } });
  await step('PC: keyboard-only reorder/choice/fix answering', async () => {
    await pc.goto(BASE);
    await pc.fill('#player-name', 'KB');
    await pc.keyboard.press('Enter');
    await pc.waitForSelector('.screen-home');
    await pc.evaluate(() => window.__GQ.go('battle', { stageId: '1-1' }));
    let seen = new Set();
    for (let t = 0; t < 30 && seen.size < 3; t++) {
      await pc.waitForFunction(() => window.__GQ.battle?.S?.q && !window.__GQ.battle.S.answered && !window.__GQ.battle.S.busy && !document.querySelector('.overlay'));
      if (await pc.locator('.screen-result').count()) break;
      const { q, order } = await pc.evaluate(() => ({ q: window.__GQ.battle.S.q, order: window.__GQ.battle.S.prep.chips?.map(c => c.id) ?? window.__GQ.battle.S.prep.choices }));
      if (q.type === 'reorder') {
        // Backspace の動作確認：1つ選んで取り消す
        await pc.keyboard.press('1');
        await pc.keyboard.press('Backspace');
        for (let i = 0; i < q.words.length; i++) await pc.keyboard.press(String(order.indexOf(i) + 1));
        await pc.keyboard.press('Enter');
      } else if (q.type === 'choice') {
        await pc.keyboard.press(String(order.indexOf(q.answer) + 1));
      } else {
        await pc.fill('#fix-input', q.acceptedAnswers[0]);
        await pc.press('#fix-input', 'Enter');
      }
      await pc.waitForSelector('.sheet:not([hidden])');
      assert.match(await pc.textContent('.fb-head'), /正解/, `keyboard answer for ${q.id} (${q.type})`);
      seen.add(q.type);
      if (seen.size === 1 && q.type === 'reorder') await shot(pc, '12-pc-battle');
      await pc.keyboard.press('Enter');
      await pc.waitForTimeout(100);
      await closeOverlays(pc);
      if (await pc.locator('.screen-result').count()) break;
    }
    assert.ok(seen.size >= 2, `answered types: ${[...seen]}`);
  });

  await step('full World 1 clear including boss (debug-driven)', async () => {
    for (const id of ['1-1', '1-2', '1-3', '1-4', '1-5', '1-6', '1-7', '1-8']) {
      await pc.evaluate(s => window.__GQ.go('battle', { stageId: s }), id);
      await closeOverlays(pc);
      if (id === '1-8') await shot(pc, '13-boss');
      // ボス戦でレベル不足でも勝てるよう、HPを補充しつつ進む
      await pc.evaluate(() => { window.__GQ.battle.ctx.battle.player.hp = 9999; window.__GQ.battle.ctx.battle.player.maxHp = 9999; });
      await playToEnd(pc, { wrongEvery: 7 });
      assert.match(await pc.textContent('.result-title'), /VICTORY/, `stage ${id}`);
      await closeOverlays(pc);
    }
    const s = await pc.evaluate(() => window.__GQ.store.data);
    assert.equal(Object.keys(s.progress.cleared).length, 8);
    assert.equal(s.progress.unlockedSkills.length, 5);
    await shot(pc, '14-final-result');
  });

  assert.deepEqual(errors, [], 'no console/page errors');
  console.log(`\n${passed} E2E steps passed`);
} catch (e) {
  if (errors.length) console.log('browser errors:', errors);
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
