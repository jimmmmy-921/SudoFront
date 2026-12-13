(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { createAssassinModel, createHeroModel, createMageModel, createSpecialModel, createWarriorModel } = SudoFront;
const factories = new Map([
    ['warrior', createWarriorModel],
    ['assassin', createAssassinModel],
    ['mage', createMageModel],
    ['special', createSpecialModel],
    ['hero', createHeroModel],
]);

function createUnitModel(profession) {
    return factories.get(profession)?.();
}

function exportUnitModel(profession, model) {
    const factory = factories.get(profession);
    if (!factory)
        throw new RangeError(`Unknown model profession: ${profession}`);
    if (!model?.isGroup)
        throw new TypeError('Export requires a complete profession model Group.');
    model.updateMatrixWorld(true);
    const data = model.toJSON();
    const geometries = new Map();
    model.traverse((object) => {
        if (!object.isMesh || geometries.has(object.geometry.uuid))
            return;
        const geometry = new globalThis.THREE.BufferGeometry().copy(object.geometry).toJSON();
        geometry.uuid = object.geometry.uuid;
        geometry.name = object.geometry.name || object.geometry.type;
        geometries.set(geometry.uuid, geometry);
    });
    data.geometries = [...geometries.values()];
    delete data.shapes;
    function serializeTransforms(object, json) {
        const position = object.position.toArray();
        const quaternion = object.quaternion.toArray();
        const scale = object.scale.toArray();
        if (![...position, ...quaternion, ...scale].every(Number.isFinite))
            throw new Error(`Invalid transform on model node: ${object.name || object.type}`);
        if (object.matrixAutoUpdate) {
            delete json.matrix;
            json.position = position;
            json.quaternion = quaternion;
            json.scale = scale;
        }
        object.children.forEach((child, index) => serializeTransforms(child, json.children[index]));
    }
    serializeTransforms(model, data.object);
    return `(function () {
'use strict';

const SudoFront = globalThis.SudoFront = globalThis.SudoFront || {};
const data = ${JSON.stringify(data)};

function ${factory.name}() {
    // Serialized UUIDs must not be reused by separate units.
    const model = new globalThis.THREE.ObjectLoader().parse(data).clone(true);
    model.traverse((object) => {
        if (!object.isMesh)
            return;
        object.geometry = object.geometry.clone();
        object.material = Array.isArray(object.material)
            ? object.material.map((material) => material.clone())
            : object.material.clone();
    });
    return model;
}

Object.assign(SudoFront, { ${factory.name} });
})();
`;
}

Object.assign(SudoFront, { createUnitModel, exportUnitModel });
})();
