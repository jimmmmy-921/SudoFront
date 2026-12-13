'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../vendor/three.js');
require('../vendor/TransformControls.js');
globalThis.SudoFront = {};
require('../src/three/model-editor.js');
globalThis.document = { pointerLockElement: null };

const { Bone, BoxGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene } = globalThis.THREE;
const { ModelEditor } = globalThis.SudoFront;

class Canvas extends EventTarget {
    constructor() {
        super();
        this.style = { touchAction: 'pan-y' };
        this.ownerDocument = globalThis.document;
        this.captures = new Set();
        this.listeners = new Map();
    }
    addEventListener(type, callback, options) {
        super.addEventListener(type, callback, options);
        if (!this.listeners.has(type))
            this.listeners.set(type, new Set());
        this.listeners.get(type).add(callback);
    }
    removeEventListener(type, callback, options) {
        super.removeEventListener(type, callback, options);
        this.listeners.get(type)?.delete(callback);
    }
    getBoundingClientRect() {
        return { left: 0, top: 0, width: 800, height: 600 };
    }
    setPointerCapture(id) {
        this.captures.add(id);
    }
    hasPointerCapture(id) {
        return this.captures.has(id);
    }
    releasePointerCapture(id) {
        this.captures.delete(id);
        this.dispatchEvent(Object.assign(new Event('lostpointercapture'), { pointerId: id }));
    }
}

function fixture(t) {
    const scene = new Scene();
    const camera = new PerspectiveCamera(35, 800 / 600, 0.1, 100);
    camera.position.z = 5;
    camera.lookAt(0, 0, 0);
    const canvas = new Canvas();
    const model = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new MeshBasicMaterial());
    scene.add(model);
    let renders = 0;
    const renderer = {
        domElement: canvas,
        render() {
            renders++;
            scene.updateMatrixWorld(true);
            camera.updateMatrixWorld(true);
        },
    };
    const editor = new ModelEditor({ scene, camera, renderer });
    t.after(() => editor.dispose());
    return { editor, scene, model, canvas, renders: () => renders };
}

function pointer(type, x, id = 7, button = 0) {
    return Object.assign(new Event(type), {
        pointerId: id, pointerType: 'mouse', button, clientX: (x + 1) * 400, clientY: 300,
    });
}

function startDrag(editor, canvas, id = 7) {
    let x = null;
    for (let candidate = 0.04; candidate < 0.7; candidate += 0.01) {
        editor.controls.pointerHover({ x: candidate, y: 0, button: 0 });
        if (editor.controls.axis === 'X') {
            x = candidate;
            break;
        }
    }
    assert.notEqual(x, null, '未找到 X 轴变换手柄');
    canvas.dispatchEvent(pointer('pointerdown', x, id));
    assert.equal(editor.isDragging, true);
    assert.equal(canvas.hasPointerCapture(id), true);
    return x;
}

test('主项目可进入、切换模式和退出编辑，退出保留变换且不销毁模型', (t) => {
    const { editor, scene, model, canvas } = fixture(t);
    assert.equal(editor.isEditing, false);
    assert.equal(editor.helper.visible, false);
    assert.equal(canvas.style.touchAction, 'pan-y');
    editor.enterEditMode(model, 'rotate');
    assert.equal(editor.object, model);
    assert.equal(editor.helper.parent, scene);
    assert.equal(editor.helper.visible, true);
    assert.equal(editor.mode, 'rotate');
    editor.setMode('scale');
    assert.equal(editor.mode, 'scale');
    model.scale.setScalar(1.5);
    editor.exitEditMode();
    assert.equal(editor.isEditing, false);
    assert.equal(editor.object, null);
    assert.equal(editor.helper.visible, false);
    assert.equal(model.scale.x, 1.5);
    assert.equal(model.parent, scene);
    assert.equal(canvas.style.touchAction, 'pan-y');
    editor.enterEditMode(model);
    assert.equal(canvas.listeners.get('pointerdown').size, 2);
});

test('编辑模式的真实 TransformControls 指针拖动可移动模型并触发重绘', (t) => {
    const { editor, model, canvas, renders } = fixture(t);
    editor.enterEditMode(model);
    const x = startDrag(editor, canvas);
    const before = renders();
    canvas.dispatchEvent(pointer('pointermove', x + 0.12, 7, -1));
    assert.ok(model.position.x > 0.05, '模型未随 X 轴手柄移动');
    assert.equal(model.position.y, 0);
    assert.equal(model.position.z, 0);
    assert.ok(renders() > before, '变换后未请求重绘');
    canvas.dispatchEvent(pointer('pointerup', x + 0.12));
    assert.equal(editor.isDragging, false);
    assert.equal(canvas.captures.size, 0);
    const position = model.position.clone();
    editor.exitEditMode();
    assert.ok(model.position.equals(position));
});

