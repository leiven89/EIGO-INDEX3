// 文法スキル定義。スキル使用時は対応する文法の問題が出題され、正解すると効果が発動する。
// effect の解釈は game/battle.js が行う。
export const SKILLS = {
  basic_strike: {
    id: 'basic_strike', name: 'Basic Strike', grammar: 'be_verb', cost: 30,
    descJa: 'be動詞の問題に正解すると、1.6倍の攻撃。',
    effect: { damageMult: 1.6 },
  },
  action_slash: {
    id: 'action_slash', name: 'Action Slash', grammar: 'general_verb', cost: 50,
    descJa: '一般動詞の問題に正解すると、2.2倍の物理攻撃。',
    effect: { damageMult: 2.2 },
  },
  third_impact: {
    id: 'third_impact', name: 'Third Impact', grammar: 'third_person', cost: 60,
    descJa: '三人称単数の問題に正解すると、1.5倍の攻撃＋防御無視の追加ダメージ。',
    effect: { damageMult: 1.5, bonusAtkRatio: 0.8 },
  },
  negate_shield: {
    id: 'negate_shield', name: 'Negate Shield', grammar: 'negative', cost: 40,
    descJa: '否定文の問題に正解すると、攻撃しつつ次の2回の被ダメージを半減。',
    effect: { damageMult: 1.0, shield: 2 },
  },
  question_break: {
    id: 'question_break', name: 'Question Break', grammar: 'question', cost: 40,
    descJa: '疑問文の問題に正解すると、攻撃しつつ敵の防御力をこの戦闘中ずっと半減。',
    effect: { damageMult: 1.2, defBreak: 0.5 },
  },
};

export const SKILL_ORDER = ['basic_strike', 'action_slash', 'third_impact', 'negate_shield', 'question_break'];
