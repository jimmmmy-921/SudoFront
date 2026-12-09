(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry } = globalThis.THREE;
const { addArms, addJoint, addLegs, addPart, addProfile, addTorso } = SudoFront;

function createAssassinModel() {
    const model = new Group();
    model.name = 'assassin-model';
    addLegs(model, '#353e3c');
    const torso = addTorso(model);
    const arms = addArms(torso, '#485954', 0.27);
    const head = addJoint(torso, 'head', [0, 0.67, 0]);
    addProfile(torso, [[-0.22, 0.3], [-0.19, 0.57], [-0.1, 0.65], [0.1, 0.65], [0.19, 0.57], [0.22, 0.3], [0, 0.37]], 0.25, '#485954', [0, 0, 0]);
    addProfile(torso, [[-0.18, 0.5], [0.13, 0.35], [0.18, 0.41], [-0.13, 0.56]], 0.035, '#728b81', [0, 0, 0.14]);
    for (const side of [-1, 1]) {
        addPart(arms[side < 0 ? 'left' : 'right'].shoulder, new IcosahedronGeometry(0.115, 0), '#485954', [side * 0.195, 0.57, 0]).scale.set(1, 0.9, 1);
    }
    addPart(head, new IcosahedronGeometry(0.21, 0), '#394544', [0, 0.79, 0]).scale.set(1, 1.05, 0.95);
    addPart(head, new ConeGeometry(0.2, 0.28, 5), '#394544', [0, 0.94, -0.025], [0, 0.3, 0]);
    addProfile(head, [[-0.11, 0.78], [-0.08, 0.86], [0, 0.89], [0.08, 0.86], [0.11, 0.78], [0, 0.73]], 0.025, '#c7b99d', [0, 0, 0.17]);
    for (const side of [-1, 1]) {
        const hand = arms[side < 0 ? 'left' : 'right'].hand;
        addProfile(hand, [[-0.045, 0.33], [-0.055, 0.48], [0, 0.68], [0.055, 0.48], [0.045, 0.33]], 0.045, '#a7b3a5', [side * 0.32, 0, 0.04], [0, 0, -side * 0.18], 0.65);
        addPart(hand, new CylinderGeometry(0.025, 0.035, 0.13, 5), '#728b81', [side * 0.37, 0.27, 0.04], [0, 0, -side * 0.18]);
    }
    return model;
}

Object.assign(SudoFront, { createAssassinModel });
})();
