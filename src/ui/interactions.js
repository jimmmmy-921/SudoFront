(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { DEMO_ENEMIES, PROFESSIONS, getProfession, createEmptyBoard, checkPlacement, settleBattle, createBattlefield } = SudoFront;

function initializeBattlefield() {
    const battlefieldElement = document.querySelector('#battlefield');
    const optionsElement = document.querySelector('#unit-options');
    const enemyOptionsElement = document.querySelector('#enemy-options');
    const clearButton = document.querySelector('#clear-battlefield');
    const settleButton = document.querySelector('#settle-battlefield');
    const logButton = document.querySelector('#toggle-battle-log');
    const logDrawer = document.querySelector('#battle-log');
    const logEntries = document.querySelector('#battle-log-entries');
    const feedbackElement = document.querySelector('#feedback');
    const tooltipElement = document.querySelector('#unit-tooltip');
    const tooltipProfession = document.querySelector('#unit-tooltip-profession');
    const tooltipFaction = document.querySelector('#unit-tooltip-faction');
    const tooltipPower = document.querySelector('#unit-tooltip-power');
    const drawerElement = document.querySelector('#unit-drawer');
    const portraitCanvas = document.querySelector('#unit-portrait');
    const drawerProfession = document.querySelector('#drawer-profession');
    const drawerFaction = document.querySelector('#drawer-faction');
    const drawerPower = document.querySelector('#drawer-power');
    if (!battlefieldElement || !optionsElement || !enemyOptionsElement || !clearButton ||
        !settleButton || !logButton || !logDrawer || !logEntries ||
        !feedbackElement || !tooltipElement || !tooltipProfession || !tooltipFaction ||
        !tooltipPower || !drawerElement || !portraitCanvas || !drawerProfession ||
        !drawerFaction || !drawerPower) {
        throw new Error('Battlefield interface is missing required elements.');
    }

    let board = createEmptyBoard();
    DEMO_ENEMIES.forEach(({ row, col, profession }, index) => {
        board[row][col] = { id: `enemy-${index}`, profession, faction: 'enemy', power: 0 };
    });
    let selection = 'warrior';
    let selectedFaction = 'player';
    let heroPlaced = false;
    let unitSequence = 0;
    let selectedPosition = null;
    let hoveredUnit = null;
    let settling = false;
    let battlefield;

    function clearUnitSelection() {
        selectedPosition = null;
        drawerElement.hidden = true;
        battlefield.setSelectedCell(null);
    }

    function selectUnit(position) {
        const unit = board[position.row][position.col];
        selectedPosition = { ...position };
        drawerProfession.textContent = getProfession(unit.profession).name;
        drawerFaction.textContent = unit.faction === 'enemy' ? '敌方' : '我方';
        drawerPower.value = String(unit.power);
        drawerElement.hidden = false;
        battlefield.setSelectedCell(selectedPosition);
        battlefield.renderPortrait(unit.profession, unit.faction);
    }

    function updateOptions() {
        for (const [element, faction] of [[optionsElement, 'player'], [enemyOptionsElement, 'enemy']]) {
            element.querySelectorAll('[data-profession]').forEach((button) => {
                button.setAttribute('aria-pressed', String(
                    button.dataset.profession === selection && faction === selectedFaction
                ));
                button.disabled = settling || (faction === 'player' && button.dataset.profession === 'hero' && heroPlaced);
            });
        }
    }

    function onCellActivate(position) {
        if (settling)
            return;
        if (board[position.row][position.col]) {
            selectUnit(position);
            return;
        }
        clearUnitSelection();
        const result = checkPlacement(board, selection, position);
        if (!result.valid) {
            feedbackElement.textContent = `第 ${position.row + 1} 行、第 ${position.col + 1} 列：${result.reason}`;
            battlefield.showInvalidCell(position);
            return;
        }
        board[position.row][position.col] = {
            id: `${selectedFaction}-placed-${unitSequence++}`,
            profession: selection,
            faction: selectedFaction,
            power: 0,
        };
        const factionName = selectedFaction === 'enemy' ? '敌方' : '我方';
        feedbackElement.textContent = `${factionName}${getProfession(selection).name}已部署到第 ${position.row + 1} 行、第 ${position.col + 1} 列。`;
        if (selection === 'hero' && selectedFaction === 'player') {
            heroPlaced = true;
            selection = 'warrior';
            selectedFaction = 'player';
            battlefield.setSelection(selection);
        }
        battlefield.updateBoard(board);
        updateOptions();
    }

    function addProfessionOptions(element, faction) {
        PROFESSIONS.forEach((profession) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'unit-option';
            button.dataset.profession = profession.id;
            button.textContent = profession.name;
            button.setAttribute('aria-label', `选择${faction === 'enemy' ? '敌方' : '我方'}${profession.name}`);
            button.addEventListener('click', () => {
                selection = profession.id;
                selectedFaction = faction;
                battlefield.setSelection(selection);
                updateOptions();
                feedbackElement.textContent = `${faction === 'enemy' ? '敌方' : '我方'}${profession.name}已选中，点击空格放置。`;
            });
            element.append(button);
        });
    }

    function showUnitTooltip(position, event) {
        if (settling)
            return;
        const unit = position && board[position.row][position.col];
        if (!unit) {
            hoveredUnit = null;
            tooltipElement.hidden = true;
            return;
        }
        hoveredUnit = unit;
        tooltipProfession.textContent = getProfession(unit.profession).name;
        tooltipFaction.textContent = unit.faction === 'enemy' ? '敌方' : '我方';
        tooltipPower.textContent = String(unit.power);
        tooltipElement.hidden = false;
        const maxLeft = Math.max(8, window.innerWidth - tooltipElement.offsetWidth - 8);
        const maxTop = Math.max(8, window.innerHeight - tooltipElement.offsetHeight - 8);
        tooltipElement.style.left = `${Math.max(8, Math.min(event.clientX + 14, maxLeft))}px`;
        tooltipElement.style.top = `${Math.max(8, Math.min(event.clientY + 14, maxTop))}px`;
    }

    addProfessionOptions(enemyOptionsElement, 'enemy');
    addProfessionOptions(optionsElement, 'player');
    battlefield = createBattlefield(battlefieldElement, onCellActivate, showUnitTooltip, portraitCanvas);
    battlefield.updateBoard(board);
    logButton.addEventListener('click', () => {
        logDrawer.hidden = !logDrawer.hidden;
        logButton.setAttribute('aria-expanded', String(!logDrawer.hidden));
    });
    clearButton.addEventListener('click', () => {
        board.forEach((row) => row.fill(null));
        heroPlaced = false;
        clearUnitSelection();
        hoveredUnit = null;
        tooltipElement.hidden = true;
        battlefield.updateBoard(board);
        updateOptions();
        feedbackElement.textContent = '战场已清空。';
    });
    settleButton.addEventListener('click', async () => {
        const result = settleBattle(board);
        settling = true;
        clearButton.disabled = true;
        settleButton.disabled = true;
        updateOptions();
        clearUnitSelection();
        hoveredUnit = null;
        tooltipElement.hidden = true;
        logEntries.replaceChildren();
        result.logs.forEach((message) => {
            const entry = document.createElement('p');
            entry.className = 'battle-log-entry';
            entry.textContent = message;
            logEntries.append(entry);
        });
        try {
            await battlefield.animateSettlement(result.rounds);
            feedbackElement.textContent = result.victory ? '结算完成，战斗胜利。' : '结算完成，仍有敌方单位。';
        }
        catch (error) {
            console.error('Settlement animation failed:', error);
            feedbackElement.textContent = '结算动画播放失败，已更新战场结算结果。';
        }
        finally {
            board = result.board;
            battlefield.updateBoard(board);
            settling = false;
            clearButton.disabled = false;
            settleButton.disabled = false;
            updateOptions();
        }
    });
    drawerPower.addEventListener('change', () => {
        if (!selectedPosition)
            return;
        const unit = board[selectedPosition.row][selectedPosition.col];
        const value = drawerPower.valueAsNumber;
        if (!Number.isFinite(value)) {
            drawerPower.value = String(unit.power);
            feedbackElement.textContent = '请输入有效数值。';
            return;
        }
        unit.power = value;
        if (hoveredUnit === unit)
            tooltipPower.textContent = String(value);
        feedbackElement.textContent = `单位战斗力已更新为 ${value}。`;
    });
    updateOptions();
}

Object.assign(SudoFront, { initializeBattlefield });
initializeBattlefield();
})();
