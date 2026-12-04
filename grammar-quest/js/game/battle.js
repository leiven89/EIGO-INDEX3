// ターン制バトルの純粋なロジック（DOM非依存）。UIは返されるイベント列を演出に変換する。
import { BALANCE } from '../config/balance.js';

export function comboMultiplier(combo, table = BALANCE.comboTable) {
  for (const row of table) if (combo >= row.min) return row.mult;
  return 1;
}

// 敵定義 + ステージ補正 → 戦闘用の敵ステータス
export function scaleEnemy(def, scale = 1, id = def.id) {
  return {
    id,
    name: def.name,
    sprite: def.sprite,
    tint: def.tint ?? null,
    level: def.level,
    maxHp: Math.round(def.hp * scale),
    atk: Math.round(def.atk * scale),
    def: Math.round(def.def * scale),
    exp: Math.round(def.exp * scale),
    gold: Math.round(def.gold * scale),
    attackInterval: def.attackInterval ?? 0,
    boss: !!def.boss,
    elite: !!def.elite,
    enrageAt: def.enrageAt ?? 0,
    enrageAtkMult: def.enrageAtkMult ?? 1,
  };
}

export class Battle {
  /**
   * @param {object} opts
   * @param {{maxHp:number, atk:number, def:number}} opts.player
   * @param {Array} opts.enemies scaleEnemy() 済みの敵リスト（順番に出現）
   * @param {() => number} [opts.rng]
   */
  constructor({ player, enemies, rng = Math.random, balance = BALANCE }) {
    if (!enemies?.length) throw new Error('Battle needs at least one enemy');
    this.b = balance;
    this.rng = rng;
    this.player = { ...player, hp: player.hp ?? player.maxHp };
    this.enemies = enemies.map(e => this.#spawn(e));
    this.enemyIndex = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.gauge = 0;
    this.shield = 0;
    this.turn = 0;
    this.rewards = { exp: 0, gold: 0 };
    this.stats = { answered: 0, correct: 0 };
    this.result = null; // 'win' | 'lose' | 'retreat'
  }

  #spawn(e) {
    return { ...e, hp: e.maxHp, countdown: e.attackInterval || 0, enraged: false, defMult: 1, defeated: false };
  }

  get enemy() { return this.enemies[this.enemyIndex]; }
  get isOver() { return this.result !== null; }
  get hasNextEnemy() { return this.enemyIndex < this.enemies.length - 1; }

  canUseSkill(skill) {
    return !this.isOver && this.gauge >= skill.cost;
  }

