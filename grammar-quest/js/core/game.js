// ゲーム全体の操作をまとめるサービス層（DOM非依存）。
// 学習ロジック(learning/)とゲームロジック(game/)をセーブデータに結び付ける。
// 将来オンライン化する際は、ここをAPI呼び出しに差し替える（経験値・ランキング等はサーバー検証）。
import { BALANCE } from '../config/balance.js';
import { Battle, scaleEnemy } from '../game/battle.js';
import { addExp, statsForLevel, isStageUnlocked, findStage } from '../game/progression.js';
import { SKILLS, SKILL_ORDER } from '../game/skills.js';
import { recordAnswer, dayKey } from '../learning/mastery.js';
import { recordReview, dueItems, allItems } from '../learning/review.js';
import { QuestionPicker } from '../learning/selector.js';

export const REVIEW_STAGE_ID = 'review';

export class Game {
  constructor(data, store, { rng = Math.random, now = () => Date.now() } = {}) {
    this.data = data;
    this.store = store;
    this.rng = rng;
    this.now = now;
  }

  get save() { return this.store.data; }
  get player() { return this.save.player; }
  playerStats() { return statsForLevel(this.player.level); }

  isStageUnlocked(stageId) { return isStageUnlocked(this.data.worlds, stageId, this.save.progress.cleared); }
  isCleared(stageId) { return !!this.save.progress.cleared[stageId]; }
  unlockedSkills() { return SKILL_ORDER.filter(id => this.save.progress.unlockedSkills.includes(id)).map(id => SKILLS[id]); }

  touchStreak() {
    const s = this.save.stats.streak;
    const today = dayKey(this.now());
    if (s.lastDay === today) return;
    const y = dayKey(this.now() - 86400e3);
    s.count = s.lastDay === y ? s.count + 1 : 1; // 休んでもペナルティなし（1からやり直すだけ）
    s.lastDay = today;
  }

  /** ステージ戦闘の準備 */
  createStageBattle(stageId) {
    if (stageId === REVIEW_STAGE_ID) return this.createReviewBattle();
    const found = findStage(this.data.worlds, stageId);
    if (!found) throw new Error(`stage ${stageId} not found`);
    const { stage, world } = found;
    const enemies = stage.enemies.map(id => scaleEnemy(this.data.enemies[id], stage.statScale ?? 1, id));
    const pool = this.data.questions.filter(q => stage.categories.includes(q.category) && q.difficulty <= (stage.maxDifficulty ?? 99));
    return this.#makeContext({ stage, world, enemies, pool, kind: stage.kind });
  }

  /** 復習ダンジョン：期日の来た問題 → その他の復習リスト の順で出題 */
  createReviewBattle() {
    const due = dueItems(this.save.review, this.now());
    const list = due.length ? due : allItems(this.save.review);
    const pool = list.map(it => this.data.questionById[it.qid]).filter(Boolean);
    if (!pool.length) return null;
    const lv = this.player.level;
    const count = Math.min(3, Math.max(1, Math.ceil(pool.length / 3)));
    const base = this.data.enemies.shade;
    const scale = 1 + (lv - 1) * 0.15;
    const enemies = Array.from({ length: count }, () => scaleEnemy(base, scale, 'shade'));
    const stage = { id: REVIEW_STAGE_ID, name: '復習ダンジョン', kind: 'review', categories: [...new Set(pool.map(q => q.category))], maxDifficulty: 99 };
    return this.#makeContext({ stage, world: null, enemies, pool, kind: 'review', reviewOnly: true });
  }

