import type { Profession } from '../domain/types';

export interface ProfessionDefinition {
  id: Profession;
  name: string;
  mark: string;
  color: string;
  description: string;
}

export const PROFESSIONS = [
  {
    id: 'warrior',
    name: '战士',
    mark: '刃',
    color: '#b9834b',
    description: '重甲与盾牌',
  },
  {
    id: 'assassin',
    name: '刺客',
    mark: '影',
    color: '#728b81',
    description: '轻装与双刃',
  },
  {
    id: 'mage',
    name: '法师',
    mark: '术',
    color: '#7898bd',
    description: '法袍与灵杖',
  },
  {
    id: 'special',
    name: '特殊',
    mark: '卫',
    color: '#c4aa69',
    description: '秘银守卫',
  },
  {
    id: 'hero',
    name: '英雄',
    mark: '王',
    color: '#d8b25e',
    description: '每场限放一次',
  },
] as const satisfies readonly ProfessionDefinition[];

export function getProfession(profession: Profession): ProfessionDefinition {
  const definition = PROFESSIONS.find((item) => item.id === profession);
  if (!definition) {
    throw new Error(`Unknown profession: ${profession}`);
  }
  return definition;
}