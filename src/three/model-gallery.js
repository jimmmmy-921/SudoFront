(function () {
'use strict';

const { AmbientLight, Box3, BoxGeometry, Color, DirectionalLight, GridHelper, Group, Mesh, MeshStandardMaterial, PerspectiveCamera,
    PlaneGeometry, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer } = globalThis.THREE;
const { PROFESSIONS, ModelEditor, ObjectInspector, createUnitModel, disposeModel, exportEditedScene, exportUnitModel } = globalThis.SudoFront;
const canvas = document.querySelector('#model-canvas');
const stage = document.querySelector('#model-stage');
const options = document.querySelector('#model-options');
const editButton = document.querySelector('#toggle-model-edit');
const deleteButton = document.querySelector('#delete-model-node');
const exportButton = document.querySelector('#export-model-js');
const exportSceneButton = document.querySelector('#export-scene-js');
const nodeTree = document.querySelector('#model-node-tree');
const inspectorFields = document.querySelector('#model-inspector-fields');
const addButtons = document.querySelectorAll('[data-add-geometry]');
const modeButtons = document.querySelectorAll('[data-transform-mode]');
if (!canvas || !stage || !options || !editButton || !deleteButton || !exportButton || !exportSceneButton || !nodeTree ||
    !inspectorFields || modeButtons.length !== 3 || addButtons.length !== 3)
    throw new Error('Model gallery is missing required elements.');

const scene = new Scene();
scene.background = new Color('#e9ebec');
const grid = new GridHelper(20, 40, '#8e999f', '#c6cccf');
grid.name = 'editor-grid';
scene.add(grid);
const content = new Group();
content.name = 'editable-scene';
scene.add(content);
const ambient = new AmbientLight('#ffffff', 1.3);
ambient.name = '环境光';
content.add(ambient);
const light = new DirectionalLight('#ffffff', 2);
light.name = '平行光';
light.position.set(-3, 5, 4);
light.target.name = '平行光目标';
content.add(light, light.target);
const camera = new PerspectiveCamera(35, 1, 0.1, 100);
camera.up.set(0, 1, 0);
const viewTarget = new Vector3();
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = SRGBColorSpace;
let azimuth = 0.5;
let pitch = 0.2;
let model = null;
let selectedNode = null;
let selectedProfession = null;
let pointer = null;
const nodeButtons = new Map();
const inspector = new ObjectInspector(inspectorFields, (object) => {
    const button = nodeButtons.get(object);
    if (button)
        button.textContent = nodeLabel(object);
    render();
});
const editor = new ModelEditor({
    scene, camera, renderer,
    onChange() {
        if (editor.isDragging)
            pointer = null;
        updateEditorButtons();
        inspector.sync();
        render();
    },
});

function deletionBlockReason(object) {
    if (!object || object === content)
        return '不能删除场景根节点';
    let referenced = false;
    content.traverse((node) => {
        if (node.isLight && node.target && !object.getObjectById(node.id) && object.getObjectById(node.target.id))
            referenced = true;
    });
    return referenced ? '请先删除引用此目标的灯光' : '';
}
function updateEditorButtons() {
    editButton.disabled = !selectedNode;
    const blockReason = deletionBlockReason(selectedNode);
    deleteButton.disabled = Boolean(blockReason);
    deleteButton.title = blockReason || '删除所选节点及其子节点';
    exportButton.disabled = !model;
    editButton.textContent = editor.isEditing ? '退出编辑模式' : '进入编辑模式';
    editButton.setAttribute('aria-pressed', String(editor.isEditing));
    modeButtons.forEach((button) => {
        button.disabled = !editor.isEditing;
        button.setAttribute('aria-pressed', String(editor.isEditing && button.dataset.transformMode === editor.mode));
    });
    nodeButtons.forEach((button, object) => {
        button.setAttribute('aria-pressed', String(object === selectedNode));
    });
}
function enterModelEditMode(mode = 'translate') {
    if (pointer) {
        const { id } = pointer;
        pointer = null;
        if (canvas.hasPointerCapture(id))
            canvas.releasePointerCapture(id);
    }
    editor.enterEditMode(selectedNode, mode);
}
function exitModelEditMode() {
    editor.exitEditMode();
}
function render() {
    const distance = 3.2 / Math.min(camera.aspect, 1);
    camera.position.set(
        viewTarget.x + distance * Math.cos(pitch) * Math.sin(azimuth),
        viewTarget.y + distance * Math.sin(pitch),
        viewTarget.z + distance * Math.cos(pitch) * Math.cos(azimuth)
    );
    camera.lookAt(viewTarget);
    renderer.render(scene, camera);
}
function selectNode(object) {
    if (content.getObjectById(object.id) !== object)
        throw new Error('The selected node must belong to the editable scene.');
    selectedNode = object;
    inspector.setObject(object);
    if (editor.isEditing)
        enterModelEditMode(editor.mode);
    else
        updateEditorButtons();
}
function nodeLabel(object) {
    return object.name
        ? `${object.name} (${object.type})`
        : `${object.geometry?.name || object.geometry?.type || object.type} #${object.id}`;
}
function createNodeTree(object) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'model-node-option';
    button.dataset.nodeId = String(object.id);
    button.textContent = nodeLabel(object);
    button.addEventListener('click', (event) => {
        event.preventDefault();
        selectNode(object);
    });
    nodeButtons.set(object, button);
    if (object.children.length) {
        const details = document.createElement('details');
        details.open = true;
        const summary = document.createElement('summary');
        summary.append(button);
        const children = document.createElement('ul');
        object.children.forEach((child) => children.append(createNodeTree(child)));
        details.append(summary, children);
        item.append(details);
    }
    else {
        item.append(button);
    }
    return item;
}
function rebuildNodeTree() {
    const closedIds = new Set([...nodeTree.querySelectorAll('details:not([open])')]
        .map((details) => details.querySelector('button').dataset.nodeId));
    nodeButtons.clear();
    nodeTree.replaceChildren(createNodeTree(content));
    nodeTree.querySelectorAll('details').forEach((details) => {
        if (closedIds.has(details.querySelector('button').dataset.nodeId))
            details.open = false;
    });
}
function selectProfession(profession) {
    editor.exitEditMode();
    if (model) {
        disposeModel(model);
        model.removeFromParent();
    }
    model = createUnitModel(profession);
    selectedProfession = profession;
    content.add(model);
    model.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(model);
    model.position.y -= bounds.min.y;
    model.updateWorldMatrix(true, true);
    new Box3().setFromObject(model).getCenter(viewTarget);
    rebuildNodeTree();
    selectNode(model);
    options.value = profession;
    updateEditorButtons();
    render();
}
editButton.addEventListener('click', () => {
    if (editor.isEditing)
        exitModelEditMode();
    else
        enterModelEditMode();
});
modeButtons.forEach((button) => {
    button.addEventListener('click', () => editor.setMode(button.dataset.transformMode));
});
deleteButton.addEventListener('click', () => {
    const blockReason = deletionBlockReason(selectedNode);
    if (blockReason)
        throw new Error(blockReason);
    const object = selectedNode;
    const parent = object.parent;
    const wasEditing = editor.isEditing;
    editor.exitEditMode();
    object.removeFromParent();
    if (object === model)
        model = null;
    const resources = new Set();
    object.traverse((node) => {
        if (node.isMesh) {
            resources.add(node.geometry);
            for (const material of Array.isArray(node.material) ? node.material : [node.material])
                resources.add(material);
        }
        if (node.isLight)
            node.dispose?.();
    });
    content.traverse((node) => {
        if (!node.isMesh)
            return;
        resources.delete(node.geometry);
        for (const material of Array.isArray(node.material) ? node.material : [node.material])
            resources.delete(material);
    });
    resources.forEach((resource) => resource.dispose());
    rebuildNodeTree();
    selectNode(parent);
    if (wasEditing)
        enterModelEditMode(editor.mode);
    render();
});
function downloadJS(source, filename) {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
exportButton.addEventListener('click', () => {
    downloadJS(exportUnitModel(selectedProfession, model), `${selectedProfession}.js`);
});
exportSceneButton.addEventListener('click', () => {
    downloadJS(exportEditedScene(content), 'edited-scene.js');
});
addButtons.forEach((button) => {
    button.addEventListener('click', () => {
        const type = button.dataset.addGeometry;
        let geometry;
        switch (type) {
            case 'Box': geometry = new BoxGeometry(0.5, 0.5, 0.5); break;
            case 'Sphere': geometry = new SphereGeometry(0.3, 24, 16); break;
            case 'Plane': geometry = new PlaneGeometry(1, 1); break;
            default: throw new Error(`Unsupported primitive: ${type}`);
        }
        const object = new Mesh(geometry, new MeshStandardMaterial({ color: '#8a8061', metalness: 0.18, roughness: 0.66 }));
        object.name = type;
        object.position.y = 0.5;
        content.add(object);
        rebuildNodeTree();
        selectNode(object);
        if (!editor.isEditing)
            enterModelEditMode(editor.mode);
        render();
    });
});
for (const profession of PROFESSIONS) {
    const option = document.createElement('option');
    option.value = profession.id;
    option.textContent = profession.name;
    options.append(option);
}
options.addEventListener('change', () => selectProfession(options.value));
canvas.addEventListener('wheel', (event) => {
    if (event.ctrlKey)
        return;
    event.preventDefault();
    if (editor.isDragging)
        return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    azimuth += event.deltaX * unit * 0.005;
    pitch = Math.max(-0.2, Math.min(1.1, pitch - event.deltaY * unit * 0.005));
    render();
}, { passive: false });
canvas.addEventListener('pointerdown', (event) => {
    if (editor.isDragging || event.button !== 0 || pointer)
        return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY,
        startX: event.clientX, startY: event.clientY, moved: false };
    if (!editor.isEditing)
        canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id)
        return;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 4)
        pointer.moved = true;
    if (editor.isEditing || !pointer.moved)
        return;
    azimuth -= (event.clientX - pointer.x) * 0.01;
    pitch = Math.max(-0.2, Math.min(1.1, pitch + (event.clientY - pointer.y) * 0.01));
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    render();
});
function endPointer(event) {
    if (!pointer || event.pointerId !== pointer.id)
        return;
    const clicked = !pointer.moved && event.type === 'pointerup';
    pointer = null;
    if (canvas.hasPointerCapture(event.pointerId))
        canvas.releasePointerCapture(event.pointerId);
    if (clicked) {
        const object = editor.pickObject(content, event.clientX, event.clientY);
        if (object) {
            selectNode(object);
            render();
        }
    }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);
canvas.addEventListener('keydown', (event) => {
    if (editor.isEditing) {
        if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key))
            event.preventDefault();
        return;
    }
    switch (event.key) {
        case 'ArrowLeft': azimuth += 0.12; break;
        case 'ArrowRight': azimuth -= 0.12; break;
        case 'ArrowUp': pitch = Math.min(1.1, pitch + 0.12); break;
        case 'ArrowDown': pitch = Math.max(-0.2, pitch - 0.12); break;
        default: return;
    }
    event.preventDefault();
    render();
});
const resizeObserver = new ResizeObserver(() => {
    const width = Math.max(stage.clientWidth, 1);
    const height = Math.max(stage.clientHeight, 1);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
});
resizeObserver.observe(stage);
selectProfession(PROFESSIONS[0].id);
Object.assign(globalThis.SudoFront, {
    modelEditor: editor,
    enterModelEditMode,
    exitModelEditMode,
});
})();