  #makeContext({ stage, world, enemies, pool, kind, reviewOnly = false }) {
    const battle = new Battle({ player: this.playerStats(), enemies, rng: this.rng });
    const picker = new QuestionPicker({ pool, review: this.save.review, seen: this.save.seen, rng: this.rng, now: this.now() });
    // スキル用の問題は、解放済みワールド内の該当文法から出題する
    const skillPool = this.data.questions.filter(q => q.difficulty <= (stage.maxDifficulty ?? 99));
    const skillPicker = new QuestionPicker({ pool: skillPool, review: this.save.review, seen: this.save.seen, rng: this.rng, now: this.now() });
    return { stage, world, kind, battle, picker, skillPicker, reviewOnly, startedAt: this.now(), log: [] };
  }

  nextQuestion(ctx, skill = null) {
    if (skill) return ctx.skillPicker.pick(q => q.category === skill.grammar) ?? ctx.picker.pick();
    return ctx.picker.pick();
  }

  /**
   * 1問の回答結果を記録（習熟度・復習・統計）し、戦闘に反映する。
   * @returns {{events:Array, review:object, assisted:boolean}}
   */
  answer(ctx, q, { correct, hintLevel = 0, skill = null }) {
    const now = this.now();
    const assisted = correct && hintLevel >= BALANCE.hintAssistedThreshold;
    recordAnswer(this.save.mastery, q, { correct, assisted, now });
    const review = recordReview(this.save.review, q.id, { correct, assisted, now });
    this.save.seen[q.id] = (this.save.seen[q.id] ?? 0) + 1;
    const st = this.save.stats;
    st.totalAnswers++;
    if (correct) st.totalCorrect++;
    const events = ctx.battle.resolveAnswer({ correct, hintLevel, baseExp: q.baseExp ?? 10, skill });
    st.bestCombo = Math.max(st.bestCombo, ctx.battle.maxCombo);
    for (const e of events) if (e.type === 'enemyDefeated') st.enemiesDefeated++;
    ctx.log.push({ qid: q.id, correct, hintLevel, assisted });
    this.touchStreak();
    this.store.save();
    return { events, review, assisted };
  }

  usePotion(ctx) {
    const p = this.player;
    if (p.potions <= 0 || ctx.battle.isOver) return 0;
    if (ctx.battle.player.hp >= ctx.battle.player.maxHp) return 0;
    p.potions--;
    const healed = ctx.battle.heal(ctx.battle.player.maxHp * BALANCE.potion.healRatio);
    this.store.save();
    return healed;
  }

  /** 戦闘終了：報酬・レベルアップ・ステージ解放・スキル解放 */
  finishBattle(ctx) {
    const b = ctx.battle;
    if (!b.isOver) b.retreat();
    const won = b.result === 'win';
    const r = BALANCE.rewards;
    let exp = b.rewards.exp, gold = b.rewards.gold;
    if (!won) { exp = Math.round(exp * r.defeatExpRatio); gold = Math.round(gold * r.defeatGoldRatio); }
    const firstClear = won && ctx.stage.id !== REVIEW_STAGE_ID && !this.isCleared(ctx.stage.id);
    if (firstClear) gold = Math.round(gold * r.firstClearGoldBonus);
    if (won && ctx.kind === 'review') { exp = Math.round(exp * r.reviewBonus); gold = Math.round(gold * r.reviewBonus); }

    const level = addExp(this.player, exp);
    this.player.gold += gold;
    const unlocked = { skill: null, stage: null };
    if (won && ctx.stage.id !== REVIEW_STAGE_ID) {
      const c = this.save.progress.cleared;
      c[ctx.stage.id] = { clears: (c[ctx.stage.id]?.clears ?? 0) + 1, firstAt: c[ctx.stage.id]?.firstAt ?? this.now() };
      const sk = ctx.stage.unlocksSkill;
      if (sk && !this.save.progress.unlockedSkills.includes(sk)) {
        this.save.progress.unlockedSkills.push(sk);
        unlocked.skill = SKILLS[sk];
      }
      if (firstClear && ctx.world) {
        const i = ctx.world.stages.findIndex(s => s.id === ctx.stage.id);
        unlocked.stage = ctx.world.stages[i + 1] ?? null;
      }
    }
    this.save.stats.playTimeMs += Math.max(0, this.now() - ctx.startedAt);
    this.store.save();
    return {
      result: b.result, exp, gold, level, firstClear, unlocked,
      answered: b.stats.answered, correct: b.stats.correct, maxCombo: b.maxCombo,
      missed: [...new Set(ctx.log.filter(l => !l.correct || l.assisted).map(l => l.qid))],
    };
  }

  buyPotion() {
    const p = this.player, cfg = BALANCE.potion;
    if (p.gold < cfg.price) return { ok: false, reason: 'ゴールドが足りません' };
    if (p.potions >= cfg.maxCarry) return { ok: false, reason: `ポーションは${cfg.maxCarry}個までしか持てません` };
    p.gold -= cfg.price;
    p.potions++;
    this.store.save();
    return { ok: true };
  }
}
