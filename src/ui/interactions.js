(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { PROFESSIONS, DEMO_ENEMIES, getProfession, createEmptyBoard, checkPlacement, settleBattle, createBattlefield,
    createBattleLayout, boardFromLayout, readBattleLayouts, saveBattleLayout, deleteBattleLayout } = SudoFront;

function initializeBattlefield() {
    const battlefieldElement = document.querySelector('#battlefield');
    const optionsElement = document.querySelector('#unit-options');
    const enemyOptionsElement = document.querySelector('#enemy-options');
    const clearButton = document.querySelector('#clear-battlefield');
    const saveLayoutButton = document.querySelector('#save-layout');
    const loadLayoutButton = document.querySelector('#load-layout');
    const layoutDialog = document.querySelector('#layout-dialog');
    const layoutList = document.querySelector('#layout-list');
    const confirmLoadLayoutButton = document.querySelector('#confirm-load-layout');
    const copyLayoutButton = document.querySelector('#copy-layout');
    const deleteLayoutButton = document.querySelector('#delete-layout');
    const closeLayoutDialogButton = document.querySelector('#close-layout-dialog');
    const settleButton = document.querySelector('#settle-battlefield');
    const undoButton = document.querySelector('#undo-battlefield');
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
    const deleteUnitButton = document.querySelector('#delete-unit');
    const closeUnitDrawerButton = document.querySelector('#close-unit-drawer');
    if (!battlefieldElement || !optionsElement || !enemyOptionsElement || !clearButton ||
        !saveLayoutButton || !loadLayoutButton || !layoutDialog || !layoutList ||
        !confirmLoadLayoutButton || !copyLayoutButton || !deleteLayoutButton || !closeLayoutDialogButton ||
        !settleButton || !undoButton || !logButton || !logDrawer || !logEntries ||
        !feedbackElement || !tooltipElement || !tooltipProfession || !tooltipFaction ||
        !tooltipPower || !drawerElement || !portraitCanvas || !drawerProfession ||
        !drawerFaction || !drawerPower || !deleteUnitButton || !closeUnitDrawerButton) {
        throw new Error('Battlefield interface is missing required elements.');
    }

    let board = createEmptyBoard();
    DEMO_ENEMIES.forEach(({ row, col, profession, threat }, index) => {
        board[row][col] = {
            id: `enemy-${index}`,
            profession,
            faction: 'enemy',
            power: threat,
            threat,
        };
    });
    let selection = 'warrior';
    let selectedFaction = 'player';
    let heroPlaced = false;
    let unitSequence = 0;
    let selectedPosition = null;
    let hoveredUnit = null;
    let settling = false;
    let morale = 1;
    let battlefield;
    let displayedLayouts = [];
    const history = [];

    function saveHistory() {
        history.push({
            board: board.map((row) => row.map((unit) => unit ? { ...unit } : null)),
            morale,
            heroPlaced,
            unitSequence,
            selection,
            selectedFaction,
            logs: Array.from(logEntries.children, (entry) => entry.textContent),
        });
        undoButton.disabled = false;
    }

    function showLogs(logs) {
        logEntries.replaceChildren();
        logs.forEach((message) => {
            const entry = document.createElement('p');
            entry.className = 'battle-log-entry';
            entry.textContent = message;
            logEntries.append(entry);
        });
    }

    function reportLayoutError(error) {
        console.error('布局操作失败:', error);
        window.alert(`布局操作失败：${error.message}`);
    }

    function selectedLayout() {
        const layout = displayedLayouts[layoutList.selectedIndex];
        if (!layout)
            throw new Error('请选择布局。');
        return layout;
    }

    function renderLayoutList(selectedIndex) {
        layoutList.replaceChildren();
        displayedLayouts.forEach((layout) => {
            const option = document.createElement('option');
            option.textContent = layout.name;
            layoutList.append(option);
        });
        layoutList.selectedIndex = Math.min(selectedIndex, displayedLayouts.length - 1);
    }

    async function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text);
            return;
        }
        const input = document.createElement('textarea');
        input.value = text;
        layoutDialog.append(input);
        input.select();
        try {
            if (!document.execCommand('copy'))
                throw new Error('浏览器无法复制到剪贴板。');
        }
        finally {
            input.remove();
        }
    }

    function clearUnitSelection() {
        selectedPosition = null;
        drawerElement.hidden = true;
        battlefield.setSelectedCell(null);
    }

    function handleDocumentPointerDown(event) {
        if (!drawerElement.hidden && !drawerElement.contains(event.target))
            clearUnitSelection();
    }

    function selectUnit(position) {
        const unit = board[position.row][position.col];
        selectedPosition = { ...position };
        drawerProfession.textContent = getProfession(unit.profession).name;
        drawerFaction.textContent = unit.faction === 'enemy' ? '敌方' : '我方';
        drawerPower.value = String(unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power);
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
        saveHistory();
        board[position.row][position.col] = {
            id: `${selectedFaction}-placed-${unitSequence++}`,
            profession: selection,
            faction: selectedFaction,
            power: selectedFaction === 'player' ? 2 : 0,
        };
        const factionName = selectedFaction === 'enemy' ? '敌方' : '我方';
        feedbackElement.textContent = `${factionName}${getProfession(selection).name}已部署到第 ${position.row + 1} 行、第 ${position.col + 1} 列。`;
        if (selection === 'hero' && selectedFaction === 'player') {
            heroPlaced = true;
            selection = 'warrior';
            selectedFaction = 'player';
            battlefield.setSelection(selection, selectedFaction);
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
                battlefield.setSelection(selection, selectedFaction);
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
        tooltipPower.textContent = String(unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power);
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
    document.addEventListener('pointerdown', handleDocumentPointerDown);
    closeUnitDrawerButton.addEventListener('click', clearUnitSelection);
    logButton.addEventListener('click', () => {
        logDrawer.hidden = !logDrawer.hidden;
        logButton.setAttribute('aria-expanded', String(!logDrawer.hidden));
    });
    saveLayoutButton.addEventListener('click', () => {
        const name = window.prompt('请输入布局名称：');
        if (name === null)
            return;
        try {
            const layout = createBattleLayout(name, board, morale);
            const exists = readBattleLayouts(window.localStorage).some((saved) => saved.name === layout.name);
            if (exists && !window.confirm(`布局“${layout.name}”已存在，确定要用当前战场更新吗？`))
                return;
            const updated = saveBattleLayout(window.localStorage, layout, exists);
            feedbackElement.textContent = `布局“${layout.name}”已${updated ? '更新' : '保存'}。`;
        }
        catch (error) {
            reportLayoutError(error);
        }
    });
    loadLayoutButton.addEventListener('click', () => {
        try {
            displayedLayouts = readBattleLayouts(window.localStorage);
            if (displayedLayouts.length === 0) {
                window.alert('没有已保存的布局。');
                return;
            }
            renderLayoutList(0);
            layoutDialog.showModal();
        }
        catch (error) {
            reportLayoutError(error);
        }
    });
    confirmLoadLayoutButton.addEventListener('click', () => {
        try {
            const layout = selectedLayout();
            const nextBoard = boardFromLayout(layout);
            saveHistory();
            board = nextBoard;
            morale = layout.morale;
            heroPlaced = board.some((row) => row.some((unit) =>
                unit && unit.faction === 'player' && unit.profession === 'hero'
            ));
            if (heroPlaced && selectedFaction === 'player' && selection === 'hero') {
                selection = 'warrior';
                battlefield.setSelection(selection, selectedFaction);
            }
            clearUnitSelection();
            hoveredUnit = null;
            tooltipElement.hidden = true;
            logEntries.replaceChildren();
            battlefield.setMorale(morale);
            battlefield.updateBoard(board);
            updateOptions();
            layoutDialog.close();
            feedbackElement.textContent = `布局“${layout.name}”已加载。`;
        }
        catch (error) {
            reportLayoutError(error);
        }
    });
    copyLayoutButton.addEventListener('click', async () => {
        try {
            await copyText(JSON.stringify(selectedLayout(), null, 2));
            feedbackElement.textContent = '布局 JSON 已复制。';
        }
        catch (error) {
            reportLayoutError(error);
        }
    });
    deleteLayoutButton.addEventListener('click', () => {
        try {
            const layout = selectedLayout();
            if (!window.confirm(`确定删除布局“${layout.name}”吗？删除后无法恢复。`))
                return;
            const selectedIndex = layoutList.selectedIndex;
            displayedLayouts = deleteBattleLayout(window.localStorage, layout.name);
            renderLayoutList(selectedIndex);
            if (displayedLayouts.length === 0)
                layoutDialog.close();
            feedbackElement.textContent = `布局“${layout.name}”已删除。`;
        }
        catch (error) {
            reportLayoutError(error);
        }
    });
    closeLayoutDialogButton.addEventListener('click', () => layoutDialog.close());
    clearButton.addEventListener('click', () => {
        if (morale !== 1 || board.some((row) => row.some(Boolean)))
            saveHistory();
        board.forEach((row) => row.fill(null));
        heroPlaced = false;
        morale = 1;
        battlefield.setMorale(morale);
        clearUnitSelection();
        hoveredUnit = null;
        tooltipElement.hidden = true;
        battlefield.updateBoard(board);
        updateOptions();
        feedbackElement.textContent = '战场已清空。';
    });
    undoButton.addEventListener('click', () => {
        if (settling || history.length === 0)
            return;
        const previous = history.pop();
        board = previous.board;
        morale = previous.morale;
        heroPlaced = previous.heroPlaced;
        unitSequence = previous.unitSequence;
        selection = previous.selection;
        selectedFaction = previous.selectedFaction;
        clearUnitSelection();
        hoveredUnit = null;
        tooltipElement.hidden = true;
        showLogs(previous.logs);
        battlefield.setSelection(selection, selectedFaction);
        battlefield.setMorale(morale);
        battlefield.updateBoard(board);
        updateOptions();
        undoButton.disabled = history.length === 0;
        feedbackElement.textContent = '已后撤一步。';
    });
    settleButton.addEventListener('click', async () => {
        const result = settleBattle(board, morale);
        saveHistory();
        settling = true;
        clearButton.disabled = true;
        settleButton.disabled = true;
        undoButton.disabled = true;
        saveLayoutButton.disabled = true;
        loadLayoutButton.disabled = true;
        updateOptions();
        clearUnitSelection();
        hoveredUnit = null;
        tooltipElement.hidden = true;
        showLogs(result.logs);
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
            morale = result.morale;
            battlefield.setMorale(morale);
            battlefield.updateBoard(board);
            settling = false;
            clearButton.disabled = false;
            settleButton.disabled = false;
            undoButton.disabled = history.length === 0;
            saveLayoutButton.disabled = false;
            loadLayoutButton.disabled = false;
            updateOptions();
        }
    });
    drawerPower.addEventListener('change', () => {
        if (!selectedPosition)
            return;
        const unit = board[selectedPosition.row][selectedPosition.col];
        const value = drawerPower.valueAsNumber;
        if (!Number.isFinite(value)) {
            drawerPower.value = String(unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power);
            feedbackElement.textContent = '请输入有效数值。';
            return;
        }
        const currentValue = unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power;
        if (currentValue !== value)
            saveHistory();
        unit.power = value;
        if (unit.faction === 'enemy')
            unit.threat = value;
        if (hoveredUnit === unit)
            tooltipPower.textContent = String(value);
        battlefield.refreshUnitStatBadges();
        feedbackElement.textContent = `单位${unit.faction === 'enemy' ? '威胁' : '战斗力'}已更新为 ${value}。`;
    });
    deleteUnitButton.addEventListener('click', () => {
        if (!selectedPosition || settling)
            return;
        const { row, col } = selectedPosition;
        const unit = board[row][col];
        if (!unit)
            return;
        saveHistory();
        board[row][col] = null;
        if (unit.faction === 'player' && unit.profession === 'hero')
            heroPlaced = false;
        if (hoveredUnit === unit) {
            hoveredUnit = null;
            tooltipElement.hidden = true;
        }
        clearUnitSelection();
        battlefield.updateBoard(board);
        updateOptions();
        feedbackElement.textContent = '单位已删除。';
    });
    updateOptions();
}

Object.assign(SudoFront, { initializeBattlefield });
initializeBattlefield();
})();
