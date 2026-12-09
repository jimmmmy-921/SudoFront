(function () {
'use strict';

const { AmbientLight, Color, DirectionalLight, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } = globalThis.THREE;
const { PROFESSIONS, createUnitModel, disposeMaterial } = globalThis.SudoFront;
const canvas = document.querySelector('#model-canvas');
const stage = document.querySelector('#model-stage');
const options = document.querySelector('#model-options');
if (!canvas || !stage || !options)
    throw new Error('Model gallery is missing required elements.');

const scene = new Scene();
scene.background = new Color('#e9ebec');
scene.add(new AmbientLight('#ffffff', 1.3));
const light = new DirectionalLight('#ffffff', 2);
light.position.set(-3, 5, 4);
scene.add(light);
const camera = new PerspectiveCamera(35, 1, 0.1, 100);
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = SRGBColorSpace;
let azimuth = 0.5;
let pitch = 0.2;
let model = null;
let pointer = null;

function render() {
    const distance = 3.2;
    camera.position.set(
        distance * Math.cos(pitch) * Math.sin(azimuth),
        0.7 + distance * Math.sin(pitch),
        distance * Math.cos(pitch) * Math.cos(azimuth)
    );
    camera.lookAt(0, 0.7, 0);
    renderer.render(scene, camera);
}
function selectProfession(profession) {
    if (model) {
        model.traverse((object) => {
            if (object instanceof Mesh) {
                object.geometry.dispose();
                disposeMaterial(object.material);
            }
        });
        scene.remove(model);
    }
    model = createUnitModel(profession);
    scene.add(model);
    options.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.profession === profession));
    });
    render();
}
for (const profession of PROFESSIONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'unit-option';
    button.dataset.profession = profession.id;
    button.textContent = profession.name;
    button.addEventListener('click', () => selectProfession(profession.id));
    options.append(button);
}
canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer)
        return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
    if (!pointer || event.pointerId !== pointer.id)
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
    pointer = null;
    if (canvas.hasPointerCapture(event.pointerId))
        canvas.releasePointerCapture(event.pointerId);
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);
canvas.addEventListener('keydown', (event) => {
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
})();
