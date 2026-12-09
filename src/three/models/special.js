(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { ConeGeometry, Group, IcosahedronGeometry } = globalThis.THREE;
const { addArms, addJoint, addLegs, addPart, addProfile, addTorso } = SudoFront;

function createSpecialModel() {
    const model = new Group();
    model.name = 'special-model';
    addLegs(model, '#454945');
    const torso = addTorso(model);
    const arms = addArms(torso, '#8a8061', 0.29);
    const head = addJoint(torso, 'head', [0, 0.66, 0]);
    addProfile(torso, [[-0.2, 0.31], [-0.23, 0.55], [-0.14, 0.67], [0.14, 0.67], [0.23, 0.55], [0.2, 0.31], [0, 0.27]], 0.34, '#8a8061', [0, 0, 0], [0, 0, 0], 0.62);
    addProfile(torso, [[-0.15, 0.36], [-0.16, 0.55], [0, 0.62], [0.16, 0.55], [0.15, 0.36], [0, 0.31]], 0.035, '#b29a60', [0, 0, 0.18], [0, 0, 0], 0.6);
    addPart(head, new IcosahedronGeometry(0.18, 0), '#cbbd91', [0, 0.81, 0]);
    addProfile(head, [[-0.14, 0.88], [-0.14, 0.95], [0.14, 0.95], [0.14, 0.88]], 0.26, '#d0b669', [0, 0, 0], [0, 0, 0], 0.6);
    addPart(head, new ConeGeometry(0.07, 0.2, 5), '#d4bd78', [-0.16, 1.02, 0]);
    addPart(head, new ConeGeometry(0.07, 0.2, 5), '#d4bd78', [0.16, 1.02, 0]);
    addProfile(arms.left.hand, [[-0.1, 0.56], [0.1, 0.56], [0.09, 0.32], [0, 0.25], [-0.09, 0.32]], 0.08, '#b29a60', [-0.31, 0, 0.04]);
    addPart(arms.left.hand, new IcosahedronGeometry(0.075, 0), '#86aaa4', [-0.31, 0.42, 0.09], [0, 0, 0], 0.48);
    return model;
}

Object.assign(SudoFront, { createSpecialModel });
})();
