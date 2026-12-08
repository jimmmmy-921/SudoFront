(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { DEMO_ENEMIES, HERO, getProfession, SOLDIERS, createEmptyBoard, checkPlacement, createBattlefield } = SudoFront;

function initializeBattlefield() {
    const battlefieldElement = document.querySelector('#battlefield');
    const optionsElement = document.querySelector('#unit-options');
    const feedbackElement = document.querySelector('#feedback');
    const feedbackText = document.querySelector('#feedback-text');
    const selectedMark = document.querySelector('#selected-mark');
    const selectedName = document.querySelector('#selected-name');
    const selectedDescription = document.querySelector('#selected-description');
    const playerCount = document.querySelector('#player-count');
    const enemyCount = document.querySelector('#enemy-count');
    const emptyCount = document.querySelector('#empty-count');
    const resetButton = document.querySelector('#reset-button');
    if (!battlefieldElement ||
        !optionsElement ||
        !feedbackElement ||
        !feedbackText ||
        !selectedMark ||
        !selectedName ||
        !selectedDescription ||
        !playerCount ||
        !enemyCount ||
        !emptyCount ||
        !resetButton) {
        throw new Error('Battlefield interface is missing required elements.');
    }
    let board = createDemoBoard();
    let selection = 'warrior';
    let heroPlaced = false;
    let unitSequence = 0;
    function setFeedback(message, kind) {
        feedbackText.textContent = message;
        feedbackElement.dataset.kind = kind;
    }
    function getUnits(faction) {
        return board.flat().filter((unit) => unit?.faction === faction).length;
    }
    function updateSummary() {
        const empty = board.flat().filter((unit) => unit === null).length;
        playerCount.textContent = String(getUnits('player'));
        enemyCount.textContent = String(getUnits('enemy'));
        emptyCount.textContent = `${empty} 格空闲`;
    }
    function updateSelectedUnit() {
        const definition = getProfession(selection);
        selectedMark.textContent = definition.mark;
        selectedMark.style.setProperty('--unit-color', definition.color);
        selectedName.textContent = selection === 'hero'
            ? HERO.name
            : SOLDIERS.find((soldier) => soldier.profession === selection)?.name ?? definition.name;
        selectedDescription.textContent = `${definition.name} · ${definition.description}`;
        optionsElement.querySelectorAll('[data-profession]').forEach((button) => {
            button.setAttribute('aria-pressed', String(button.dataset.profession === selection));
            button.disabled = button.dataset.profession === 'hero' && heroPlaced;
        });
    }
    function updateBoardView() {
        battlefield.updateBoard(board);
        updateSummary();
        updateSelectedUnit();
    }
    function onCellActivate(position) {
        const result = checkPlacement(board, selection, position);
        if (!result.valid) {
            setFeedback(`第 ${position.row + 1} 行、第 ${position.col + 1} 列：${result.reason}`, 'error');
            return;
        }
        board[position.row][position.col] = {
            id: `player-${unitSequence++}`,
            profession: selection,
            faction: 'player',
        };
        if (selection === 'hero')
            heroPlaced = true;
        setFeedback(`${getProfession(selection).name}已部署到第 ${position.row + 1} 行、第 ${position.col + 1} 列。`, 'success');
        updateBoardView();
    }
    function createUnitOption(profession, name, detail) {
        const definition = getProfession(profession);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'unit-option';
        button.dataset.profession = profession;
        button.style.setProperty('--unit-color', definition.color);
        button.setAttribute('aria-pressed', String(profession === selection));
        const mark = document.createElement('span');
        mark.className = 'unit-mark';
        mark.setAttribute('aria-hidden', 'true');
        mark.textContent = definition.mark;
        const copy = document.createElement('span');
        copy.className = 'unit-copy';
        const nameElement = document.createElement('span');
        nameElement.className = 'unit-name';
        nameElement.textContent = name;
        const detailElement = document.createElement('span');
        detailElement.className = 'unit-detail';
        detailElement.textContent = detail;
        copy.append(nameElement, detailElement);
        const action = document.createElement('span');
        action.className = 'unit-action';
        action.textContent = profession === 'hero' ? '限放一次' : '军团';
        button.append(mark, copy, action);
        button.addEventListener('click', () => {
            selection = profession;
            battlefield.setSelection(selection);
            updateSelectedUnit();
            setFeedback(`${definition.name}已选中，点击一个可用空格部署。`, 'guide');
        });
        return button;
    }
    function renderUnitOptions() {
        const fragment = document.createDocumentFragment();
        SOLDIERS.forEach((soldier) => {
            const definition = getProfession(soldier.profession);
            fragment.append(createUnitOption(soldier.profession, soldier.name, `${definition.name} · ${definition.description}`));
        });
        const divider = document.createElement('div');
        divider.className = 'hero-divider';
        divider.setAttribute('aria-hidden', 'true');
        fragment.append(divider);
        fragment.append(createUnitOption('hero', HERO.name, `英雄 · ${getProfession('hero').description}`));
        optionsElement.replaceChildren(fragment);
    }
    function reset() {
        board = createDemoBoard();
        selection = 'warrior';
        heroPlaced = false;
        unitSequence = 0;
        battlefield.setSelection(selection);
        battlefield.setFocusedCell({ row: 0, col: 0 });
        setFeedback('选择军团，再点击可用格。', 'guide');
        updateBoardView();
    }
    function createDemoBoard() {
        const demoBoard = createEmptyBoard();
        DEMO_ENEMIES.forEach(({ row, col, profession }, index) => {
            demoBoard[row][col] = {
                id: `enemy-${index}`,
                profession,
                faction: 'enemy',
            };
        });
        return demoBoard;
    }
    renderUnitOptions();
    const battlefield = createBattlefield(battlefieldElement, onCellActivate);
    battlefield.setSelection(selection);
    battlefield.updateBoard(board);
    updateSummary();
    updateSelectedUnit();
    resetButton.addEventListener('click', reset);
    setFeedback('选择军团，再点击可用格。', 'guide');
}

Object.assign(SudoFront, { initializeBattlefield });
initializeBattlefield();
})();