test('可拖动嵌套骨骼，再选择分组或网格，父节点和其他分支保持不变', (t) => {
    const { editor, model, canvas } = fixture(t);
    model.rotation.set(0.1, 0.25, -0.1);
    model.scale.set(1.2, 0.9, 1.1);
    const bone = new Bone();
    const group = new Group();
    const part = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshBasicMaterial());
    const sibling = new Bone();
    sibling.position.y = 0.3;
    model.add(bone, sibling);
    bone.add(group);
    group.add(part);
    const rotation = model.quaternion.clone();
    const scale = model.scale.clone();
    editor.enterEditMode(bone);
    const x = startDrag(editor, canvas);
    canvas.dispatchEvent(pointer('pointermove', x + 0.12, 7, -1));
    canvas.dispatchEvent(pointer('pointerup', x + 0.12));
    assert.ok(bone.position.length() > 0.05);
    assert.equal(model.position.length(), 0);
    assert.ok(model.quaternion.equals(rotation));
    assert.ok(model.scale.equals(scale));
    assert.equal(sibling.position.y, 0.3);
    editor.enterEditMode(group, 'rotate');
    assert.equal(editor.object, group);
    editor.enterEditMode(part, 'scale');
    assert.equal(editor.object, part);
    assert.equal(editor.mode, 'scale');
    assert.equal(canvas.captures.size, 0);
});

test('取消指针或在拖动中退出会释放捕获和拖动监听，之后仍可重新编辑', (t) => {
    const { editor, model, canvas } = fixture(t);
    editor.enterEditMode(model);
    const x = startDrag(editor, canvas);
    canvas.dispatchEvent(pointer('pointercancel', x));
    assert.equal(editor.isDragging, false);
    assert.equal(canvas.captures.size, 0);
    assert.equal(canvas.listeners.get('pointermove').size, 1);
    assert.equal(editor.object, model);
    const second = startDrag(editor, canvas, 8);
    canvas.dispatchEvent(pointer('pointerdown', second, 9, 2));
    assert.equal(canvas.captures.size, 2);
    editor.exitEditMode();
    assert.equal(editor.isDragging, false);
    assert.equal(canvas.captures.size, 0);
    assert.equal(canvas.listeners.get('pointermove').size, 0);
    assert.equal(canvas.style.touchAction, 'pan-y');
});

test('无效模式或不属于场景的模型明确报错，不打断已有编辑', (t) => {
    const { editor, model } = fixture(t);
    editor.enterEditMode(model);
    assert.throws(() => editor.setMode('invalid'), /Unsupported/);
    assert.throws(() => editor.enterEditMode(new Mesh()), /belong/);
    assert.throws(() => editor.enterEditMode(editor.helper), /model Object3D/);
    assert.equal(editor.object, model);
    assert.equal(editor.isEditing, true);
    assert.equal(editor.mode, 'translate');
});

test('视口拾取命中最近可见网格，忽略手柄、隐藏分支和不可见材质', (t) => {
    const { editor, scene, model } = fixture(t);
    const content = new Group();
    scene.add(content);
    content.add(model);
    const front = new Mesh(new BoxGeometry(0.2, 0.2, 0.2), new MeshBasicMaterial());
    front.position.z = 1;
    content.add(front);
    editor.enterEditMode(front);
    assert.equal(editor.pickObject(content, 400, 300), front);
    front.material.visible = false;
    assert.equal(editor.pickObject(content, 400, 300), model);
    front.material.visible = true;
    const hidden = new Group();
    hidden.visible = false;
    hidden.add(front);
    content.add(hidden);
    assert.equal(editor.pickObject(content, 400, 300), model);
    model.visible = false;
    assert.equal(editor.pickObject(content, 400, 300), null);
    assert.equal(editor.pickObject(content, 1, 1), null);
    assert.throws(() => editor.pickObject(new Group(), 400, 300), /editable root/);
    assert.throws(() => editor.pickObject(content, Infinity, 300), /valid pointer/);
});

test('销毁编辑器释放自身资源和监听，不释放调用方的模型资源', (t) => {
    const { editor, scene, model, canvas } = fixture(t);
    let modelDisposed = false;
    let helperDisposed = false;
    model.geometry.addEventListener('dispose', () => { modelDisposed = true; });
    model.material.addEventListener('dispose', () => { modelDisposed = true; });
    editor.helper.traverse((object) => {
        object.geometry?.addEventListener('dispose', () => { helperDisposed = true; });
    });
    editor.enterEditMode(model);
    editor.dispose();
    editor.dispose();
    assert.equal(helperDisposed, true);
    assert.equal(modelDisposed, false);
    assert.equal(model.parent, scene);
    assert.equal(editor.helper.parent, null);
    assert.ok([...canvas.listeners.values()].every((callbacks) => callbacks.size === 0));
    assert.equal(canvas.style.touchAction, 'pan-y');
    assert.throws(() => editor.enterEditMode(model), /disposed/);
});
