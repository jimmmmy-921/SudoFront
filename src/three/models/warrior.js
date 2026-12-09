(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { CylinderGeometry, Group, IcosahedronGeometry } = globalThis.THREE;
const { addArms, addJoint, addLegs, addPart, addProfile, addTorso } = SudoFront;

function createWarriorModel() {
    const model = new Group();
    model.name = 'warrior-model';
    addLegs(model, '#515754');
    const torso = addTorso(model);
    const arms = addArms(torso, '#a96f3d', 0.34);
    const head = addJoint(torso, 'head', [0, 0.67, 0]);
    addProfile(torso, [[-0.24, 0.32], [-0.27, 0.55], [-0.16, 0.66], [0.16, 0.66], [0.27, 0.55], [0.24, 0.32]], 0.29, '#a96f3d', [0, 0, 0], [0, 0, 0], 0.6);
    addProfile(torso, [[-0.18, 0.36], [-0.2, 0.55], [0, 0.62], [0.2, 0.55], [0.18, 0.36], [0, 0.32]], 0.04, '#c28b4f', [0, 0, 0.16], [0, 0, 0], 0.65);
    for (const side of [-1, 1]) {
        addPart(arms[side < 0 ? 'left' : 'right'].shoulder, new IcosahedronGeometry(0.16, 0), '#c28b4f', [side * 0.27, 0.59, 0], [0, 0, 0], 0.65).scale.set(1.05, 0.65, 0.9);
    }
    addPart(head, new IcosahedronGeometry(0.2, 0), '#c28b4f', [0, 0.82, 0], [0, 0, 0], 0.65).scale.set(1, 1.05, 0.95);
    addProfile(head, [[-0.13, 0.75], [-0.13, 0.84], [0, 0.88], [0.13, 0.84], [0.13, 0.75], [0, 0.71]], 0.04, '#806744', [0, 0, 0.17], [0, 0, 0], 0.65);
    addProfile(arms.left.hand, [[-0.13, 0.58], [0.13, 0.58], [0.12, 0.34], [0, 0.23], [-0.12, 0.34]], 0.07, '#806744', [-0.3, 0, 0.17], [0, 0, 0], 0.65);
    addProfile(arms.right.hand, [[-0.08, 0.55], [-0.08, 1.03], [0, 1.22], [0.08, 1.03], [0.08, 0.55]], 0.07, '#cbd0c5', [0.39, 0, 0.03], [0, 0, -0.12], 0.7);
    addProfile(arms.right.hand, [[-0.16, 0.49], [-0.12, 0.55], [0.12, 0.55], [0.16, 0.49], [0.09, 0.47], [-0.09, 0.47]], 0.09, '#806744', [0.39, 0, 0.03], [0, 0, -0.12], 0.6);
    addPart(arms.right.hand, new CylinderGeometry(0.035, 0.045, 0.19, 5), '#806744', [0.44, 0.4, 0.03], [0, 0, -0.12]);
    return model;
}

Object.assign(SudoFront, { createWarriorModel });
})();
