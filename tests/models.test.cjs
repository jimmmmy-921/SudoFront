const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');

require('../vendor/three.js');
globalThis.SudoFront = {};
require('../src/three/models/parts.js');
require('../src/three/models/warrior.js');
require('../src/three/models/assassin.js');
require('../src/three/models/mage.js');
require('../src/three/models/special.js');
require('../src/three/models/hero.js');
require('../src/three/models/index.js');

const { Box3, Vector3 } = globalThis.THREE;
const { createDefeatClip, createUnitModel, exportUnitModel } = globalThis.SudoFront;

function meshes(group) {
  const result = [];
  group.traverse((object) => {
    if (object.isMesh) result.push(object);
  });
  return result;
}

function geometryType(mesh) {
  return mesh.geometry.type === 'BufferGeometry' ? mesh.geometry.name : mesh.geometry.type;
}

function center(object) {
  object.updateWorldMatrix(true, true);
  return new Box3().setFromObject(object).getCenter(new Vector3());
}

test('各职业使用具有完整父子层级的 Bone 骨架', () => {
  for (const profession of ['warrior', 'assassin', 'mage', 'special', 'hero']) {
    const model = createUnitModel(profession);
    for (const [name, parent] of [
      ['hips', null], ['torso', 'hips'], ['head', 'torso'],
      ['left-arm', 'torso'], ['left-elbow', 'left-arm'], ['left-hand', 'left-elbow'],
      ['right-arm', 'torso'], ['right-elbow', 'right-arm'], ['right-hand', 'right-elbow'],
      ['left-leg', 'hips'], ['left-knee', 'left-leg'], ['left-foot', 'left-knee'],
      ['right-leg', 'hips'], ['right-knee', 'right-leg'], ['right-foot', 'right-knee'],
    ]) {
      const bone = model.getObjectByName(name);
      assert.ok(bone && bone.isBone, `${profession} ${name} 不是 Bone`);
      assert.equal(bone.parent, parent ? model.getObjectByName(parent) : model, `${profession} ${name} 骨骼父级错误`);
    }
  }
});

test('各职业的关节可独立转动，装备跟随手部', () => {
  for (const [profession, handName] of [
    ['warrior', 'right-hand'],
    ['assassin', 'left-hand'],
    ['mage', 'right-hand'],
    ['special', 'left-hand'],
    ['hero', 'right-hand'],
  ]) {
    const model = createUnitModel(profession);
    const hand = model.getObjectByName(handName);
    const arm = model.getObjectByName(handName.replace('hand', 'arm'));
    const head = model.getObjectByName('head');
    const knee = model.getObjectByName('left-knee');
    const foot = model.getObjectByName('left-foot');
    const equipment = meshes(hand)[1];
    assert.ok(equipment, `${profession} 缺少手持装备`);
    const equipmentBefore = center(equipment);
    const headBefore = center(head);
    const footBefore = center(foot);
    hand.rotation.z = 0.5;
    knee.rotation.x = 0.5;
    assert.ok(center(equipment).distanceTo(equipmentBefore) > 0.01, `${profession} 装备未跟随手部`);
    assert.ok(center(foot).distanceTo(footBefore) > 0.01, `${profession} 脚部未跟随膝部`);
    assert.ok(center(head).distanceTo(headBefore) < 1e-8, `${profession} 头部意外移动`);
    const equipmentAfterHand = center(equipment);
    arm.rotation.x = 0.4;
    assert.ok(center(equipment).distanceTo(equipmentAfterHand) > 0.01, `${profession} 装备未跟随手臂`);
  }
});

test('默认姿势的双脚落在战场表面', () => {
  for (const profession of ['warrior', 'assassin', 'mage', 'special', 'hero']) {
    const model = createUnitModel(profession);
    const scale = profession === 'hero' ? 0.525 : 0.5;
    model.scale.setScalar(scale);
    model.position.y = 0.25 - 0.09 * scale;
    model.updateMatrixWorld(true);
    for (const name of ['left-foot', 'right-foot']) {
      assert.ok(Math.abs(new Box3().setFromObject(model.getObjectByName(name)).min.y - 0.25) < 1e-6, `${profession} ${name} 未贴地`);
    }
    assert.ok(Math.abs(new Box3().setFromObject(model).min.y - 0.25) < 1e-6, `${profession} 未贴地`);
    assert.ok(new Box3().setFromObject(model).min.y >= 0.25 - 1e-6, `${profession} 穿过地面`);
  }
});

