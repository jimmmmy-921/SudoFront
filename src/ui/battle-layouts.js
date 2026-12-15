(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BOARD_SIZE, PROFESSIONS, createEmptyBoard } = SudoFront;
const LAYOUTS_KEY = 'sudofront.battle-layouts';
const DEFAULT_CARDS = [
    { profession: 'warrior', power: 2 },
    { profession: 'assassin', power: 2 },
    { profession: 'mage', power: 2 },
    { profession: 'special', power: 2 },
    { profession: 'hero', power: 2 },
];

function layoutCards(layout) {
    const cards = layout.cards ?? DEFAULT_CARDS;
    if (!Array.isArray(cards) || cards.some((card) =>
        !card ||
        !PROFESSIONS.some((profession) => profession.id === card.profession) ||
        !Number.isFinite(card.power)))
        throw new Error('布局手牌数据无效。');
    return cards.map((card) => ({ ...card }));
}

function boardFromLayout(layout) {
    if (!layout || layout.version !== 1 || typeof layout.name !== 'string' || !layout.name.trim() ||
        !Number.isFinite(layout.morale) || layout.morale < 1 || !Array.isArray(layout.units))
        throw new Error('布局数据格式无效。');
    layoutCards(layout);

    const board = createEmptyBoard();
    let playerHeroes = 0;
    for (const unit of layout.units) {
        if (!unit || !Number.isInteger(unit.row) || !Number.isInteger(unit.col) ||
            unit.row < 0 || unit.row >= BOARD_SIZE || unit.col < 0 || unit.col >= BOARD_SIZE ||
            board[unit.row][unit.col] ||
            !PROFESSIONS.some((profession) => profession.id === unit.profession) ||
            !['player', 'enemy'].includes(unit.faction) ||
            !Number.isFinite(unit.power) ||
            (unit.threat !== undefined && !Number.isFinite(unit.threat)))
            throw new Error('布局中的单位数据无效。');
        if (unit.faction === 'player' && unit.profession === 'hero' && ++playerHeroes > 1)
            throw new Error('布局中有多个我方英雄。');
        const { row, col, profession, faction, power, threat } = unit;
        board[row][col] = { id: `layout-${row}-${col}`, profession, faction, power };
        if (threat !== undefined)
            board[row][col].threat = threat;
    }
    return board;
}

function createBattleLayout(name, board, morale, cards = DEFAULT_CARDS) {
    const units = [];
    board.forEach((line, row) => line.forEach((unit, col) => {
        if (unit) {
            const { profession, faction, power, threat } = unit;
            const savedUnit = { row, col, profession, faction, power };
            if (threat !== undefined)
                savedUnit.threat = threat;
            units.push(savedUnit);
        }
    }));
    const layout = { version: 1, name: name.trim(), morale, units, cards: cards.map((card) => ({ ...card })) };
    boardFromLayout(layout);
    return layout;
}

function readBattleLayouts(storage) {
    const stored = storage.getItem(LAYOUTS_KEY);
    if (stored === null)
        return [];
    const layouts = JSON.parse(stored);
    if (!Array.isArray(layouts))
        throw new Error('保存的布局列表格式无效。');
    layouts.forEach(boardFromLayout);
    return layouts;
}

function saveBattleLayout(storage, layout, replaceExisting = false) {
    const layouts = readBattleLayouts(storage);
    boardFromLayout(layout);
    const index = layouts.findIndex((saved) => saved.name === layout.name);
    if (index !== -1 && !replaceExisting)
        throw new Error('已存在同名布局，请确认后更新。');
    if (index === -1)
        layouts.push(layout);
    else
        layouts[index] = layout;
    storage.setItem(LAYOUTS_KEY, JSON.stringify(layouts, null, 2));
    return index !== -1;
}

function deleteBattleLayout(storage, name) {
    const layouts = readBattleLayouts(storage);
    const index = layouts.findIndex((layout) => layout.name === name);
    if (index === -1)
        throw new Error('要删除的布局不存在，请重新打开布局列表。');
    layouts.splice(index, 1);
    storage.setItem(LAYOUTS_KEY, JSON.stringify(layouts, null, 2));
    return layouts;
}

Object.assign(SudoFront, { createBattleLayout, boardFromLayout, layoutCards, readBattleLayouts, saveBattleLayout, deleteBattleLayout });
})();
