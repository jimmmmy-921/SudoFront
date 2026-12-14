(function () {
'use strict';

const SudoFront = globalThis.SudoFront;

const PROFESSIONS = [
    {
        id: 'warrior',
        name: '战士',
        mark: '刃',
        color: '#b9834b',
        description: '重甲与盾牌',
    },
    {
        id: 'assassin',
        name: '刺客',
        mark: '影',
        color: '#728b81',
        description: '轻装与双刃',
    },
    {
        id: 'mage',
        name: '法师',
        mark: '术',
        color: '#7898bd',
        description: '法袍与灵杖',
    },
    {
        id: 'special',
        name: '特殊',
        mark: '卫',
        color: '#c4aa69',
        description: '秘银守卫',
    },
    {
        id: 'hero',
        name: '英雄',
        mark: '王',
        color: '#d8b25e',
        description: '每场限放一次',
    },
];
function getProfession(profession) {
    const definition = PROFESSIONS.find((item) => item.id === profession);
    if (!definition) {
        throw new Error(`Unknown profession: ${profession}`);
    }
    return definition;
}

const SOLDIERS = [
    { profession: 'warrior', name: '铁壁军团' },
    { profession: 'assassin', name: '夜行军团' },
    { profession: 'mage', name: '星火军团' },
    { profession: 'special', name: '秘银军团' },
];

const HERO = {
    name: '远征统领',
    profession: 'hero',
};

const DEMO_ENEMIES = [
    { row: 0, col: 0, profession: 'warrior', threat: 2 },
    { row: 0, col: 2, profession: 'assassin', threat: 5 },
    { row: 1, col: 1, profession: 'mage', threat: 5 },
    { row: 1, col: 3, profession: 'special', threat: 5 },
    { row: 2, col: 0, profession: 'mage', threat: 1 },
    { row: 2, col: 2, profession: 'hero', threat: 9 },
    { row: 3, col: 1, profession: 'special', threat: 5 },
    { row: 3, col: 3, profession: 'warrior', threat: 3 },
];

Object.assign(SudoFront, { PROFESSIONS, getProfession, SOLDIERS, HERO, DEMO_ENEMIES });
})();
