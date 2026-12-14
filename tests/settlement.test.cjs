const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../src/domain/board.js');
require('../src/domain/settlement.js');
require('../src/content/units.js');
const {
  DEMO_ENEMIES,
  calculateCounterBonuses,
  checkPlacement,
  createEmptyBoard,
  settleBattle,
} = globalThis.SudoFront;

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

test('没有我方单位的敌方区域跳过结算', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'enemy', faction: 'enemy', profession: 'special', threat: 0 };

  const result = settleBattle(board);

  assert.equal(result.victory, false);
  assert.equal(result.board[0][0].id, 'enemy');
  assert.equal(result.rounds.length, 0);
  assert.equal(result.logs.some((entry) => entry.includes('第 1 轮·')), false);
});

test('同行同宫的同一敌人只计算一次，克制加成计入其他区域结算', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'player', faction: 'player', profession: 'warrior', power: 1 };
  board[0][1] = { id: 'row-enemy', faction: 'enemy', profession: 'assassin', threat: 5 };
  board[1][0] = { id: 'column-enemy', faction: 'enemy', profession: 'special', threat: 5 };

  const result = settleBattle(board);
  const columnLog = result.logs.find((entry) => entry.includes('第 1 列：'));

  assert.equal(calculateCounterBonuses(board)[0][0], 1);
  assert.match(columnLog, /我方战力 2，敌方威胁 5，未胜利/);
});

test('不同敌人的克制加成分别累计，同列同宫也只计一次', () => {
  const board = createEmptyBoard();
  board[0][0] = { faction: 'player', profession: 'warrior', power: 1 };
  board[0][1] = { faction: 'enemy', profession: 'assassin', threat: 10 };
  board[2][0] = { faction: 'enemy', profession: 'assassin', threat: 10 };
  board[3][3] = { faction: 'enemy', profession: 'assassin', threat: 10 };
  assert.equal(calculateCounterBonuses(board)[0][0], 2);
  board[0][1] = null;
  board[1][0] = { faction: 'enemy', profession: 'assassin', threat: 10 };
  assert.equal(calculateCounterBonuses(board)[0][0], 2);
});

test('每个被克制敌人各计一次，即使处于同一个区域', () => {
  const board = createEmptyBoard();
  board[0][0] = { faction: 'player', profession: 'warrior', power: 1 };
  board[0][1] = { faction: 'enemy', profession: 'assassin', threat: 10 };
  board[0][2] = { faction: 'enemy', profession: 'assassin', threat: 10 };
  assert.equal(calculateCounterBonuses(board)[0][0], 2);
});

test('去重后的战力等于威胁时不能获胜', () => {
  const board = createEmptyBoard();
  board[0][0] = { faction: 'player', profession: 'warrior', power: 1 };
  board[0][1] = { faction: 'enemy', profession: 'assassin', threat: 2 };
  const result = settleBattle(board);
  assert.equal(result.victory, false);
  assert.equal(result.removedCount, 0);
  assert.ok(result.logs.some((entry) => entry.includes('我方战力 2，敌方威胁 2，未胜利')));
});

test('消灭敌人数量提升全体士气，并从下一轮和后续结算起生效', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'first-enemy', faction: 'enemy', profession: 'special', threat: 1 };
  board[1][0] = { id: 'chain-enemy', faction: 'enemy', profession: 'warrior', threat: 3 };
  board[0][2] = { id: 'first-player', faction: 'player', profession: 'warrior', power: 2 };
  board[2][0] = { id: 'chain-player', faction: 'player', profession: 'mage', power: 2 };

  const result = settleBattle(board);
  const continuedResult = settleBattle(result.board, result.morale);

  assert.equal(result.rounds.length, 2);
  assert.equal(result.rounds[0].morale, 2);
  assert.equal(result.rounds[1].morale, 3);
  assert.equal(result.rounds[0].moraleGain, 1);
  assert.equal(result.rounds[1].moraleGain, 1);
  assert.ok(result.logs.some((entry) =>
    entry.includes('第 2 轮·第 1 列：我方战力 6，敌方威胁 3，区域胜利。')));
  assert.equal(result.morale, 3);
  assert.equal(continuedResult.morale, 3);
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
  assert.equal(result.rounds[0].moraleGain, 1);
  assert.equal(result.morale, 2);
});

test('同轮消灭多个敌人时士气按去重后的敌人总数增加', () => {
  const board = createEmptyBoard();
  board[0][0] = { id: 'enemy-1', faction: 'enemy', profession: 'special', threat: 1 };
  board[0][2] = { id: 'enemy-2', faction: 'enemy', profession: 'special', threat: 1 };
  board[0][1] = { id: 'player', faction: 'player', profession: 'warrior', power: 3 };

  const result = settleBattle(board);

  assert.equal(result.rounds[0].defeated.length, 2);
  assert.equal(result.rounds[0].moraleGain, 2);
  assert.equal(result.morale, 3);
  assert.equal(result.removedCount, 2);
});

test('默认敌方布局只有唯一的最少两单位解，敌方英雄威胁最高', () => {
  const enemyBoard = createEmptyBoard();
  DEMO_ENEMIES.forEach(({ row, col, profession, threat }) => {
    enemyBoard[row][col] = { id: `enemy-${row}-${col}`, faction: 'enemy', profession, power: threat, threat };
  });
  const hero = DEMO_ENEMIES.find(({ profession }) => profession === 'hero');
  assert.ok(hero);
  assert.ok(DEMO_ENEMIES.every((enemy) =>
    enemy.profession === 'hero' || enemy.threat < hero.threat
  ));

  const hand = { warrior: 1, assassin: 1, mage: 1, special: 2, hero: 1 };
  const professions = Object.keys(hand);
  const emptyCells = [];
  enemyBoard.forEach((line, row) => line.forEach((unit, col) => {
    if (!unit)
      emptyCells.push({ row, col });
  }));
  const solutions = [];

  function search(placed, used, startIndex) {
    if (placed.length > 0) {
      const board = enemyBoard.map((line) => line.slice());
      placed.forEach(({ position, profession }) => {
        board[position.row][position.col] = {
          id: `player-${position.row}-${position.col}`,
          faction: 'player',
          profession,
          power: 2,
        };
      });
      if (settleBattle(board).victory) {
        solutions.push(placed.map(({ position, profession }) => ({
          ...position,
          profession,
        })));
      }
    }
    if (placed.length === 2)
      return;
    for (let index = startIndex; index < emptyCells.length; index += 1) {
      const position = emptyCells[index];
      for (const profession of professions) {
        if (used[profession] >= hand[profession])
          continue;
        const board = enemyBoard.map((line) => line.slice());
        placed.forEach((entry) => {
          board[entry.position.row][entry.position.col] = {
            faction: 'player',
            profession: entry.profession,
            power: 2,
          };
        });
        if (!checkPlacement(board, profession, position).valid)
          continue;
        used[profession] += 1;
        placed.push({ position, profession });
        search(placed, used, index + 1);
        placed.pop();
        used[profession] -= 1;
      }
    }
  }

  search([], Object.fromEntries(professions.map((profession) => [profession, 0])), 0);
  assert.deepEqual(solutions, [[
    { row: 1, col: 0, profession: 'assassin' },
    { row: 3, col: 2, profession: 'mage' },
  ]]);
});
