// ゲームバランス設定。数値調整はこのファイルだけで完結するようにしている。
export const BALANCE = {
  player: {
    base: { maxHp: 100, atk: 30, def: 10 },
    perLevel: { maxHp: 10, atk: 3, def: 2 },
    maxLevel: 99,
  },
  // レベルNからN+1に必要な経験値
  expToNext(level) {
    return 50 + (level - 1) * 40 + Math.floor((level - 1) ** 2 * 6);
  },
  // コンボ倍率（連続正解数 → 攻撃倍率）。上から順に判定。
  comboTable: [
    { min: 20, mult: 2.5 },
    { min: 10, mult: 2.0 },
    { min: 5, mult: 1.5 },
    { min: 3, mult: 1.2 },
    { min: 0, mult: 1.0 },
  ],
  // 使ったヒント段階ごとのダメージ・経験値倍率（index = ヒント段階）
  hintMultiplier: [1.0, 0.9, 0.75, 0.6, 0.25],
  // このヒント段階以上を使った正解は「自力正解」とみなさない（習熟度に加算しない／復習対象）
  hintAssistedThreshold: 3,
  damage: {
    defFactor: 0.5, // 防御力の何割をダメージから差し引くか
    variance: 0.08, // ±8%の乱数
  },
  skillGauge: {
    max: 100,
    perCorrect: 20,
    comboBonus: 5, // 3コンボ以上の正解で追加
  },
  potion: { price: 30, healRatio: 0.5, maxCarry: 5 },
  rewards: {
    defeatExpRatio: 1.0, // 敗北時も獲得済みEXPは保持（ペナルティなし）
    defeatGoldRatio: 1.0,
    firstClearGoldBonus: 1.5,
    reviewBonus: 1.5, // 復習ダンジョンの報酬倍率
  },
  // 復習間隔（ミリ秒）。正解するごとに次の段階へ。
  reviewIntervals: [10 * 60e3, 86400e3, 3 * 86400e3, 7 * 86400e3, 14 * 86400e3, 30 * 86400e3],
  // 習熟度
  mastery: {
    coverageTarget: 12, // 何種類の問題に自力正解すれば網羅率100%か（問題数が少なければその数）
    recentWindow: 20,
    confidenceAnswers: 10,
    spacingDays: 4, // 何日に分けて正解すれば間隔ボーナス満点か
    weights: { coverage: 0.45, accuracy: 0.35, spacing: 0.2 },
    ranks: [
      { min: 90, level: 5, name: 'マスター' },
      { min: 60, level: 4, name: '応用可能' },
      { min: 30, level: 3, name: '基礎理解' },
      { min: 1, level: 2, name: '学習中' },
      { min: 0, level: 1, name: '未習得' },
    ],
  },
};
