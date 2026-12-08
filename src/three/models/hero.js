(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { BoxGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry } = globalThis.THREE;
const { addBase, addPart } = SudoFront;

function createHeroModel() {
    const model = new Group();
    model.name = 'hero-model';
    addBase(model, '#d8b25e');
    addPart(model, new BoxGeometry(0.43, 0.55, 0.3), '#3e7772', [0, 0.47, 0]);
    addPart(model, new ConeGeometry(0.39, 0.63, 5), '#975d43', [0, 0.42, -0.15], [0, Math.PI, 0]);
    addPart(model, new SphereGeometry(0.19, 14, 12), '#d8c29a', [0, 0.88, 0]);
    addPart(model, new CylinderGeometry(0.22, 0.18, 0.08, 6), '#d8b25e', [0, 1.04, 0], [0, 0, 0], 0.65);
    addPart(model, new ConeGeometry(0.055, 0.16, 5), '#e3ca78', [0, 1.16, 0], [0, 0, 0], 0.65);
    addPart(model, new BoxGeometry(0.055, 0.36, 0.055), '#d8b25e', [0.31, 0.51, 0.02], [0, 0, -0.16], 0.56);
    addPart(model, new SphereGeometry(0.08, 10, 8), '#e2c47c', [0.37, 0.73, 0.02], [0, 0, 0], 0.55);
    addPart(model, new BoxGeometry(0.17, 0.09, 0.18), '#414a46', [-0.12, 0.18, 0]);
    addPart(model, new BoxGeometry(0.17, 0.09, 0.18), '#414a46', [0.12, 0.18, 0]);
    return model;
}

Object.assign(SudoFront, { createHeroModel });
})();
