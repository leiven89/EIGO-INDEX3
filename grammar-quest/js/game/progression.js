// レベル・経験値・ステージ解放（DOM非依存）
import { BALANCE } from '../config/balance.js';

export function statsForLevel(level, balance = BALANCE) {
  const { base, perLevel } = balance.player;
  const n = level - 1;
  return {
    maxHp: base.maxHp + perLevel.maxHp * n,
    atk: base.atk + perLevel.atk * n,
    def: base.def + perLevel.def * n,
  };
}

/** 経験値を加算し、レベルアップ情報を返す（player を直接更新する） */
export function addExp(player, amount, balance = BALANCE) {
  const before = player.level;
  player.exp += Math.max(0, Math.round(amount));
  while (player.level < balance.player.maxLevel && player.exp >= balance.expToNext(player.level)) {
    player.exp -= balance.expToNext(player.level);
    player.level++;
  }
  if (player.level >= balance.player.maxLevel) player.exp = 0;
  return {
    levelsGained: player.level - before,
    from: before,
    to: player.level,
    statsBefore: statsForLevel(before, balance),
    statsAfter: statsForLevel(player.level, balance),
  };
}

/** ステージが挑戦可能か：ワールド内の前のステージをクリアしていること */
export function isStageUnlocked(worlds, stageId, cleared) {
  for (const w of worlds) {
    const idx = w.stages.findIndex(s => s.id === stageId);
    if (idx === -1) continue;
    if (idx === 0) {
      const wi = worlds.indexOf(w);
      if (wi === 0) return true;
      const prev = worlds[wi - 1];
      return !!cleared[prev.stages[prev.stages.length - 1].id];
    }
    return !!cleared[w.stages[idx - 1].id];
  }
  return false;
}

export function findStage(worlds, stageId) {
  for (const w of worlds) {
    const s = w.stages.find(st => st.id === stageId);
    if (s) return { world: w, stage: s };
  }
  return null;
}
