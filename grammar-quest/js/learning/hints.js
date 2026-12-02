// 段階ヒント：1=使用する文法 2=文章の構造 3=最初の単語 4=正解と解説
export const MAX_HINT = 4;

export function hintText(level, q, grammarInfo) {
  switch (level) {
    case 1:
      return `使う文法：${grammarInfo?.nameJa ?? q.category}\n${grammarInfo?.summaryJa ?? ''}`;
    case 2:
      if (q.structure?.length) return `文の構造：${q.structure.map(s => s.role).join(' → ')}`;
      return `文の構造：${grammarInfo?.patternJa ?? '主語 → 動詞 → 〜'}`;
    case 3: {
      const first = q.type === 'choice' ? q.answer : q.acceptedAnswers[0].split(' ')[0];
      return q.type === 'choice' ? `答えは「${first.charAt(0)}…」で始まります。` : `最初の単語は「${first}」です。`;
    }
    case 4:
      return `正解：${q.type === 'choice' ? q.answer : q.acceptedAnswers[0]}\n${q.explanationJa}`;
    default:
      return '';
  }
}
