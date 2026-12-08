(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BoxGeometry, ConeGeometry, Group, SphereGeometry } = globalThis.THREE;
const { addBase, addPart } = SudoFront;

function createAssassinModel() {
    const model = new Group();
    model.name = 'assassin-model';
    addBase(model, '#728b81');
    addPart(model, new ConeGeometry(0.31, 0.68, 5), '#485954', [0, 0.46, 0]);
    addPart(model, new SphereGeometry(0.19, 12, 10), '#394544', [0, 0.81, 0]);
    addPart(model, new BoxGeometry(0.27, 0.08, 0.07), '#c7b99d', [0, 0.76, 0.15]);
    addPart(model, new BoxGeometry(0.05, 0.31, 0.05), '#a7b3a5', [-0.28, 0.43, 0.02], [0, 0, 0.2]);
    addPart(model, new BoxGeometry(0.05, 0.31, 0.05), '#a7b3a5', [0.28, 0.43, 0.02], [0, 0, -0.2]);
    addPart(model, new BoxGeometry(0.16, 0.09, 0.17), '#353e3c', [-0.12, 0.18, 0]);
    addPart(model, new BoxGeometry(0.16, 0.09, 0.17), '#353e3c', [0.12, 0.18, 0]);
    return model;
}

Object.assign(SudoFront, { createAssassinModel });
})();
