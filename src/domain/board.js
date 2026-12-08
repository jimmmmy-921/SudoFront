(function () {
'use strict';

const SudoFront = globalThis.SudoFront = {};

const BOARD_SIZE = 4;
const BOX_SIZE = 2;
function createEmptyBoard() {
    return Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => null));
}

function checkPlacement(board, profession, position) {
    const { row, col } = position;
    if (!Number.isInteger(row) ||
        !Number.isInteger(col) ||
        row < 0 ||
        col < 0 ||
        row >= BOARD_SIZE ||
        col >= BOARD_SIZE) {
        return {
            valid: false,
            code: 'out-of-bounds',
            reason: '这个位置不在 4×4 战场内。',
        };
    }
    if (board[row][col] !== null) {
        return {
            valid: false,
            code: 'occupied',
            reason: '这个格子已被占据，请选择空格。',
        };
    }
    if (profession === 'hero' &&
        board.some((line) => line.some((unit) => unit?.profession === 'hero' && unit.faction === 'player'))) {
        return {
            valid: false,
            code: 'hero-already-placed',
            reason: '我方英雄每场只能部署一次。',
        };
    }
    if (board[row].some((unit) => unit?.profession === profession)) {
        return {
            valid: false,
            code: 'row-conflict',
            reason: '同一行不能出现重复职业。',
        };
    }
    if (board.some((line) => line[col]?.profession === profession)) {
        return {
            valid: false,
            code: 'column-conflict',
            reason: '同一列不能出现重复职业。',
        };
    }
    const firstRow = Math.floor(row / BOX_SIZE) * BOX_SIZE;
    const firstCol = Math.floor(col / BOX_SIZE) * BOX_SIZE;
    for (let boxRow = firstRow; boxRow < firstRow + BOX_SIZE; boxRow += 1) {
        for (let boxCol = firstCol; boxCol < firstCol + BOX_SIZE; boxCol += 1) {
            if (board[boxRow][boxCol]?.profession === profession) {
                return {
                    valid: false,
                    code: 'region-conflict',
                    reason: '同一 2×2 宫不能出现重复职业。',
                };
            }
        }
    }
    return { valid: true };
}

Object.assign(SudoFront, { BOARD_SIZE, BOX_SIZE, createEmptyBoard, checkPlacement });
})();
