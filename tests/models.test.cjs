const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../vendor/three.js');
globalThis.SudoFront = {};
globalThis.window = globalThis;
globalThis.Models = {};
require('../src/three/models/parts.js');
require('../src/three/models/warrior.js');
require('../src/three/models/assassin.js');
require('../src/three/models/mage.js');
require('../src/three/models/special.js');
require('../src/three/models/hero.js');
require('../src/three/models/index.js');

const { Box3, Vector3 } = globalThis.THREE;
const { createDefeatClip, createUnitModel } = globalThis.SudoFront;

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

test('骨骼职业使用具有完整父子层级的 Bone 骨架', () => {
  for (const profession of ['warrior', 'mage', 'special', 'hero']) {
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

test('刺客通过 pureJS3D 风格的颜色参数创建独立静态模型', () => {
  const first = createUnitModel('assassin', { teamColor: '#2469a6' });
  const second = createUnitModel('assassin', { teamColor: { value: '#802d35' } });
  assert.ok(first.isGroup && second.isGroup);
  assert.notEqual(first, second);
  assert.equal(first.getObjectByName('head').isBone, undefined);
  assert.ok(meshes(first).some((mesh) => mesh.material.color.getHexString() === '2469a6'));
  assert.ok(meshes(second).some((mesh) => mesh.material.color.getHexString() === '802d35'));
  assert.ok(meshes(first).some((mesh) => mesh.material.color.getHexString() === '728b81'));
  assert.notEqual(meshes(first)[0].geometry, meshes(second)[0].geometry);
  assert.notEqual(meshes(first)[0].material, meshes(second)[0].material);
  globalThis.SudoFront.disposeModel(first);
  globalThis.SudoFront.disposeModel(second);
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

test('法师的肩部连接躯干和上臂', () => {
  for (const profession of ['mage']) {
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

test('所有职业通过旋转根 Group 整体倾倒', () => {
  for (const profession of ['warrior', 'assassin', 'mage', 'special', 'hero']) {
    const model = createUnitModel(profession);
    const modelPart = meshes(model).at(-1);
    const partBefore = center(modelPart);
    const mixer = new globalThis.THREE.AnimationMixer(model);
    mixer.clipAction(createDefeatClip(model)).play();
    mixer.update(0.6);
    assert.ok(model.rotation.x < 0, `${profession} 根 Group 未倾倒`);
    assert.ok(center(modelPart).distanceTo(partBefore) > 0.01, `${profession} 模型部件未随根 Group 移动`);
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    globalThis.SudoFront.disposeModel(model);
  }
});

test('整组倒下动画从模型的当前根旋转开始', () => {
  const model = createUnitModel('assassin');
  model.rotation.x = 0.2;
  const mixer = new globalThis.THREE.AnimationMixer(model);
  mixer.clipAction(createDefeatClip(model)).play();
  mixer.update(0);
  assert.ok(Math.abs(model.rotation.x - 0.2) < 1e-6);
  mixer.update(0.6);
  assert.ok(model.rotation.x < 0.2);
  mixer.stopAllAction();
  mixer.uncacheRoot(model);
  globalThis.SudoFront.disposeModel(model);
});

test('未知职业会报告明确错误', () => {
  assert.throws(() => createUnitModel('invalid'), /Unknown model profession/);
});
