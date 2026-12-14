(function () {
'use strict';

const SudoFront = globalThis.SudoFront;
const { AnimationClip, Bone, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial, NumberKeyframeTrack, Shape } = globalThis.THREE;

function addPart(group, geometry, color, position, rotation = [0, 0, 0], metalness = 0.18) {
    const material = new MeshStandardMaterial({
        color,
        metalness,
        roughness: 0.66,
    });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
}
function addProfile(group, points, depth, color, position, rotation = [0, 0, 0], metalness = 0.18) {
    const shape = new Shape();
    shape.moveTo(...points[0]);
    for (const point of points.slice(1))
        shape.lineTo(...point);
    shape.closePath();
    const geometry = new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.translate(0, 0, -depth / 2);
    return addPart(group, geometry, color, position, rotation, metalness);
}
function addJoint(group, name, position) {
    let parentBone;
    let offset;
    if (group.parent && group.parent.isBone) {
        parentBone = group.parent;
        offset = group.position;
    }
    else {
        parentBone = group.getObjectByName('hips');
        if (!parentBone) {
            parentBone = new Bone();
            parentBone.name = 'hips';
            parentBone.position.set(0, 0.4, 0);
            group.add(parentBone);
        }
        offset = parentBone.position.clone().negate();
    }
    const joint = new Bone();
    joint.name = name;
    joint.position.set(position[0] + offset.x, position[1] + offset.y, position[2] + offset.z);
    const content = new Group();
    content.position.set(...position.map((value) => -value));
    joint.add(content);
    parentBone.add(joint);
    return content;
}
function addTorso(group) {
    const torso = addJoint(group, 'torso', [0, 0.34, 0]);
    torso.parent.position.y += 0.08;
    return torso;
}
function addLegs(group, color) {
    for (const side of [-1, 1]) {
        const name = side < 0 ? 'left' : 'right';
        const leg = addJoint(group, `${name}-leg`, [side * 0.12, 0.4, 0]);
        const knee = addJoint(leg, `${name}-knee`, [side * 0.12, 0.24, 0]);
        const foot = addJoint(knee, `${name}-foot`, [side * 0.12, 0.15, 0]);
        addProfile(leg, [[-0.065, 0.23], [-0.075, 0.42], [0.075, 0.42], [0.065, 0.23]], 0.15, color, [side * 0.12, 0, 0]);
        addProfile(knee, [[-0.055, 0.12], [-0.065, 0.25], [0.065, 0.25], [0.055, 0.12]], 0.14, color, [side * 0.12, 0, 0]);
        addProfile(foot, [[-0.075, 0.09], [-0.07, 0.16], [0.07, 0.16], [0.075, 0.09]], 0.23, color, [side * 0.12, 0, 0.06]);
    }
}
function addArms(group, color, offset) {
    const arms = {};
    for (const side of [-1, 1]) {
        const name = side < 0 ? 'left' : 'right';
        const shoulder = addJoint(group, `${name}-arm`, [side * (offset - 0.05), 0.59, 0]);
        const elbow = addJoint(shoulder, `${name}-elbow`, [side * offset, 0.47, 0]);
        const hand = addJoint(elbow, `${name}-hand`, [side * (offset + 0.05), 0.35, 0.02]);
        addPart(shoulder, new CylinderGeometry(0.075, 0.065, 0.14, 5), color, [side * (offset - 0.025), 0.53, 0], [0, 0, side * 0.4]);
        addPart(elbow, new CylinderGeometry(0.065, 0.055, 0.14, 5), color, [side * (offset + 0.025), 0.41, 0], [0, 0, side * 0.4]);
        addPart(hand, new IcosahedronGeometry(0.065, 0), color, [side * (offset + 0.05), 0.35, 0.02]);
        arms[name] = { shoulder, hand };
    }
    return arms;
}
function disposeMaterial(material) {
    for (const item of Array.isArray(material) ? material : [material]) {
        item.dispose();
    }
}

function disposeModel(model) {
    model.traverse((object) => {
        if (!object.isMesh)
            return;
        object.geometry.dispose();
        disposeMaterial(object.material);
        if (object.isInstancedMesh)
            object.dispose();
    });
}

function createDefeatClip(model) {
    const times = [0, 0.35, 0.8];
    const hips = model?.getObjectByName('hips');
    const leftArm = model?.getObjectByName('left-arm');
    const rightArm = model?.getObjectByName('right-arm');
    if (model && (!hips?.isBone || !leftArm?.isBone || !rightArm?.isBone))
        throw new Error('Defeat animation requires hips and both arm bones.');
    const hipsRotation = hips ? hips.rotation.x : 0;
    const hipsHeight = hips ? hips.position.y : 0.4;
    const leftRotation = leftArm ? leftArm.rotation.z : 0;
    const rightRotation = rightArm ? rightArm.rotation.z : 0;
    return new AnimationClip('defeat', 0.8, [
        new NumberKeyframeTrack('hips.rotation[x]', times, [0, -0.55, -1.45].map((value) => hipsRotation + value)),
        new NumberKeyframeTrack('hips.position[y]', times, [0, -0.06, -0.2].map((value) => hipsHeight + value)),
        new NumberKeyframeTrack('left-arm.rotation[z]', times, [0, 0.3, 0.65].map((value) => leftRotation + value)),
        new NumberKeyframeTrack('right-arm.rotation[z]', times, [0, -0.3, -0.65].map((value) => rightRotation + value)),
    ]);
}

Object.assign(SudoFront, { addPart, addProfile, addJoint, addTorso, addLegs, addArms, disposeMaterial, disposeModel, createDefeatClip });
})();
