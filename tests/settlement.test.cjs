const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../src/domain/board.js');
require('../src/domain/settlement.js');
const { createEmptyBoard, settleBattle } = globalThis.SudoFront;

test('区域结算按严格大于判断，战力相等时不占领', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'enemy', faction: 'enemy', profession: 'special', threat: 2 };
  board[0][1] = { id: 'player', faction: 'player', profession: 'warrior', power: 2 };

  const result = settleBattle(board);

  assert.equal(result.victory, false);
  assert.equal(result.board[0][0].id, 'enemy');
  assert.equal(result.removedCount, 0);
  assert.deepEqual(result.rounds, []);
});

test('同时结算获胜区域并继续连锁，直到敌方单位清除', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'first-enemy', faction: 'enemy', profession: 'warrior', threat: 5 };
  board[1][0] = { id: 'chain-enemy', faction: 'enemy', profession: 'special', threat: 2 };
  board[0][1] = { id: 'first-player', faction: 'player', profession: 'mage', power: 5 };
  board[2][0] = { id: 'chain-player', faction: 'player', profession: 'mage', power: 3 };

  const result = settleBattle(board);

  assert.equal(result.victory, true);
  assert.equal(result.removedCount, 2);
  assert.equal(result.board.flat().filter((unit) => unit?.faction === 'enemy').length, 0);
  assert.ok(result.logs.some((entry) => entry.includes('第 2 轮')));
  assert.equal(result.rounds.length, 2);
  assert.deepEqual(result.rounds[0].defeated, [{ row: 0, col: 0 }]);
  assert.deepEqual(result.rounds[1].defeated, [{ row: 1, col: 0 }]);
  assert.ok(result.rounds[0].regions.some((cells) =>
    cells.some(({ row, col }) => row === 0 && col === 0) &&
    cells.some(({ row, col }) => row === 0 && col === 3)));
});

test('同轮多个获胜区域合并退场位置，不重复消灭交叉处敌人', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'enemy', faction: 'enemy', profession: 'special', threat: 1 };
  board[0][1] = { id: 'row-player', faction: 'player', profession: 'warrior', power: 2 };
  board[1][0] = { id: 'column-player', faction: 'player', profession: 'mage', power: 2 };

  const result = settleBattle(board);

  assert.equal(result.rounds.length, 1);
  assert.equal(result.rounds[0].regions.length, 3);
  assert.deepEqual(result.rounds[0].defeated, [{ row: 0, col: 0 }]);
});
