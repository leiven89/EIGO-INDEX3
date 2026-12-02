import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, judge, buildSentence, explainChoice, displayChunk, describeDiffs } from '../js/learning/judge.js';

const q = { id: 't', type: 'reorder', acceptedAnswers: ['He plays soccer every day.', 'Every day he plays soccer.'] };

test('normalize: case, punctuation, spaces, contractions, curly quotes', () => {
  assert.equal(normalize('  He  plays   SOCCER every day. '), 'he plays soccer every day');
  assert.equal(normalize("He doesn’t like fish."), 'he does not like fish');
  assert.equal(normalize("I'm happy!"), 'i am happy');
  assert.equal(normalize("They're not hungry."), 'they are not hungry');
  assert.equal(normalize("I can't swim."), 'i can not swim');
  assert.equal(normalize('My favourite colour'), 'my favorite color');
});

test('judge accepts alternative word orders and ignores case/punctuation', () => {
  assert.equal(judge(q, 'he plays soccer every day').correct, true);
  assert.equal(judge(q, 'Every day, he plays soccer!').correct, true);
  assert.equal(judge(q, 'He play soccer every day.').correct, false);
});

test('judge: contraction equivalence', () => {
  const nq = { acceptedAnswers: ["He doesn't like fish."] };
  assert.equal(judge(nq, 'He does not like fish.').correct, true);
});

test('judge distinguishes spelling vs grammar errors', () => {
  const r1 = judge(q, 'He plays socer every day.');
  assert.equal(r1.verdict, 'spelling');
  const r2 = judge(q, 'He play soccer every day.');
  assert.equal(r2.verdict, 'grammar');
  assert.deepEqual(describeDiffs(r2.diffs, r2.verdict), ['形の間違い：「play」ではなく「plays」']);
  const r3 = judge(q, 'He soccer plays every day.');
  assert.equal(r3.verdict, 'grammar');
});

test('judge: empty and unknown', () => {
  assert.equal(judge(q, '   ').correct, false);
  assert.equal(judge({ acceptedAnswers: [] }, 'Hello').verdict, 'unknown');
});

test('judge: mustInclude enforces target grammar', () => {
  const mq = { acceptedAnswers: ['I am happy.'], mustInclude: ['\\bam\\b'] };
  assert.equal(judge(mq, "I'm happy.").correct, false);
  assert.equal(judge(mq, 'I am happy.').correct, true);
});

test('buildSentence / displayChunk', () => {
  assert.equal(buildSentence(['he', 'plays', 'soccer'], '.'), 'He plays soccer.');
  assert.equal(buildSentence([], '.'), '');
  assert.equal(displayChunk('He'), 'he');
  assert.equal(displayChunk('My father'), 'my father');
  assert.equal(displayChunk('I'), 'I');
  assert.equal(displayChunk('Tom and Ken'), 'Tom and Ken');
});

test('explainChoice uses question notes, grammar notes, then inflection heuristics', () => {
  const cq = { answer: 'plays', choices: ['play', 'plays'], choiceNotes: {} };
  assert.match(explainChoice(cq, 'play', null), /三人称単数/);
  const bq = { answer: 'is', choices: ['am', 'is'], choiceNotes: { am: 'NOTE' } };
  assert.equal(explainChoice(bq, 'am', null), 'NOTE');
  assert.equal(explainChoice({ answer: 'is' }, 'are', { distractorNotes: { are: 'G' } }), 'G');
});
