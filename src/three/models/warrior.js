(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BoxGeometry, ConeGeometry, Group, SphereGeometry } = globalThis.THREE;
const { addBase, addPart } = SudoFront;

function createWarriorModel() {
    const model = new Group();
    model.name = 'warrior-model';
    addBase(model, '#b9834b');
    addPart(model, new BoxGeometry(0.44, 0.43, 0.3), '#a96f3d', [0, 0.44, 0]);
    addPart(model, new SphereGeometry(0.2, 12, 10), '#d2b58c', [0, 0.79, 0]);
    addPart(model, new SphereGeometry(0.22, 12, 8), '#c28b4f', [0, 0.88, 0], [0, 0, 0], 0.48);
    addPart(model, new BoxGeometry(0.2, 0.28, 0.09), '#806744', [-0.29, 0.38, 0.05]);
    addPart(model, new BoxGeometry(0.07, 0.36, 0.07), '#cbd0c5', [0.31, 0.42, 0]);
    addPart(model, new ConeGeometry(0.055, 0.2, 6), '#d6d2c3', [0.31, 0.65, 0]);
    addPart(model, new BoxGeometry(0.17, 0.09, 0.18), '#515754', [-0.12, 0.18, 0]);
    addPart(model, new BoxGeometry(0.17, 0.09, 0.18), '#515754', [0.12, 0.18, 0]);
    return model;
}

Object.assign(SudoFront, { createWarriorModel });
})();
