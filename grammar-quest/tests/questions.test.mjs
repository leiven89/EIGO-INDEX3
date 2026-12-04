import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAll } from '../tools/validate-questions.mjs';

test('question data is valid', () => {
  const { errors, count } = validateAll();
  assert.deepEqual(errors, []);
  assert.ok(count >= 100, `Phase 1 requires 100+ questions, got ${count}`);
});
