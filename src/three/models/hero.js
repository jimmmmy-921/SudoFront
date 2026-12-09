(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry } = globalThis.THREE;
const { addArms, addJoint, addLegs, addPart, addProfile, addTorso } = SudoFront;

function createHeroModel() {
    const model = new Group();
    model.name = 'hero-model';
    addLegs(model, '#414a46');
    const torso = addTorso(model);
    const arms = addArms(torso, '#3e7772', 0.27);
    const head = addJoint(torso, 'head', [0, 0.7, 0]);
    addProfile(torso, [[-0.2, 0.34], [-0.23, 0.58], [-0.13, 0.68], [0.13, 0.68], [0.23, 0.58], [0.2, 0.34]], 0.3, '#3e7772', [0, 0, 0]);
    addProfile(torso, [[-0.18, 0.61], [0.18, 0.61], [0.32, 0.14], [0, 0.19], [-0.32, 0.14]], 0.06, '#975d43', [0, 0, -0.18]);
    addPart(head, new IcosahedronGeometry(0.19, 0), '#d8c29a', [0, 0.88, 0]);
    addPart(head, new CylinderGeometry(0.22, 0.18, 0.08, 6), '#d8b25e', [0, 1.04, 0], [0, 0, 0], 0.65);
    addPart(head, new ConeGeometry(0.055, 0.16, 5), '#e3ca78', [0, 1.16, 0], [0, 0, 0], 0.65);
    addPart(arms.right.hand, new CylinderGeometry(0.028, 0.028, 0.36, 5), '#d8b25e', [0.31, 0.51, 0.02], [0, 0, -0.16], 0.56);
    addPart(arms.right.hand, new IcosahedronGeometry(0.08, 0), '#e2c47c', [0.37, 0.73, 0.02], [0, 0, 0], 0.55);
    return model;
}

Object.assign(SudoFront, { createHeroModel });
})();
