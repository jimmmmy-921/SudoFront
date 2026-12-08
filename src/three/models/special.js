(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BoxGeometry, ConeGeometry, Group, SphereGeometry } = globalThis.THREE;
const { addBase, addPart } = SudoFront;

function createSpecialModel() {
    const model = new Group();
    model.name = 'special-model';
    addBase(model, '#c4aa69');
    addPart(model, new BoxGeometry(0.46, 0.49, 0.34), '#8a8061', [0, 0.45, 0], [0, 0, 0], 0.62);
    addPart(model, new SphereGeometry(0.18, 10, 8), '#cbbd91', [0, 0.81, 0]);
    addPart(model, new BoxGeometry(0.27, 0.08, 0.26), '#d0b669', [0, 0.91, 0], [0, 0, 0], 0.6);
    addPart(model, new ConeGeometry(0.07, 0.2, 5), '#d4bd78', [-0.16, 1.02, 0]);
    addPart(model, new ConeGeometry(0.07, 0.2, 5), '#d4bd78', [0.16, 1.02, 0]);
    addPart(model, new BoxGeometry(0.2, 0.32, 0.08), '#b29a60', [-0.31, 0.41, 0.04]);
    addPart(model, new SphereGeometry(0.075, 10, 8), '#86aaa4', [-0.31, 0.42, 0.09], [0, 0, 0], 0.48);
    addPart(model, new BoxGeometry(0.16, 0.09, 0.18), '#454945', [-0.12, 0.18, 0]);
    addPart(model, new BoxGeometry(0.16, 0.09, 0.18), '#454945', [0.12, 0.18, 0]);
    return model;
}

Object.assign(SudoFront, { createSpecialModel });
})();