  #vary(x) {
    const v = this.b.damage.variance;
    return x * (1 - v + this.rng() * 2 * v);
  }

  calcPlayerDamage({ hintLevel = 0, skill = null } = {}) {
    const e = this.enemy;
    const comboMult = comboMultiplier(this.combo, this.b.comboTable);
    const hintMult = this.b.hintMultiplier[Math.min(hintLevel, this.b.hintMultiplier.length - 1)];
    const skillMult = skill?.effect.damageMult ?? 1;
    const effDef = e.def * e.defMult;
    const raw = this.player.atk * comboMult * skillMult * hintMult - effDef * this.b.damage.defFactor;
    let dmg = Math.max(1, Math.round(this.#vary(Math.max(1, raw))));
    let bonus = 0;
    if (skill?.effect.bonusAtkRatio) bonus = Math.round(this.player.atk * skill.effect.bonusAtkRatio * hintMult);
    return { damage: dmg, bonus, comboMult };
  }

  calcEnemyDamage() {
    const e = this.enemy;
    const atk = e.atk * (e.enraged ? e.enrageAtkMult : 1);
    let dmg = Math.max(1, Math.round(this.#vary(atk - this.player.def * this.b.damage.defFactor)));
    let shielded = false;
    if (this.shield > 0) { dmg = Math.max(1, Math.round(dmg / 2)); this.shield--; shielded = true; }
    return { damage: dmg, shielded };
  }

  /**
   * 回答結果を反映する。
   * @param {{correct:boolean, hintLevel?:number, baseExp?:number, skill?:object}} r
   * @returns {Array<object>} 発生したイベント
   */
  resolveAnswer({ correct, hintLevel = 0, baseExp = 10, skill = null }) {
    if (this.isOver) return [];
    if (this.enemy.defeated) throw new Error('call nextEnemy() before answering');
    const ev = [];
    this.turn++;
    this.stats.answered++;
    const useSkill = skill && this.gauge >= skill.cost ? skill : null;
    const hintMult = this.b.hintMultiplier[Math.min(hintLevel, this.b.hintMultiplier.length - 1)];
    let attackedThisTurn = false;

    if (correct) {
      this.stats.correct++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      const exp = Math.max(1, Math.round(baseExp * hintMult));
      this.rewards.exp += exp;
      ev.push({ type: 'exp', amount: exp });

      if (useSkill) {
        this.gauge -= useSkill.cost;
        ev.push({ type: 'skill', skill: useSkill });
      }
      const { damage, bonus, comboMult } = this.calcPlayerDamage({ hintLevel, skill: useSkill });
      const e = this.enemy;
      e.hp = Math.max(0, e.hp - damage - bonus);
      ev.push({ type: 'playerAttack', damage, bonus, combo: this.combo, comboMult, skill: useSkill });

      if (useSkill?.effect.shield) { this.shield = useSkill.effect.shield; ev.push({ type: 'shield', count: this.shield }); }
      if (useSkill?.effect.defBreak && e.defMult > useSkill.effect.defBreak) { e.defMult = useSkill.effect.defBreak; ev.push({ type: 'defBreak' }); }

      if (!useSkill) {
        const gain = this.b.skillGauge.perCorrect + (this.combo >= 3 ? this.b.skillGauge.comboBonus : 0);
        this.gauge = Math.min(this.b.skillGauge.max, this.gauge + Math.round(gain * hintMult));
      }

      if (e.hp <= 0) {
        e.defeated = true;
        this.rewards.exp += e.exp;
        this.rewards.gold += e.gold;
        ev.push({ type: 'enemyDefeated', enemy: e, exp: e.exp, gold: e.gold });
        if (!this.hasNextEnemy) { this.result = 'win'; ev.push({ type: 'victory' }); }
        ev.push({ type: 'gauge', value: this.gauge });
        return ev;
      }
      if (e.enrageAt && !e.enraged && e.hp / e.maxHp <= e.enrageAt) {
        e.enraged = true;
        ev.push({ type: 'enrage', enemy: e });
      }
    } else {
      // 不正解：コンボリセット、敵の反撃。少量の経験値は得られる（挑戦したこと自体を評価）
      this.combo = 0;
      const exp = Math.max(1, Math.round(baseExp * 0.2));
      this.rewards.exp += exp;
      ev.push({ type: 'exp', amount: exp });
      if (useSkill) {
        const refund = Math.floor(useSkill.cost / 2);
        this.gauge -= useSkill.cost - refund;
        ev.push({ type: 'skillFailed', skill: useSkill, refund });
      }
      ev.push(...this.#enemyAttack('wrong'));
      attackedThisTurn = true;
    }

    // 一定ターンごとの攻撃（強敵・ボスのみ）。不正解で反撃済みのターンはカウントをリセットするだけ。
    const e = this.enemy;
    if (!this.isOver && e.attackInterval > 0) {
      if (attackedThisTurn) e.countdown = e.attackInterval;
      else {
        e.countdown--;
        if (e.countdown <= 0) {
          e.countdown = e.attackInterval;
          ev.push(...this.#enemyAttack('interval'));
        }
      }
    }
    ev.push({ type: 'gauge', value: this.gauge });
    return ev;
  }

  #enemyAttack(reason) {
    const { damage, shielded } = this.calcEnemyDamage();
    this.player.hp = Math.max(0, this.player.hp - damage);
    const ev = [{ type: 'enemyAttack', damage, reason, shielded }];
    if (this.player.hp <= 0) {
      this.result = 'lose';
      ev.push({ type: 'playerDefeated' });
    }
    return ev;
  }

  nextEnemy() {
    if (!this.enemy.defeated || !this.hasNextEnemy) return false;
    this.enemyIndex++;
    return true;
  }

  heal(amount) {
    const before = this.player.hp;
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.round(amount));
    return this.player.hp - before;
  }

  retreat() {
    if (!this.isOver) this.result = 'retreat';
  }
}
