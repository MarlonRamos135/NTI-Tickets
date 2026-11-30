import test from 'node:test';
import assert from 'node:assert/strict';

const levels = { low: 1, medium: 2, high: 3 };
function calculatePriority(impact, urgency) {
  const score = levels[impact] + levels[urgency];
  if (score >= 5) return 'high';
  if (score <= 2) return 'low';
  return 'medium';
}

test('high priority combines a high impact with at least medium urgency', () => {
  assert.equal(calculatePriority('high', 'medium'), 'high');
  assert.equal(calculatePriority('medium', 'high'), 'high');
});

test('low priority requires low impact and low urgency', () => {
  assert.equal(calculatePriority('low', 'low'), 'low');
});

test('remaining combinations have medium priority', () => {
  assert.equal(calculatePriority('low', 'medium'), 'medium');
  assert.equal(calculatePriority('medium', 'medium'), 'medium');
});
