import { describe, expect, it } from 'vitest';
import { DEMO_ENEMIES } from '../../src/content/enemies';
import { createEmptyBoard } from '../../src/domain/board';
import { checkPlacement } from '../../src/domain/placement';
import type { Board, Profession } from '../../src/domain/types';

function placeEnemy(
  board: Board,
  row: number,
  col: number,
  profession: Profession,
): void {
  board[row][col] = {
    id: `enemy-${row}-${col}`,
    faction: 'enemy',
    profession,
  };
}

describe('checkPlacement', () => {
  it('starts with an enemy deployment that follows the placement rules', () => {
    const board = createEmptyBoard();

    DEMO_ENEMIES.forEach(({ row, col, profession }, index) => {
      expect(checkPlacement(board, profession, { row, col })).toEqual({ valid: true });
      board[row][col] = {
        id: `enemy-${index}`,
        profession,
        faction: 'enemy',
      };
    });
  });

  it('allows a profession in an empty row, column, and 2x2 region', () => {
    const board = createEmptyBoard();
    placeEnemy(board, 0, 0, 'warrior');

    expect(checkPlacement(board, 'mage', { row: 1, col: 1 })).toEqual({
      valid: true,
    });
  });

  it('rejects occupied cells and out-of-bounds coordinates', () => {
    const board = createEmptyBoard();
    placeEnemy(board, 0, 0, 'warrior');

    expect(checkPlacement(board, 'mage', { row: 0, col: 0 })).toMatchObject({
      valid: false,
      code: 'occupied',
    });
    expect(checkPlacement(board, 'mage', { row: 4, col: 0 })).toMatchObject({
      valid: false,
      code: 'out-of-bounds',
    });
  });

  it.each([
    {
      name: 'row',
      existing: { row: 1, col: 0 },
      target: { row: 1, col: 3 },
      code: 'row-conflict',
    },
    {
      name: 'column',
      existing: { row: 0, col: 2 },
      target: { row: 3, col: 2 },
      code: 'column-conflict',
    },
    {
      name: '2x2 region',
      existing: { row: 0, col: 0 },
      target: { row: 1, col: 1 },
      code: 'region-conflict',
    },
  ] as const)(
    'rejects a repeated profession in the same $name',
    ({ existing, target, code }) => {
      const board = createEmptyBoard();
      placeEnemy(board, existing.row, existing.col, 'assassin');

      expect(checkPlacement(board, 'assassin', target)).toMatchObject({
        valid: false,
        code,
      });
    },
  );

  it('counts enemy units when checking profession conflicts', () => {
    const board = createEmptyBoard();
    placeEnemy(board, 0, 0, 'hero');

    expect(checkPlacement(board, 'hero', { row: 1, col: 1 })).toMatchObject({
      valid: false,
      code: 'region-conflict',
    });
  });

  it('allows only one player hero per battle', () => {
    const board = createEmptyBoard();
    board[0][0] = {
      id: 'player-hero',
      faction: 'player',
      profession: 'hero',
    };

    expect(checkPlacement(board, 'hero', { row: 3, col: 3 })).toMatchObject({
      valid: false,
      code: 'hero-already-placed',
    });
  });
});