test('特殊职业上身前倾，头部有两个角', () => {
  const model = createUnitModel('special');
  const torso = model.getObjectByName('torso');
  const head = model.getObjectByName('head');
  const horns = meshes(head).filter((mesh) => geometryType(mesh) === 'ConeGeometry');
  assert.ok(torso.rotation.x > 0.3);
  assert.equal(horns.length, 2);
  assert.ok(horns[0].position.x < 0 && horns[1].position.x > 0);
  const body = torso.children[0].children.find((object) => object.isMesh);
  assert.ok(new Box3().setFromObject(body).getSize(new Vector3()).x > 0.55);
});

test('刺客和法师的肩部连接躯干和上臂', () => {
  for (const profession of ['assassin', 'mage']) {
    const model = createUnitModel(profession);
    const torso = model.getObjectByName('torso');
    const body = torso.children[0].children.find((object) => object.isMesh);
    model.updateMatrixWorld(true);
    for (const side of ['left', 'right']) {
      const shoulder = model.getObjectByName(`${side}-arm`).children[0];
      const joint = shoulder.children.find((object) => object.isMesh && geometryType(object) === 'IcosahedronGeometry');
      const upperArm = shoulder.children.find((object) => object.isMesh && geometryType(object) === 'CylinderGeometry');
      assert.ok(joint, `${profession} ${side} 缺少肩部连接`);
      const jointBox = new Box3().setFromObject(joint);
      assert.ok(jointBox.intersectsBox(new Box3().setFromObject(body)), `${profession} ${side} 肩部未连接躯干`);
      assert.ok(jointBox.intersectsBox(new Box3().setFromObject(upperArm)), `${profession} ${side} 肩部未连接上臂`);
    }
  }
});

test('各职业倒下动画驱动骨架及手持装备', () => {
  for (const profession of ['warrior', 'assassin', 'mage', 'special', 'hero']) {
    const model = createUnitModel(profession);
    const hips = model.getObjectByName('hips');
    const hand = model.getObjectByName(profession === 'special' ? 'left-hand' : 'right-hand');
    const equipment = meshes(hand)[1];
    const equipmentBefore = center(equipment);
    const mixer = new globalThis.THREE.AnimationMixer(model);
    mixer.clipAction(createDefeatClip()).play();

    mixer.update(0.6);

    assert.ok(hips.rotation.x < 0, `${profession} 未倒下`);
    assert.ok(hips.position.y < 0.4, `${profession} 未降低重心`);
    assert.ok(center(equipment).distanceTo(equipmentBefore) > 0.01, `${profession} 装备未随倒下动作移动`);
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
  }
});

