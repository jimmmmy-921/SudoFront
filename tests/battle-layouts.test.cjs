const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../src/domain/board.js');
require('../src/content/units.js');
require('../src/ui/battle-layouts.js');
const { createEmptyBoard, createBattleLayout, boardFromLayout, readBattleLayouts, saveBattleLayout, deleteBattleLayout } = globalThis.SudoFront;

function createStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('保存并恢复双方单位、数值和士气，JSON 可独立使用', () => {
  const storage = createStorage();
  const board = createEmptyBoard();
  board[0][1] = { id: 'enemy', profession: 'mage', faction: 'enemy', power: -2, threat: 3.5 };
  board[3][2] = { id: 'player', profession: 'hero', faction: 'player', power: 7 };
  const layout = createBattleLayout('  测试  ', board, 4);
  saveBattleLayout(storage, layout);
  board[3][2].power = 99;

  const [saved] = readBattleLayouts(storage);
  const restored = boardFromLayout(JSON.parse(JSON.stringify(saved, null, 2)));
  assert.equal(saved.name, '测试');
  assert.equal(saved.morale, 4);
  assert.deepEqual(restored[0][1], { id: 'layout-0-1', profession: 'mage', faction: 'enemy', power: -2, threat: 3.5 });
  assert.deepEqual(restored[3][2], { id: 'layout-3-2', profession: 'hero', faction: 'player', power: 7 });
  assert.equal(restored[1][1], null);
  assert.equal(saved.cards.length, 5);
});

test('多个布局独立保存，同名布局仅在确认更新时覆盖', () => {
  const storage = createStorage();
  const board = createEmptyBoard();
  saveBattleLayout(storage, createBattleLayout('甲', board, 1));
  saveBattleLayout(storage, createBattleLayout('乙', board, 2));
  assert.throws(() => saveBattleLayout(storage, createBattleLayout('甲', board, 1)), /同名/);
  assert.deepEqual(readBattleLayouts(storage).map((layout) => layout.name), ['甲', '乙']);
  board[0][0] = { profession: 'warrior', faction: 'player', power: 5 };
  assert.equal(saveBattleLayout(storage, createBattleLayout('甲', board, 3), true), true);
  const updated = readBattleLayouts(storage);
  assert.deepEqual(updated.map((layout) => layout.name), ['甲', '乙']);
  assert.equal(updated[0].morale, 3);
  assert.equal(updated[0].units[0].power, 5);

  storage.setItem('sudofront.battle-layouts', '{');
  assert.throws(() => saveBattleLayout(storage, createBattleLayout('丙', board, 1)), SyntaxError);
  assert.equal(storage.getItem('sudofront.battle-layouts'), '{');
});

test('拒绝无效的坐标、重复格子和非有限数值', () => {
  const unit = { row: 0, col: 0, profession: 'warrior', faction: 'player', power: 1 };
  const layout = { version: 1, name: '布局', morale: 1, units: [unit] };
  assert.throws(() => boardFromLayout({ ...layout, units: [{ ...unit, row: 4 }] }));
  assert.throws(() => boardFromLayout({ ...layout, units: [unit, unit] }));
  assert.throws(() => boardFromLayout({ ...layout, units: [{ ...unit, power: NaN }] }));
  assert.throws(() => boardFromLayout({ ...layout, morale: 0 }));
  assert.throws(() => boardFromLayout({ ...layout, cards: [{ profession: 'unknown', power: 2 }] }));
  assert.throws(() => boardFromLayout({ ...layout, cards: [{ profession: 'warrior', power: NaN }] }));
});

test('删除选中的布局并保留其他布局，缺失或损坏时不写入', () => {
  const storage = createStorage();
  const board = createEmptyBoard();
  saveBattleLayout(storage, createBattleLayout('甲', board, 1));
  saveBattleLayout(storage, createBattleLayout('乙', board, 2));
  deleteBattleLayout(storage, '甲');
  assert.deepEqual(readBattleLayouts(storage).map((layout) => layout.name), ['乙']);
  const stored = storage.getItem('sudofront.battle-layouts');
  assert.throws(() => deleteBattleLayout(storage, '甲'), /不存在/);
  assert.equal(storage.getItem('sudofront.battle-layouts'), stored);
  const failingStorage = { getItem: storage.getItem, setItem: () => { throw new Error('存储不可用'); } };
  assert.throws(() => deleteBattleLayout(failingStorage, '乙'), /存储不可用/);
  assert.equal(storage.getItem('sudofront.battle-layouts'), stored);
  deleteBattleLayout(storage, '乙');
  assert.deepEqual(readBattleLayouts(storage), []);
  storage.setItem('sudofront.battle-layouts', '{');
  assert.throws(() => deleteBattleLayout(storage, '乙'), SyntaxError);
  assert.equal(storage.getItem('sudofront.battle-layouts'), '{');
});
