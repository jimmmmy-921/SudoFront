import type { Board } from './types';

export const BOARD_SIZE = 4;
export const BOX_SIZE = 2;

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => null),
  );
}