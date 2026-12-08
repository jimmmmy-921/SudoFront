const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../src/domain/board.js');
require('../src/content/units.js');
const { createEmptyBoard, checkPlacement, DEMO_ENEMIES } = globalThis.SudoFront;

function place(board, row, col, profession, faction = 'enemy') {
  board[row][col] = { id: `${faction}-${row}-${col}`, faction, profession };
}

test('预设敌方单位遵守放置规则', () => {
  const board = createEmptyBoard();
  for (const { row, col, profession } of DEMO_ENEMIES) {
    assert.deepEqual(checkPlacement(board, profession, { row, col }), { valid: true });
    place(board, row, col, profession);
  }
});

test('空格可以放置不同职业，越界和占用的格子不能放置', () => {
  const board = createEmptyBoard();
  place(board, 0, 0, 'warrior');
  assert.deepEqual(checkPlacement(board, 'mage', { row: 1, col: 1 }), { valid: true });
  assert.equal(checkPlacement(board, 'mage', { row: 0, col: 0 }).code, 'occupied');
  assert.equal(checkPlacement(board, 'mage', { row: 4, col: 0 }).code, 'out-of-bounds');
  assert.equal(checkPlacement(board, 'mage', { row: 0.5, col: 0 }).code, 'out-of-bounds');
});

test('敌我单位共同参与行、列、宫的职业重复检查', () => {
  for (const [row, col, target, code, faction] of [
    [1, 0, { row: 1, col: 3 }, 'row-conflict', 'enemy'],
    [0, 2, { row: 3, col: 2 }, 'column-conflict', 'player'],
    [0, 0, { row: 1, col: 1 }, 'region-conflict', 'enemy'],
  ]) {
    const board = createEmptyBoard();
    place(board, row, col, 'assassin', faction);
    assert.equal(checkPlacement(board, 'assassin', target).code, code);
  }
});

test('敌方英雄占用职业位，我方英雄每场限放一次', () => {
  const board = createEmptyBoard();
  place(board, 0, 0, 'hero');
  assert.equal(checkPlacement(board, 'hero', { row: 1, col: 1 }).code, 'region-conflict');
  assert.deepEqual(checkPlacement(board, 'hero', { row: 3, col: 3 }), { valid: true });
  place(board, 3, 3, 'hero', 'player');
  assert.equal(checkPlacement(board, 'hero', { row: 1, col: 2 }).code, 'hero-already-placed');
});
