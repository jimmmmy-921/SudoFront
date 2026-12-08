import type { Group } from 'three';
import type { Profession } from '../../domain/types';
import { createAssassinModel } from './assassin';
import { createHeroModel } from './hero';
import { createMageModel } from './mage';
import { createSpecialModel } from './special';
import { createWarriorModel } from './warrior';

export function createUnitModel(profession: Profession): Group {
  switch (profession) {
    case 'warrior':
      return createWarriorModel();
    case 'assassin':
      return createAssassinModel();
    case 'mage':
      return createMageModel();
    case 'special':
      return createSpecialModel();
    case 'hero':
      return createHeroModel();
  }
}
