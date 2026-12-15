(function () {
'use strict';

const { PROFESSIONS, layoutCards, readBattleLayouts, saveBattleLayout } = globalThis.SudoFront;
const list = document.querySelector('#saved-layouts');
const dialog = document.querySelector('#card-editor-dialog');
const cardCount = document.querySelector('#card-count');
const editorRows = document.querySelector('#card-editor-rows');
const saveButton = document.querySelector('#save-cards');
const closeButton = document.querySelector('#close-card-editor');
const feedback = document.querySelector('#feedback');
let editingLayout = null;
let cards = [];

if (!list || !dialog || !cardCount || !editorRows || !saveButton || !closeButton || !feedback)
    throw new Error('Game layout list is missing required elements.');

function renderRows() {
    editorRows.replaceChildren();
    cards.forEach((card, index) => {
        const row = document.createElement('div');
        row.className = 'card-editor-row';
        const profession = document.createElement('select');
        profession.setAttribute('aria-label', `第 ${index + 1} 张牌职业`);
        PROFESSIONS.forEach((definition) => {
            const option = document.createElement('option');
            option.value = definition.id;
            option.textContent = definition.name;
            option.selected = definition.id === card.profession;
            profession.append(option);
        });
        profession.addEventListener('change', () => {
            cards[index].profession = profession.value;
        });
        const power = document.createElement('input');
        power.type = 'number';
        power.step = 'any';
        power.value = String(card.power);
        power.setAttribute('aria-label', `第 ${index + 1} 张牌战斗力`);
        power.addEventListener('change', () => {
            cards[index].power = power.valueAsNumber;
        });
        row.append(profession, power);
        editorRows.append(row);
    });
}

function openEditor(layout) {
    editingLayout = layout;
    cards = layoutCards(layout);
    cardCount.value = String(cards.length);
    renderRows();
    dialog.showModal();
}

cardCount.addEventListener('change', () => {
    const nextCount = cardCount.valueAsNumber;
    if (!Number.isInteger(nextCount) || nextCount < 0) {
        cardCount.value = String(cards.length);
        feedback.textContent = '卡牌数量必须是非负整数。';
        return;
    }
    while (cards.length < nextCount)
        cards.push({ profession: 'warrior', power: 2 });
    cards.length = nextCount;
    renderRows();
});

saveButton.addEventListener('click', () => {
    if (!editingLayout)
        return;
    try {
        saveBattleLayout(window.localStorage, { ...editingLayout, cards }, true);
        dialog.close();
        feedback.textContent = `布局“${editingLayout.name}”的手牌已更新。`;
    }
    catch (error) {
        console.error('Failed to save game layout cards:', error);
        feedback.textContent = `手牌保存失败：${error.message}`;
        window.alert(feedback.textContent);
    }
});

closeButton.addEventListener('click', () => dialog.close());

try {
    const layouts = readBattleLayouts(window.localStorage);
    if (layouts.length === 0) {
        const item = document.createElement('li');
        item.className = 'saved-layout-empty';
        item.textContent = '没有保存的布局。';
        list.append(item);
    }
    else {
        layouts.forEach((layout) => {
            const item = document.createElement('li');
            const name = document.createElement('span');
            name.className = 'saved-layout-name';
            name.textContent = layout.name;
            const enterLink = document.createElement('a');
            enterLink.className = 'clear-battlefield saved-layout-enter';
            enterLink.textContent = '进入关卡';
            enterLink.href = `gametest.html?layout=${encodeURIComponent(layout.name)}`;
            const editButton = document.createElement('button');
            editButton.type = 'button';
            editButton.className = 'clear-battlefield saved-layout-edit';
            editButton.textContent = '编辑卡牌';
            editButton.addEventListener('click', () => openEditor(layout));
            item.className = 'saved-layout-item';
            item.append(name, enterLink, editButton);
            list.append(item);
        });
    }
}
catch (error) {
    console.error('Failed to read saved game layouts:', error);
    feedback.textContent = `布局列表加载失败：${error.message}`;
    window.alert(feedback.textContent);
}
})();
