(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { createAssassinModel, createHeroModel, createMageModel, createSpecialModel, createWarriorModel } = SudoFront;

function createUnitModel(profession) {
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

Object.assign(SudoFront, { createUnitModel });
})();
