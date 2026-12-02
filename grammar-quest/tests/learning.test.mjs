import test from 'node:test';
import assert from 'node:assert/strict';
import { recordAnswer, masteryPercent, masteryRank } from '../js/learning/mastery.js';
import { recordReview, dueItems } from '../js/learning/review.js';
import { QuestionPicker, prepareQuestion } from '../js/learning/selector.js';
import { BALANCE } from '../js/config/balance.js';

const q = id => ({ id, category: 'be_verb', grammarTags: ['be_verb'] });

test('repeating one easy question cannot max mastery', () => {
  const m = {};
  for (let i = 0; i < 50; i++) recordAnswer(m, q('a'), { correct: true, now: 1e12 });
  const p = masteryPercent(m.be_verb, 20);
  assert.ok(p < 50, `got ${p}`);
});

test('variety + spacing reaches master', () => {
  const m = {};
  for (let d = 0; d < 4; d++) for (let i = 0; i < 12; i++) recordAnswer(m, q('q' + i), { correct: true, now: 1.7e12 + d * 86400e3 });
  const p = masteryPercent(m.be_verb, 20);
  assert.equal(p, 100);
  assert.equal(masteryRank(p, 1).level, 5);
  // same day only → not master
  const m2 = {};
  for (let i = 0; i < 12; i++) recordAnswer(m2, q('q' + i), { correct: true, now: 1.7e12 });
  assert.ok(masteryPercent(m2.be_verb, 20) < 90);
});

test('hint-assisted answers do not count as solved', () => {
  const m = {};
  recordAnswer(m, q('a'), { correct: true, assisted: true, now: 1 });
  assert.equal(Object.keys(m.be_verb.solved).length, 0);
  assert.equal(masteryRank(0, 0).level, 1);
});

test('spaced review schedule', () => {
  const r = { items: {} };
  const iv = BALANCE.reviewIntervals;
  let now = 1000;
  assert.equal(recordReview(r, 'x', { correct: false, now }).status, 'added');
  assert.equal(dueItems(r, now).length, 0);
  assert.equal(recordReview(r, 'x', { correct: true, now }).status, 'notDue');
  now += iv[0];
  assert.equal(dueItems(r, now).length, 1);
  for (let s = 1; s < iv.length; s++) {
    assert.equal(recordReview(r, 'x', { correct: true, now }).status, 'advanced');
    now += iv[s];
  }
  assert.equal(recordReview(r, 'x', { correct: true, now }).status, 'graduated');
  assert.equal(Object.keys(r.items).length, 0);
  assert.equal(recordReview(r, 'y', { correct: true, now }).status, 'none');
});

test('picker prefers due reviews and avoids immediate repeats', () => {
  const pool = ['a', 'b', 'c', 'd'].map(q);
  const review = { items: { d: { stage: 0, due: 0 } } };
  let seq = 0;
  const p = new QuestionPicker({ pool, review, seen: { a: 5, b: 5, c: 5 }, rng: () => 0.99, now: 10 });
  const first = p.pick();
  assert.equal(first.id, 'd');
  const ids = Array.from({ length: 3 }, () => p.pick().id);
  assert.equal(new Set([first.id, ...ids]).size, 4);
});

test('prepareQuestion never shows reorder in answer order', () => {
  const rq = { type: 'reorder', words: ['I', 'am', 'happy'], acceptedAnswers: ['I am happy.'] };
  for (let i = 0; i < 50; i++) {
    const p = prepareQuestion(rq);
    assert.notDeepEqual(p.chips.map(c => c.raw), rq.words);
  }
});
