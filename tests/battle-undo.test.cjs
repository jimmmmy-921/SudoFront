'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createInterface() {
    class Element {
        constructor() {
            this.children = [];
            this.listeners = {};
            this.dataset = {};
            this.hidden = false;
            this.disabled = false;
            this.value = '';
            this.textContent = '';
            this.selectedIndex = 0;
        }
        addEventListener(type, handler) { this.listeners[type] = handler; }
        dispatch(type) { return this.listeners[type]?.({ target: this }); }
        append(child) { this.children.push(child); }
        replaceChildren() { this.children = []; }
        querySelectorAll() { return this.children; }
        setAttribute(name, value) { this[name] = value; }
        showModal() { this.open = true; }
        close() { this.open = false; }
        get valueAsNumber() { return Number(this.value); }
    }

    const elements = new Map();
    const document = {
        querySelector(selector) {
            if (!elements.has(selector))
                elements.set(selector, new Element());
            return elements.get(selector);
        },
        createElement() { return new Element(); },
        addEventListener() {},
    };
    document.querySelector('#undo-battlefield').disabled = true;
    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const context = vm.createContext({ document, window: { localStorage: storage }, console });
    for (const file of ['src/domain/board.js', 'src/domain/settlement.js', 'src/content/units.js', 'src/ui/battle-layouts.js'])
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
    context.SudoFront.DEMO_ENEMIES = [];

    const battlefield = {
        updateBoard(board) { this.board = board; },
        setMorale(morale) { this.morale = morale; },
        setSelection() {},
        setSelectedCell() {},
        renderPortrait() {},
        refreshUnitStatBadges() {},
        showInvalidCell() {},
        async animateSettlement() {},
    };
    context.SudoFront.createBattlefield = (_element, activate) => {
        battlefield.activate = activate;
        return battlefield;
    };
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/ui/interactions.js'), 'utf8'), context);
    const element = (id) => document.querySelector(`#${id}`);
    const select = (faction, profession) => {
        const options = element(faction === 'enemy' ? 'enemy-options' : 'unit-options');
        options.children.find((button) => button.dataset.profession === profession).dispatch('click');
    };
    const click = (id) => element(id).dispatch('click');
    return { element, select, click, battlefield, storage, window: context.window, api: context.SudoFront };
}

test('后撤结算恢复单位、士气和日志，并可连续撤销数值与部署', async () => {
    const ui = createInterface();
    const { battlefield, click, element, select } = ui;
    assert.equal(element('undo-battlefield').disabled, true);
    battlefield.activate({ row: 0, col: 0 });
    select('enemy', 'assassin');
    battlefield.activate({ row: 0, col: 1 });
    battlefield.activate({ row: 0, col: 0 });
    element('drawer-power').value = '2';
    element('drawer-power').dispatch('change');
    await click('settle-battlefield');
    assert.equal(battlefield.board[0][1], null);
    assert.ok(battlefield.morale > 1);
    assert.ok(element('battle-log-entries').children.length > 0);

    click('undo-battlefield');
    assert.equal(battlefield.board[0][1].profession, 'assassin');
    assert.equal(battlefield.board[0][0].power, 2);
    assert.equal(battlefield.morale, 1);
    assert.equal(element('battle-log-entries').children.length, 0);
    click('undo-battlefield');
    assert.equal(battlefield.board[0][0].power, 2);
    click('undo-battlefield');
    assert.equal(battlefield.board[0][1], null);
    click('undo-battlefield');
    assert.equal(battlefield.board[0][0], null);
    assert.equal(element('undo-battlefield').disabled, true);
});

test('后撤保留清空、加载和删除之前的历史并恢复英雄限制', () => {
    const ui = createInterface();
    const { battlefield, click, element, select, api, storage } = ui;
    select('player', 'hero');
    battlefield.activate({ row: 0, col: 0 });
    const heroButton = element('unit-options').children.find((button) => button.dataset.profession === 'hero');
    assert.equal(heroButton.disabled, true);
    battlefield.activate({ row: 0, col: 0 });
    click('delete-unit');
    assert.equal(heroButton.disabled, false);
    click('undo-battlefield');
    assert.equal(heroButton.disabled, true);
    click('clear-battlefield');
    assert.equal(battlefield.board[0][0], null);

    const layout = api.createBattleLayout('布局', api.createEmptyBoard(), 3);
    api.saveBattleLayout(storage, layout);
    click('load-layout');
    click('confirm-load-layout');
    assert.equal(battlefield.morale, 3);
    click('undo-battlefield');
    assert.equal(battlefield.morale, 1);
    assert.equal(battlefield.board[0][0], null);
    click('undo-battlefield');
    assert.equal(battlefield.board[0][0].profession, 'hero');
    assert.equal(heroButton.disabled, true);
    click('undo-battlefield');
    assert.equal(battlefield.board[0][0], null);
    assert.equal(heroButton.disabled, false);
});

test('结算动画中禁用后撤，结束后恢复', async () => {
    const { battlefield, click, element } = createInterface();
    let finish;
    battlefield.animateSettlement = () => new Promise((resolve) => { finish = resolve; });
    const settlement = click('settle-battlefield');
    assert.equal(element('undo-battlefield').disabled, true);
    finish();
    await settlement;
    assert.equal(element('undo-battlefield').disabled, false);
});

test('确认后删除所选布局，取消不删除，删除最后一项后关闭列表', () => {
    const { click, element, api, storage, window } = createInterface();
    const board = api.createEmptyBoard();
    api.saveBattleLayout(storage, api.createBattleLayout('甲', board, 1));
    api.saveBattleLayout(storage, api.createBattleLayout('乙', board, 1));
    click('load-layout');
    element('layout-list').selectedIndex = 1;
    window.confirm = () => false;
    click('delete-layout');
    assert.equal(api.readBattleLayouts(storage).length, 2);
    assert.equal(element('layout-list').children.length, 2);

    window.confirm = () => true;
    click('delete-layout');
    assert.equal(api.readBattleLayouts(storage)[0].name, '甲');
    assert.equal(element('layout-list').children[0].textContent, '甲');
    assert.equal(element('layout-list').selectedIndex, 0);
    assert.equal(element('layout-dialog').open, true);
    click('delete-layout');
    assert.equal(api.readBattleLayouts(storage).length, 0);
    assert.equal(element('layout-dialog').open, false);
});
