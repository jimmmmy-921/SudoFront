(function () {
'use strict';

const { Raycaster, TransformControls, Vector2 } = globalThis.THREE;
const MODES = ['translate', 'rotate', 'scale'];

function validateMode(mode) {
    if (!MODES.includes(mode))
        throw new RangeError(`Unsupported model transform mode: ${mode}`);
}

class ModelEditor {
    constructor({ scene, camera, renderer, onChange = () => renderer.render(scene, camera) }) {
        if (!scene?.isScene || !camera?.isCamera || !renderer?.domElement || typeof onChange !== 'function')
            throw new TypeError('ModelEditor requires a scene, camera, renderer and a valid change callback.');
        this.scene = scene;
        this.domElement = renderer.domElement;
        this._touchAction = this.domElement.style.touchAction;
        this._editing = false;
        this._disposed = false;
        this._pointerIds = new Set();
        this.controls = new TransformControls(camera, this.domElement);
        this.controls.enabled = false;
        this.controls.disconnect();
        this.domElement.style.touchAction = this._touchAction;
        this.helper = this.controls.getHelper();
        this.scene.add(this.helper);
        this._onChange = () => onChange(this);
        this._onPointerDown = (event) => {
            if (this.isEditing)
                this._pointerIds.add(event.pointerId);
        };
        this._onPointerUp = (event) => {
            this._pointerIds.delete(event.pointerId);
        };
        this._onPointerCancel = (event) => {
            if (!this._pointerIds.has(event.pointerId))
                return;
            this._releasePointers();
            this.controls.disconnect();
            if (this.isEditing)
                this.controls.connect(this.domElement);
            this.domElement.style.touchAction = this.isEditing ? 'none' : this._touchAction;
        };
        this.controls.addEventListener('change', this._onChange);
        this.domElement.addEventListener('pointerdown', this._onPointerDown, true);
        this.domElement.addEventListener('pointerup', this._onPointerUp);
        this.domElement.addEventListener('pointercancel', this._onPointerCancel);
        this.domElement.addEventListener('lostpointercapture', this._onPointerCancel);
    }

    get isEditing() {
        return this._editing;
    }

    get isDragging() {
        return this.controls.dragging;
    }

    get object() {
        return this.controls.object ?? null;
    }

    get mode() {
        return this.controls.getMode();
    }

    pickObject(root, clientX, clientY) {
        this._assertAlive();
        if (!root?.isObject3D || root === this.scene || !this.scene.getObjectById(root.id))
            throw new TypeError('Picking requires an editable root in the editor scene.');
        const rect = this.domElement.getBoundingClientRect();
        if (!Number.isFinite(clientX) || !Number.isFinite(clientY) || rect.width <= 0 || rect.height <= 0)
            throw new RangeError('Picking requires valid pointer coordinates and canvas dimensions.');
        const raycaster = new Raycaster();
        root.updateWorldMatrix(true, true);
        this.controls.camera.updateWorldMatrix(true, false);
        raycaster.setFromCamera(new Vector2(
            (clientX - rect.left) / rect.width * 2 - 1,
            -(clientY - rect.top) / rect.height * 2 + 1
        ), this.controls.camera);
        for (const hit of raycaster.intersectObject(root, true)) {
            let object = hit.object;
            while (object && object.visible)
                object = object.parent;
            const material = Array.isArray(hit.object.material)
                ? hit.object.material[hit.face.materialIndex]
                : hit.object.material;
            if (!object && material?.visible !== false)
                return hit.object;
        }
        return null;
    }

    _assertAlive() {
        if (this._disposed)
            throw new Error('ModelEditor has been disposed.');
    }

    _releasePointers() {
        const pointerIds = [...this._pointerIds];
        this._pointerIds.clear();
        this.controls.pointerUp(null);
        for (const pointerId of pointerIds) {
            if (this.domElement.hasPointerCapture(pointerId))
                this.domElement.releasePointerCapture(pointerId);
        }
    }

    enterEditMode(object, mode = 'translate') {
        this._assertAlive();
        validateMode(mode);
        if (!object?.isObject3D || object === this.scene || this.helper.getObjectById(object.id))
            throw new TypeError('ModelEditor requires a model Object3D.');
        let ancestor = object.parent;
        while (ancestor && ancestor !== this.scene)
            ancestor = ancestor.parent;
        if (ancestor !== this.scene)
            throw new Error('The edited model must belong to the editor scene.');
        this.exitEditMode();
        this._editing = true;
        this.controls.connect(this.domElement);
        this.controls.enabled = true;
        this.controls.setMode(mode);
        this.controls.attach(object);
        this._onChange();
        return this;
    }

    exitEditMode() {
        this._assertAlive();
        if (!this.isEditing)
            return this;
        this._editing = false;
        this.controls.enabled = false;
        this._releasePointers();
        this.controls.disconnect();
        this.controls.detach();
        this.domElement.style.touchAction = this._touchAction;
        this._onChange();
        return this;
    }

    setMode(mode) {
        this._assertAlive();
        validateMode(mode);
        this.controls.setMode(mode);
        return this;
    }

    dispose() {
        if (this._disposed)
            return;
        this.exitEditMode();
        this.controls.removeEventListener('change', this._onChange);
        this.domElement.removeEventListener('pointerdown', this._onPointerDown, true);
        this.domElement.removeEventListener('pointerup', this._onPointerUp);
        this.domElement.removeEventListener('pointercancel', this._onPointerCancel);
        this.domElement.removeEventListener('lostpointercapture', this._onPointerCancel);
        this.helper.removeFromParent();
        this.controls.dispose();
        this.domElement.style.touchAction = this._touchAction;
        this._disposed = true;
    }
}

Object.assign(globalThis.SudoFront, { ModelEditor });
})();
