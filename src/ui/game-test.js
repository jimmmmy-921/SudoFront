(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { AmbientLight, DirectionalLight, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } = globalThis.THREE;
const { boardFromLayout, checkPlacement, createBattlefield, createUnitModel, disposeModel, getProfession, layoutCards, readBattleLayouts, settleBattle } = SudoFront;

function initializeGameTest() {
    const battlefieldElement = document.querySelector('#battlefield');
    const handElement = document.querySelector('#hand-cards');
    const settleButton = document.querySelector('#settle-battlefield');
    const undoButton = document.querySelector('#undo-battlefield');
    const logButton = document.querySelector('#toggle-battle-log');
    const logDrawer = document.querySelector('#battle-log');
    const logEntries = document.querySelector('#battle-log-entries');
    const feedback = document.querySelector('#feedback');
    if (!battlefieldElement || !handElement || !settleButton || !undoButton ||
        !logButton || !logDrawer || !logEntries || !feedback)
        throw new Error('Game test interface is missing required elements.');

    const layoutName = new URLSearchParams(window.location.search).get('layout');
    if (!layoutName)
        throw new Error('未指定要测试的布局。');
    const layout = readBattleLayouts(window.localStorage).find((item) => item.name === layoutName);
    if (!layout)
        throw new Error(`找不到布局“${layoutName}”。`);

    let board = boardFromLayout(layout);
    let morale = layout.morale;
    let selectedCard = null;
    let settling = false;
    let hand = layoutCards(layout).map(({ profession, power }, index) => ({
        id: `initial-card-${index}`,
        profession,
        power,
    }));
    const history = [];
    const cardPortraits = new Map();
    let battlefield;

    function createCardPortrait(profession) {
        const cached = cardPortraits.get(profession);
        if (cached)
            return cached;
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 200;
        const scene = new Scene();
        scene.add(new AmbientLight('#ffffff', 1.5));
        const light = new DirectionalLight('#ffffff', 2);
        light.position.set(-3, 5, 4);
        scene.add(light);
        const camera = new PerspectiveCamera(32, 1, 0.1, 20);
        camera.position.set(2.5, 2.1, 3.5);
        camera.lookAt(0, 0.62, 0);
        const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.setSize(canvas.width, canvas.height, false);
        const model = createUnitModel(profession, profession === 'assassin' ? { teamColor: '#2469a6' } : {});
        if (profession !== 'assassin') {
            model.traverse((object) => {
                if (!(object instanceof Mesh))
                    return;
                for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
                    material.color.set('#2469a6');
                    material.metalness = 0;
                    material.roughness = 0.85;
                }
            });
        }
        scene.add(model);
        renderer.render(scene, camera);
        const image = canvas.toDataURL('image/png');
        disposeModel(model);
        renderer.dispose();
        cardPortraits.set(profession, image);
        return image;
    }

    function snapshot() {
        history.push({
            board: board.map((row) => row.map((unit) => unit ? { ...unit } : null)),
            morale,
            hand: hand.map((card) => ({ ...card })),
            selectedCardId: selectedCard?.id ?? null,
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

    function renderHand() {
        handElement.replaceChildren();
        const cardWidth = 112;
        const availableWidth = handElement.clientWidth || 700;
        const naturalGap = 8;
        const naturalWidth = hand.length * cardWidth + Math.max(0, hand.length - 1) * naturalGap;
        const desiredOverlap = Math.max(0, naturalWidth - availableWidth) / Math.max(1, hand.length - 1);
        const overlap = hand.length <= 3 ? 0 : Math.min(28, desiredOverlap);
        hand.forEach((card, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'hand-card';
            button.dataset.cardId = card.id;
            const name = document.createElement('span');
            name.className = 'hand-card-name';
            name.textContent = getProfession(card.profession).name;
            const power = document.createElement('span');
            power.className = 'hand-card-power';
            power.textContent = String(card.power);
            const portrait = document.createElement('img');
            portrait.className = 'hand-card-model';
            portrait.alt = '';
            portrait.draggable = false;
            portrait.src = createCardPortrait(card.profession);
            button.append(name, power, portrait);
            button.setAttribute('aria-label', `选择${name.textContent}牌，基础战力 ${card.power}`);
            button.setAttribute('aria-pressed', String(selectedCard === card));
            button.disabled = settling;
            const offset = index - (hand.length - 1) / 2;
            button.style.setProperty('--card-drop', `${Math.abs(offset) * 4}px`);
            button.style.setProperty('--card-tilt', `${offset * 2}deg`);
            button.style.setProperty('--card-overlap', `${index === 0 ? 0 : naturalGap - overlap}px`);
            button.addEventListener('click', () => {
                if (settling)
                    return;
                const wasSelected = selectedCard === card;
                selectedCard = wasSelected ? null : card;
                battlefield.setSelection(card.profession, 'player', Boolean(selectedCard));
                handElement.querySelectorAll('.hand-card').forEach((item) => {
                    item.setAttribute('aria-pressed', String(
                        item.dataset.cardId === selectedCard?.id
                    ));
                });
                feedback.textContent = selectedCard ? `已选择${name.textContent}牌，请选择空格放置。` : '已取消手牌选择。';
            });
            handElement.append(button);
        });
    }

    async function onCellActivate(position) {
        if (settling || !selectedCard)
            return;
        const result = checkPlacement(board, selectedCard.profession, position);
        if (!result.valid) {
            feedback.textContent = `第 ${position.row + 1} 行、第 ${position.col + 1} 列：${result.reason}`;
            battlefield.showInvalidCell(position);
            return;
        }
        const cardToPlay = selectedCard;
        const cardElement = handElement.querySelector(`[data-card-id="${cardToPlay.id}"]`);
        snapshot();
        board[position.row][position.col] = {
            id: `test-${cardToPlay.id}`,
            profession: cardToPlay.profession,
            faction: 'player',
            power: cardToPlay.power,
        };
        const placedName = getProfession(cardToPlay.profession).name;
        selectedCard = null;
        battlefield.setSelection('warrior', 'player', false);
        battlefield.updateBoard(board);
        feedback.textContent = `${placedName}已部署到第 ${position.row + 1} 行、第 ${position.col + 1} 列。`;
        settling = true;
        settleButton.disabled = true;
        undoButton.disabled = true;
        handElement.querySelectorAll('button').forEach((button) => {
            button.disabled = true;
        });
        try {
            if (cardElement) {
                cardElement.classList.add('hand-card-playing');
                const currentTransform = getComputedStyle(cardElement).transform;
                await Promise.race([
                    cardElement.animate([
                        { opacity: 1, transform: currentTransform },
                        { opacity: 1, transform: `${currentTransform} translateY(-45px)` },
                        { opacity: 0, transform: `${currentTransform} translateY(-75px)` },
                    ], { duration: 360, easing: 'ease-out', fill: 'forwards' }).finished,
                    new Promise((resolve) => window.setTimeout(resolve, 450)),
                ]);
            }
            hand.splice(hand.indexOf(cardToPlay), 1);
        }
        finally {
            settling = false;
            settleButton.disabled = false;
            undoButton.disabled = history.length === 0;
            renderHand();
        }
    }

    battlefield = createBattlefield(battlefieldElement, onCellActivate, () => {});
    battlefield.setSelection('warrior', 'player', false);
    battlefield.setMorale(morale);
    battlefield.updateBoard(board);
    renderHand();

    undoButton.addEventListener('click', () => {
        if (settling || history.length === 0)
            return;
        const previous = history.pop();
        board = previous.board;
        morale = previous.morale;
        hand = previous.hand;
        selectedCard = hand.find((card) => card.id === previous.selectedCardId) ?? null;
        showLogs(previous.logs);
        battlefield.setSelection(selectedCard?.profession ?? 'warrior', 'player', Boolean(selectedCard));
        battlefield.setMorale(morale);
        battlefield.updateBoard(board);
        renderHand();
        undoButton.disabled = history.length === 0;
        feedback.textContent = '已后撤一步。';
    });

    logButton.addEventListener('click', () => {
        logDrawer.hidden = !logDrawer.hidden;
        logButton.setAttribute('aria-expanded', String(!logDrawer.hidden));
    });

    settleButton.addEventListener('click', async () => {
        if (settling)
            return;
        const result = settleBattle(board, morale);
        snapshot();
        settling = true;
        settleButton.disabled = true;
        renderHand();
        try {
            await battlefield.animateSettlement(result.rounds);
            showLogs(result.logs);
            feedback.textContent = result.victory ? '结算完成，战斗胜利。' : '结算完成，仍有敌方单位。';
        }
        catch (error) {
            console.error('Game test settlement animation failed:', error);
            feedback.textContent = '结算动画播放失败，已更新战场结算结果。';
        }
        finally {
            board = result.board;
            morale = result.morale;
            battlefield.setMorale(morale);
            battlefield.updateBoard(board);
            settling = false;
            settleButton.disabled = false;
            renderHand();
        }
    });
}

try {
    initializeGameTest();
}
catch (error) {
    console.error('Failed to initialize game test:', error);
    window.alert(error.message);
}
})();
