import type { SoldierProfession } from '../domain/types';

export interface SoldierDefinition {
  profession: SoldierProfession;
  name: string;
}

export const SOLDIERS: readonly SoldierDefinition[] = [
  { profession: 'warrior', name: '铁壁军团' },
  { profession: 'assassin', name: '夜行军团' },
  { profession: 'mage', name: '星火军团' },
  { profession: 'special', name: '秘银军团' },
];