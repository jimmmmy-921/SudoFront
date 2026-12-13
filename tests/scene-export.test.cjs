'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../vendor/three.js');
globalThis.SudoFront = {};
for (const name of ['parts', 'warrior', 'assassin', 'mage', 'special', 'hero', 'index'])
    require(`../src/three/models/${name}.js`);
require('../src/three/scene-export.js');

const THREE = globalThis.THREE;
const { exportEditedScene, createUnitModel } = globalThis.SudoFront;

async function loadModule(root) {
    const source = exportEditedScene(root);
    assert.doesNotMatch(source, /ObjectLoader|globalThis|SudoFront|fetch\(|GLTFLoader/);
    return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

function assertHierarchy(original, restored) {
    assert.equal(restored.name, original.name);
    assert.equal(restored.children.length, original.children.length);
    assert.equal(restored.visible, original.visible);
    assert.ok(restored.position.distanceTo(original.position) < 1e-10);
    assert.ok(restored.scale.distanceTo(original.scale) < 1e-10);
    assert.ok(1 - Math.abs(restored.quaternion.dot(original.quaternion)) < 1e-10);
    assert.equal(restored.rotation.order, original.rotation.order);
    assert.equal(restored.castShadow, original.castShadow);
    assert.equal(restored.receiveShadow, original.receiveShadow);
    assert.deepEqual(restored.userData, original.userData);
    if (original.isMesh) {
        assert.ok(restored.isMesh);
        for (const [name, attribute] of Object.entries(original.geometry.attributes)) {
            const copy = restored.geometry.attributes[name];
            assert.deepEqual(copy.array, attribute.array, `${original.name} ${name} 顶点数据不同`);
            assert.equal(copy.normalized, attribute.normalized);
            assert.equal(copy.itemSize, attribute.itemSize);
        }
        assert.deepEqual(restored.geometry.index?.array, original.geometry.index?.array);
        assert.deepEqual(restored.geometry.groups, original.geometry.groups);
        assert.deepEqual(restored.geometry.drawRange, original.geometry.drawRange);
        const materials = (object) => Array.isArray(object.material) ? object.material : [object.material];
        materials(original).forEach((material, index) => {
            const copy = materials(restored)[index];
            assert.equal(copy.type, material.type);
            assert.ok(copy.color.equals(material.color));
            for (const key of ['metalness', 'roughness', 'side', 'transparent', 'opacity', 'visible', 'flatShading'])
                assert.equal(copy[key], material[key], `${key} 未保留`);
        });
    }
    if (original.isLight) {
        assert.equal(restored.type, original.type);
        assert.equal(restored.intensity, original.intensity);
        assert.ok(restored.color.equals(original.color));
    }
    if (original.isBone)
        assert.ok(restored.isBone);
    original.children.forEach((child, index) => assertHierarchy(child, restored.children[index]));
}

test('导入场景 ES 模块可直接加入自己的 scene，完整保留几何体、灯光、层级和属性', async () => {
    const root = new THREE.Group();
    root.name = 'editable-scene';
    root.position.set(1, 2, -1);
    root.rotation.set(0.1, 0.2, 0.3, 'ZYX');
    root.scale.set(1.2, 0.9, 1.1);
    for (const profession of ['warrior', 'assassin', 'mage', 'special', 'hero']) {
        const model = createUnitModel(profession);
        model.getObjectByName('head').rotation.y = 0.3;
        model.getObjectByName('left-arm').scale.x = -1;
        root.add(model);
    }
    const material = new THREE.MeshStandardMaterial({ color: '#365ca1', metalness: 0.73, roughness: 0.24, side: THREE.DoubleSide });
    for (const geometry of [new THREE.BoxGeometry(0.5, 0.4, 0.3), new THREE.SphereGeometry(0.3, 12, 8), new THREE.PlaneGeometry(1, 2)]) {
        geometry.translate(0.2, -0.1, 0.3);
        const object = new THREE.Mesh(geometry, material);
        object.name = geometry.type;
        object.scale.set(0, -0.5, 1.5);
        object.visible = false;
        root.add(object);
    }
    const multi = new THREE.Mesh(new THREE.BoxGeometry(), [material, new THREE.MeshBasicMaterial({ color: '#b44123' })]);
    multi.name = 'multi';
    multi.geometry.setDrawRange(3, 12);
    const colors = new Uint8Array(multi.geometry.attributes.position.count * 3).fill(128);
    multi.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
    root.add(multi);
    const ambient = new THREE.AmbientLight('#aaccff', 0.8);
    ambient.name = 'ambient';
    const light = new THREE.DirectionalLight('#ffbb55', 3.2);
    light.name = 'key-light';
    light.position.set(-2, 4, 3);
    light.target.position.set(0.2, 0.3, 0.1);
    light.target.name = 'light-target';
    root.add(ambient, light, light.target);
    const fixed = new THREE.Object3D();
    fixed.matrixAutoUpdate = false;
    fixed.matrix.makeTranslation(0.1, 0.2, 0.3);
    fixed.name = '"quoted"</script>';
    fixed.userData = { role: 'test', label: 'hierarchy' };
    root.add(fixed);

    const module = await loadModule(root);
    assert.equal(module.default, module.createEditedScene);
    const restored = module.createEditedScene(THREE);
    const scene = new THREE.Scene();
    scene.add(restored);
    assert.equal(restored.parent, scene);
    assertHierarchy(root, restored);
    const restoredLight = restored.getObjectByName('key-light');
    assert.equal(restoredLight.target, restored.getObjectByName('light-target'));
    assert.equal(restoredLight.target.parent, restored);
    assert.equal(restored.getObjectByName(fixed.name).matrixAutoUpdate, false);
    assert.ok(restored.getObjectByName(fixed.name).matrix.equals(fixed.matrix));
    const second = module.createEditedScene(THREE);
    const firstBox = restored.getObjectByName('BoxGeometry');
    const secondBox = second.getObjectByName('BoxGeometry');
    assert.notEqual(firstBox.uuid, secondBox.uuid);
    assert.notEqual(firstBox.geometry, secondBox.geometry);
    assert.notEqual(firstBox.material, secondBox.material);
    assert.equal(firstBox.material, restored.getObjectByName('SphereGeometry').material);
    firstBox.material.color.set('#ffffff');
    assert.ok(secondBox.material.color.equals(material.color));
});

test('场景导出明确拒绝越界灯光目标、不支持的对象和非有限数据', async () => {
    const root = new THREE.Group();
    const light = new THREE.DirectionalLight();
    root.add(light);
    assert.throws(() => exportEditedScene(root), /targets must belong/);
    root.clear();
    root.add(new THREE.PerspectiveCamera());
    assert.throws(() => exportEditedScene(root), /Unsupported scene object/);
    root.clear();
    root.position.x = Infinity;
    assert.throws(() => exportEditedScene(root), /non-finite/);
    assert.throws(() => exportEditedScene(new THREE.Scene()), /editable root/);
    root.position.x = 0;
    const module = await loadModule(root);
    assert.throws(() => module.createEditedScene(), /Three.js namespace/);
});