test('完整 JS 导出保留各职业的层级、节点变换、几何体和材质，并创建独立实例', () => {
  for (const [profession, factoryName] of [
    ['warrior', 'createWarriorModel'], ['assassin', 'createAssassinModel'],
    ['mage', 'createMageModel'], ['special', 'createSpecialModel'], ['hero', 'createHeroModel'],
  ]) {
    const model = createUnitModel(profession);
    model.position.set(0.1, 0.2, -0.3);
    model.rotation.set(0.2, -0.3, 0.1);
    model.scale.set(1.1, 0.9, 1.2);
    const head = model.getObjectByName('head');
    head.position.x += 0.08;
    head.rotation.set(0.1, 0.3, -0.2);
    const part = meshes(model)[0];
    part.name = 'edited-part';
    part.position.set(0.12, -0.04, 0.08);
    part.rotation.set(0.2, -0.1, 0.3);
    part.scale.set(1.2, -0.8, 0.9);
    part.material.color.set('#23845a');
    part.material.roughness = 0.35;
    const context = { THREE: globalThis.THREE };
    vm.runInNewContext(exportUnitModel(profession, model), context);
    const first = context.SudoFront[factoryName]();
    const second = context.SudoFront[factoryName]();
    let originalCount = 0;
    let exportedCount = 0;
    model.traverse(() => originalCount++);
    first.traverse(() => exportedCount++);
    assert.equal(exportedCount, originalCount, `${profession} 导出遗漏节点`);
    assert.equal(first.name, model.name);
    for (const [original, exported] of [
      [model, first], [head, first.getObjectByName('head')], [part, first.getObjectByName('edited-part')],
    ]) {
      assert.ok(original.position.distanceTo(exported.position) < 1e-10);
      assert.ok(1 - Math.abs(original.quaternion.dot(exported.quaternion)) < 1e-10);
      assert.ok(original.scale.distanceTo(exported.scale) < 1e-10);
    }
    const firstPart = first.getObjectByName('edited-part');
    const secondPart = second.getObjectByName('edited-part');
    assert.deepEqual(firstPart.geometry.attributes.position.array, part.geometry.attributes.position.array);
    assert.equal(geometryType(firstPart), geometryType(part));
    assert.equal(firstPart.material.color.getHex(), part.material.color.getHex());
    assert.equal(firstPart.material.roughness, 0.35);
    assert.ok(first.getObjectByName('head').isBone);
    assert.equal(first.getObjectByName('head').parent, first.getObjectByName('torso'));
    assert.notEqual(first.uuid, second.uuid);
    assert.notEqual(firstPart.geometry.uuid, secondPart.geometry.uuid);
    assert.notEqual(firstPart.material.uuid, secondPart.material.uuid);
    const reexported = { THREE: globalThis.THREE };
    vm.runInNewContext(exportUnitModel(profession, first), reexported);
    const third = reexported.SudoFront[factoryName]();
    const thirdPart = third.getObjectByName('edited-part');
    assert.deepEqual(thirdPart.geometry.attributes.position.array, firstPart.geometry.attributes.position.array);
    assert.ok(thirdPart.scale.equals(firstPart.scale));
    assert.equal(geometryType(thirdPart), geometryType(firstPart));
    firstPart.material.color.set('#802d35');
    assert.equal(secondPart.material.color.getHex(), part.material.color.getHex());
    let secondDisposed = false;
    secondPart.geometry.addEventListener('dispose', () => { secondDisposed = true; });
    secondPart.material.addEventListener('dispose', () => { secondDisposed = true; });
    globalThis.SudoFront.disposeModel(first);
    assert.equal(secondDisposed, false);
    globalThis.SudoFront.disposeModel(second);
    globalThis.SudoFront.disposeModel(third);
    globalThis.SudoFront.disposeModel(model);
  }
});

test('导出拒绝未知职业、非完整模型和不可序列化的节点变换', () => {
  const model = createUnitModel('special');
  assert.throws(() => exportUnitModel('invalid', model), /Unknown model profession/);
  assert.throws(() => exportUnitModel('special', meshes(model)[0]), /complete profession model/);
  model.getObjectByName('head').scale.x = Infinity;
  assert.throws(() => exportUnitModel('special', model), /Invalid transform.*head/);
  globalThis.SudoFront.disposeModel(model);
});

test('编辑后的骨骼姿势不会在倒下动画首帧被重置', () => {
  const model = createUnitModel('special');
  const hips = model.getObjectByName('hips');
  const left = model.getObjectByName('left-arm');
  const right = model.getObjectByName('right-arm');
  hips.position.y = 0.6;
  hips.rotation.x = 0.2;
  left.rotation.z = 0.4;
  right.rotation.z = -0.3;
  const mixer = new globalThis.THREE.AnimationMixer(model);
  mixer.clipAction(createDefeatClip(model)).play();
  mixer.update(0);
  assert.ok(Math.abs(hips.position.y - 0.6) < 1e-6);
  assert.ok(Math.abs(hips.rotation.x - 0.2) < 1e-6);
  assert.ok(Math.abs(left.rotation.z - 0.4) < 1e-6);
  assert.ok(Math.abs(right.rotation.z + 0.3) < 1e-6);
  mixer.update(0.6);
  assert.ok(hips.position.y < 0.6);
  assert.ok(hips.rotation.x < 0.2);
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  globalThis.SudoFront.disposeModel(model);
});
