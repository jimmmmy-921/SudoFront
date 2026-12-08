(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { DEMO_ENEMIES, PROFESSIONS, getProfession, createEmptyBoard, checkPlacement, createBattlefield } = SudoFront;

function initializeBattlefield() {
    const battlefieldElement = document.querySelector('#battlefield');
    const optionsElement = document.querySelector('#unit-options');
    const feedbackElement = document.querySelector('#feedback');
    if (!battlefieldElement || !optionsElement || !feedbackElement) {
        throw new Error('Battlefield interface is missing required elements.');
    }

    const board = createEmptyBoard();
    DEMO_ENEMIES.forEach(({ row, col, profession }, index) => {
        board[row][col] = { id: `enemy-${index}`, profession, faction: 'enemy' };
    });
    let selection = 'warrior';
    let heroPlaced = false;
    let unitSequence = 0;

    function updateOptions() {
        optionsElement.querySelectorAll('[data-profession]').forEach((button) => {
            button.setAttribute('aria-pressed', String(button.dataset.profession === selection));
            button.disabled = button.dataset.profession === 'hero' && heroPlaced;
        });
    }

    function onCellActivate(position) {
        const result = checkPlacement(board, selection, position);
        if (!result.valid) {
            feedbackElement.textContent = `第 ${position.row + 1} 行、第 ${position.col + 1} 列：${result.reason}`;
            battlefield.showInvalidCell(position);
            return;
        }
        board[position.row][position.col] = {
            id: `player-${unitSequence++}`,
            profession: selection,
            faction: 'player',
        };
        feedbackElement.textContent = `${getProfession(selection).name}已部署到第 ${position.row + 1} 行、第 ${position.col + 1} 列。`;
        if (selection === 'hero') {
            heroPlaced = true;
            selection = 'warrior';
            battlefield.setSelection(selection);
        }
        battlefield.updateBoard(board);
        updateOptions();
    }

    PROFESSIONS.forEach((profession) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'unit-option';
        button.dataset.profession = profession.id;
        button.textContent = profession.name;
        button.addEventListener('click', () => {
            selection = profession.id;
            battlefield.setSelection(selection);
            updateOptions();
            feedbackElement.textContent = `${profession.name}已选中。`;
        });
        optionsElement.append(button);
    });

    const battlefield = createBattlefield(battlefieldElement, onCellActivate);
    battlefield.updateBoard(board);
    updateOptions();
}

Object.assign(SudoFront, { initializeBattlefield });
initializeBattlefield();
})();
