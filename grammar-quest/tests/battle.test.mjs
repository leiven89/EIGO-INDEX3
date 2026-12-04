import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, comboMultiplier, scaleEnemy } from '../js/game/battle.js';
import { addExp, statsForLevel, isStageUnlocked } from '../js/game/progression.js';
import { SKILLS } from '../js/game/skills.js';
import { BALANCE } from '../js/config/balance.js';

const rng = () => 0.5; // 乱数幅の中央 → 揺らぎなし
const slime = scaleEnemy({ name: 'S', sprite: 'slime', level: 1, hp: 60, atk: 12, def: 4, exp: 10, gold: 5 }, 1, 'slime');
const boss = scaleEnemy({ name: 'B', sprite: 'golem', level: 7, hp: 300, atk: 28, def: 14, exp: 100, gold: 100, attackInterval: 3, boss: true, enrageAt: 0.5, enrageAtkMult: 1.5 }, 1, 'golem');
const player = { maxHp: 100, atk: 30, def: 10 };

test('combo multiplier table matches spec', () => {
  assert.equal(comboMultiplier(1), 1.0);
  assert.equal(comboMultiplier(3), 1.2);
  assert.equal(comboMultiplier(5), 1.5);
  assert.equal(comboMultiplier(10), 2.0);
  assert.equal(comboMultiplier(20), 2.5);
  assert.equal(comboMultiplier(99), 2.5);
});

test('correct answer damages enemy; wrong answer resets combo and enemy attacks', () => {
  const b = new Battle({ player, enemies: [slime, slime], rng });
  let ev = b.resolveAnswer({ correct: true, baseExp: 10 });
  const hit = ev.find(e => e.type === 'playerAttack');
  assert.equal(hit.damage, 28); // 30*1.0 - 4*0.5
  assert.equal(b.enemy.hp, 32);
  assert.equal(b.combo, 1);
  ev = b.resolveAnswer({ correct: false, baseExp: 10 });
  assert.equal(b.combo, 0);
  const atk = ev.find(e => e.type === 'enemyAttack');
  assert.equal(atk.damage, 7); // 12 - 10*0.5
  assert.equal(b.player.hp, 93);
});

test('defeating enemies advances and eventually wins', () => {
  const b = new Battle({ player, enemies: [slime, slime], rng });
  for (let i = 0; i < 3; i++) b.resolveAnswer({ correct: true });
  assert.equal(b.enemy.defeated, true);
  assert.equal(b.isOver, false);
  assert.throws(() => b.resolveAnswer({ correct: true }));
  assert.equal(b.nextEnemy(), true);
  let ev;
  for (let i = 0; i < 5 && !b.isOver; i++) ev = b.resolveAnswer({ correct: true });
  assert.equal(b.result, 'win');
  assert.ok(ev.some(e => e.type === 'victory'));
  assert.equal(b.rewards.gold, 10);
});

test('player defeat when HP reaches 0', () => {
  const b = new Battle({ player: { ...player, maxHp: 10 }, enemies: [slime], rng });
  const ev = b.resolveAnswer({ correct: false });
  b.resolveAnswer({ correct: false });
  assert.equal(b.result, 'lose');
  assert.equal(b.resolveAnswer({ correct: true }).length, 0);
});

test('boss attacks every N turns and enrages', () => {
  const b = new Battle({ player: { ...player, atk: 60 }, enemies: [boss], rng });
  const all = [];
  for (let i = 0; i < 3; i++) all.push(...b.resolveAnswer({ correct: true }));
  assert.equal(all.filter(e => e.type === 'enemyAttack' && e.reason === 'interval').length, 1);
  assert.ok(all.some(e => e.type === 'enrage'));
});

test('hint usage reduces damage; skill consumes gauge and applies effects', () => {
  const b = new Battle({ player, enemies: [boss], rng });
  const d0 = b.calcPlayerDamage({ hintLevel: 0 }).damage;
  const d4 = b.calcPlayerDamage({ hintLevel: 4 }).damage;
  assert.ok(d4 < d0);
  b.gauge = 100;
  const ev = b.resolveAnswer({ correct: true, skill: SKILLS.question_break });
  assert.ok(ev.some(e => e.type === 'skill'));
  assert.ok(ev.some(e => e.type === 'defBreak'));
  assert.equal(b.gauge, 60);
  assert.equal(b.enemy.defMult, 0.5);
  b.gauge = 40;
  b.resolveAnswer({ correct: false, skill: SKILLS.negate_shield });
  assert.equal(b.gauge, 20); // 半分返却
});

test('negate shield halves next enemy hits', () => {
  const b = new Battle({ player, enemies: [slime], rng });
  b.gauge = 100;
  b.resolveAnswer({ correct: true, skill: SKILLS.negate_shield });
  assert.equal(b.shield, 2);
  const ev = b.resolveAnswer({ correct: false });
  const atk = ev.find(e => e.type === 'enemyAttack');
  assert.equal(atk.shielded, true);
  assert.equal(atk.damage, 4); // round(7/2)
});

test('leveling and stats', () => {
  const p = { level: 1, exp: 0 };
  const r = addExp(p, BALANCE.expToNext(1) + BALANCE.expToNext(2) + 5);
  assert.equal(p.level, 3);
  assert.equal(p.exp, 5);
  assert.equal(r.levelsGained, 2);
  assert.deepEqual(statsForLevel(1), { maxHp: 100, atk: 30, def: 10 });
});

test('stage unlock order', () => {
  const worlds = [{ stages: [{ id: '1-1' }, { id: '1-2' }] }, { stages: [{ id: '2-1' }] }];
  assert.equal(isStageUnlocked(worlds, '1-1', {}), true);
  assert.equal(isStageUnlocked(worlds, '1-2', {}), false);
  assert.equal(isStageUnlocked(worlds, '1-2', { '1-1': {} }), true);
  assert.equal(isStageUnlocked(worlds, '2-1', { '1-1': {} }), false);
  assert.equal(isStageUnlocked(worlds, '2-1', { '1-2': {} }), true);
});
