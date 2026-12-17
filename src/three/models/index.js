(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { createHeroModel, createMageModel, createSpecialModel, createWarriorModel } = SudoFront;
const factories = new Map([
    ['warrior', createWarriorModel],
    ['assassin', (params) => window.Models.createAssassin(params)],
    ['mage', createMageModel],
    ['special', createSpecialModel],
    ['hero', createHeroModel],
]);

function createUnitModel(profession, params = {}) {
    const factory = factories.get(profession);
    if (!factory)
        throw new RangeError(`Unknown model profession: ${profession}`);
    const model = factory(params);
    if (!model?.isGroup)
        throw new TypeError(`The ${profession} model factory must return a THREE.Group.`);
    return model;
}

Object.assign(SudoFront, { createUnitModel });
})();
