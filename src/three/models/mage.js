(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BoxGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry } = globalThis.THREE;
const { addBase, addPart } = SudoFront;

function createMageModel() {
    const model = new Group();
    model.name = 'mage-model';
    addBase(model, '#7898bd');
    addPart(model, new ConeGeometry(0.31, 0.68, 7), '#526f91', [0, 0.46, 0]);
    addPart(model, new SphereGeometry(0.18, 12, 10), '#d0b998', [0, 0.82, 0]);
    addPart(model, new ConeGeometry(0.23, 0.38, 7), '#394d68', [0, 1.04, 0]);
    addPart(model, new CylinderGeometry(0.025, 0.035, 0.77, 7), '#98734a', [0.31, 0.49, 0]);
    addPart(model, new SphereGeometry(0.09, 10, 8), '#9fc5d0', [0.31, 0.91, 0], [0, 0, 0], 0.5);
    addPart(model, new BoxGeometry(0.15, 0.09, 0.16), '#424b53', [-0.11, 0.18, 0]);
    addPart(model, new BoxGeometry(0.15, 0.09, 0.16), '#424b53', [0.11, 0.18, 0]);
    return model;
}

Object.assign(SudoFront, { createMageModel });
})();
