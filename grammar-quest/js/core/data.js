// ゲームデータ（JSON）の読み込み。問題ファイルは data/questions/index.json に列挙されたものを全て読む。
export async function loadGameData(base = './data') {
  const get = async path => {
    const res = await fetch(`${base}/${path}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${path} の読み込みに失敗しました (${res.status})`);
    return res.json();
  };
  const [grammarFile, worldsFile, index] = await Promise.all([get('grammar.json'), get('worlds.json'), get('questions/index.json')]);
  const qFiles = await Promise.all(index.files.map(f => get(`questions/${f}`)));
  const questions = qFiles.flatMap(f => f.questions);
  return buildData({ grammar: grammarFile.grammar, worlds: worldsFile, questions });
}

export function buildData({ grammar, worlds, questions }) {
  const grammarById = Object.fromEntries(grammar.map(g => [g.id, g]));
  const questionById = Object.fromEntries(questions.map(q => [q.id, q]));
  const enemies = Object.fromEntries(Object.entries(worlds.enemies).map(([id, e]) => [id, { id, ...e }]));
  // タグごとの問題数（習熟度の網羅率計算に使う）
  const tagPool = {};
  for (const q of questions) for (const t of q.grammarTags ?? [q.category]) tagPool[t] = (tagPool[t] ?? 0) + 1;
  return {
    grammar, grammarById,
    questions, questionById,
    worlds: worlds.worlds,
    upcomingWorlds: worlds.upcomingWorlds ?? [],
    enemies,
    tagPool,
  };
}
