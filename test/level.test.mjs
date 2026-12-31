import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_LEVEL,
  MIN_LEVEL,
  START_LEVEL,
  START_MESSAGE,
  levelInfo,
  titleForLevel,
} from '../src/lib/level.ts';

test('the account starts at level 1 of 50 with the Noob status', () => {
  const info = levelInfo();
  assert.equal(info.level, START_LEVEL);
  assert.equal(info.level, 1);
  assert.equal(info.maxLevel, MAX_LEVEL);
  assert.equal(info.maxLevel, 50);
  assert.equal(info.title, 'Noob');
});

test('the XP bar defaults to 1/50', () => {
  const info = levelInfo();
  assert.equal(info.xp, 1);
  assert.equal(info.maxXp, 50);
  assert.equal(info.progress, 1 / 50);
});

test('the hint under the bar reads "You need more glory."', () => {
  assert.equal(levelInfo().message, START_MESSAGE);
  assert.equal(START_MESSAGE, 'You need more glory.');
});

test('the status ladder maps every band to its label', () => {
  assert.equal(titleForLevel(1), 'Noob');
  assert.equal(titleForLevel(4), 'Noob');
  assert.equal(titleForLevel(5), 'Rookie');
  assert.equal(titleForLevel(9), 'Rookie');
  assert.equal(titleForLevel(10), 'Regular');
  assert.equal(titleForLevel(20), 'Veteran');
  assert.equal(titleForLevel(30), 'Pro');
  assert.equal(titleForLevel(40), 'Legend');
  assert.equal(titleForLevel(49), 'Legend');
  assert.equal(titleForLevel(50), 'Condo Master');
});

test('out of range or broken levels clamp into 1..50', () => {
  assert.equal(titleForLevel(0), titleForLevel(MIN_LEVEL));
  assert.equal(titleForLevel(-10), titleForLevel(MIN_LEVEL));
  assert.equal(titleForLevel(999), titleForLevel(MAX_LEVEL));
  assert.equal(titleForLevel(Number.NaN), titleForLevel(MIN_LEVEL));
});
