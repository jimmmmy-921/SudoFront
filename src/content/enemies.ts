import type { Position, SoldierProfession } from '../domain/types';

export interface EnemyDeployment extends Position {
  profession: SoldierProfession;
}

export const DEMO_ENEMIES: readonly EnemyDeployment[] = [
  { row: 0, col: 0, profession: 'warrior' },
  { row: 0, col: 2, profession: 'assassin' },
  { row: 1, col: 1, profession: 'mage' },
  { row: 1, col: 3, profession: 'special' },
  { row: 2, col: 0, profession: 'mage' },
  { row: 2, col: 2, profession: 'special' },
  { row: 3, col: 1, profession: 'special' },
  { row: 3, col: 3, profession: 'warrior' },
];