(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, OctahedronGeometry } = globalThis.THREE;
const { addArms, addJoint, addLegs, addPart, addProfile, addTorso } = SudoFront;

function createMageModel() {
    const model = new Group();
    model.name = 'mage-model';
    addLegs(model, '#424b53');
    const torso = addTorso(model);
    const arms = addArms(torso, '#526f91', 0.25);
    const head = addJoint(torso, 'head', [0, 0.64, 0]);
    addPart(torso, new CylinderGeometry(0.16, 0.28, 0.48, 6), '#526f91', [0, 0.46, 0]);
    addProfile(torso, [[-0.12, 0.23], [-0.08, 0.58], [0.08, 0.58], [0.12, 0.23], [0, 0.26]], 0.035, '#7898bd', [0, 0, 0.23]);
    for (const side of [-1, 1]) {
        addPart(arms[side < 0 ? 'left' : 'right'].shoulder, new IcosahedronGeometry(0.115, 0), '#526f91', [side * 0.18, 0.57, 0]).scale.set(1, 0.9, 1);
    }
    addPart(head, new IcosahedronGeometry(0.17, 0), '#d0b998', [0, 0.76, 0]);
    addPart(head, new CylinderGeometry(0.26, 0.29, 0.055, 7), '#394d68', [0, 0.89, 0]);
    addPart(head, new ConeGeometry(0.19, 0.4, 7), '#394d68', [0, 1.11, 0]);
    addPart(arms.right.hand, new CylinderGeometry(0.03, 0.04, 0.78, 5), '#98734a', [0.36, 0.52, 0.02], [0, 0, -0.08]);
    addPart(arms.right.hand, new OctahedronGeometry(0.11, 0), '#9fc5d0', [0.39, 0.98, 0.02], [0, 0, 0], 0.5).scale.set(0.8, 1.3, 0.8);
    return model;
}

Object.assign(SudoFront, { createMageModel });
})();
