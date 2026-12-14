(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BOARD_SIZE, BOX_SIZE } = SudoFront;

const COUNTERS = {
    warrior: 'assassin',
    assassin: 'mage',
    mage: 'warrior',
};

function createRegions(board) {
    const regions = [];
    for (let index = 0; index < BOARD_SIZE; index += 1) {
        regions.push({
            label: `第 ${index + 1} 行`,
            cells: board[index].map((unit, col) => ({ unit, row: index, col })),
        });
        regions.push({
            label: `第 ${index + 1} 列`,
            cells: board.map((row, rowIndex) => ({ unit: row[index], row: rowIndex, col: index })),
        });
    }
    for (let boxRow = 0; boxRow < BOARD_SIZE; boxRow += BOX_SIZE) {
        for (let boxCol = 0; boxCol < BOARD_SIZE; boxCol += BOX_SIZE) {
            const cells = [];
            for (let row = boxRow; row < boxRow + BOX_SIZE; row += 1) {
                for (let col = boxCol; col < boxCol + BOX_SIZE; col += 1) {
                    cells.push({ unit: board[row][col], row, col });
                }
            }
            regions.push({
                label: `第 ${boxRow / BOX_SIZE + 1}-${boxCol / BOX_SIZE + 1} 宫`,
                cells,
            });
        }
    }
    return regions;
}

function statValue(unit) {
    const value = unit.faction === 'enemy' ? unit.threat ?? unit.power : unit.power;
    if (!Number.isFinite(value))
        throw new Error(`Unit ${unit.id ?? ''} has no valid ${unit.faction === 'enemy' ? 'threat' : 'power'} value.`);
    return value;
}

function calculateCounterBonuses(board) {
    const bonuses = Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(0));
    for (let row = 0; row < BOARD_SIZE; row += 1) {
        for (let col = 0; col < BOARD_SIZE; col += 1) {
            const unit = board[row][col];
            const counteredProfession = unit?.faction === 'player' && COUNTERS[unit.profession];
            if (!counteredProfession)
                continue;
            for (let enemyRow = 0; enemyRow < BOARD_SIZE; enemyRow += 1) {
                for (let enemyCol = 0; enemyCol < BOARD_SIZE; enemyCol += 1) {
                    const enemy = board[enemyRow][enemyCol];
                    const sameBox = Math.floor(row / BOX_SIZE) === Math.floor(enemyRow / BOX_SIZE) &&
                        Math.floor(col / BOX_SIZE) === Math.floor(enemyCol / BOX_SIZE);
                    if (enemy?.faction === 'enemy' && enemy.profession === counteredProfession &&
                        (row === enemyRow || col === enemyCol || sameBox))
                        bonuses[row][col] += 1;
                }
            }
        }
    }
    return bonuses;
}

function settleBattle(board, initialMorale = 1) {
    if (!Array.isArray(board) || board.length !== BOARD_SIZE ||
        board.some((row) => !Array.isArray(row) || row.length !== BOARD_SIZE)) {
        throw new Error('Settlement requires a 4×4 board.');
    }
    if (!Number.isFinite(initialMorale) || initialMorale < 1)
        throw new Error('Settlement requires a morale value of at least 1.');

    let nextBoard = board.map((row) => row.slice());
    const logs = [];
    const rounds = [];
    let morale = initialMorale;
    let round = 1;
    let removedCount = 0;

    while (true) {
        const regions = createRegions(nextBoard).filter(({ cells }) =>
            cells.some(({ unit }) => unit?.faction === 'enemy') &&
            cells.some(({ unit }) => unit?.faction === 'player')
        );
        if (regions.length === 0)
            break;

        const counterBonuses = calculateCounterBonuses(nextBoard);
        const winners = [];
        for (const region of regions) {
            const enemies = region.cells
                .map(({ unit }) => unit)
                .filter((unit) => unit?.faction === 'enemy');
            const players = region.cells
                .filter(({ unit }) => unit?.faction === 'player');
            const power = players.reduce((total, { unit, row, col }) => {
                return total + (statValue(unit) + counterBonuses[row][col]) * morale;
            }, 0);
            const threat = enemies.reduce((total, unit) => total + statValue(unit), 0);
            const won = power > threat;
            logs.push(`第 ${round} 轮·${region.label}：我方战力 ${power}，敌方威胁 ${threat}，${won ? '区域胜利' : '未胜利'}。`);
            if (won)
                winners.push(region);
        }

        if (winners.length === 0) {
            logs.push(`第 ${round} 轮没有新的区域胜利，连锁结算结束。`);
            break;
        }

        const defeated = new Set();
        for (const region of winners) {
            for (const { row, col, unit } of region.cells) {
                if (unit?.faction === 'enemy')
                    defeated.add(`${row}:${col}`);
            }
        }
        const moraleGain = defeated.size;
        morale += moraleGain;
        rounds.push({
            regions: winners.map(({ cells }) => cells.map(({ row, col }) => ({ row, col }))),
            defeated: [...defeated].map((key) => {
                const [row, col] = key.split(':').map(Number);
                return { row, col };
            }),
            moraleGain,
            morale,
        });
        for (const key of defeated) {
            const [row, col] = key.split(':').map(Number);
            nextBoard[row][col] = null;
        }
        removedCount += defeated.size;
        logs.push(`第 ${round} 轮同时占领 ${winners.map(({ label }) => label).join('、')}，消灭敌方 ${defeated.size} 个单位，士气 +${moraleGain}。`);
        round += 1;
    }

    const remainingEnemies = nextBoard.flat().filter((unit) => unit?.faction === 'enemy').length;
    if (remainingEnemies === 0)
        logs.push('敌方单位已全部消灭，战斗胜利。');
    else
        logs.push(`连锁结算结束，仍有 ${remainingEnemies} 个敌方单位。`);

    return {
        board: nextBoard,
        logs,
        rounds,
        morale,
        victory: remainingEnemies === 0,
        removedCount,
    };
}

Object.assign(SudoFront, { calculateCounterBonuses, settleBattle });
})();
