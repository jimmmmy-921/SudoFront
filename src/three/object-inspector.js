(function () {
'use strict';

class ObjectInspector {
    constructor(container, onChange) {
        this.container = container;
        this.onChange = onChange;
        this.fields = [];
    }

    setObject(object) {
        this.fields = [];
        this.container.replaceChildren();
        if (!object)
            return;
        const group = (title) => {
            const fieldset = document.createElement('fieldset');
            const legend = document.createElement('legend');
            legend.textContent = title;
            fieldset.append(legend);
            this.container.append(fieldset);
            return fieldset;
        };
        const field = (parent, title, type, read, write, limits = {}) => {
            const label = document.createElement('label');
            const caption = document.createElement('span');
            caption.textContent = title;
            const input = document.createElement('input');
            input.type = type;
            Object.assign(input, limits);
            if (type === 'number') {
                input.step = 'any';
                input.required = true;
            }
            const key = type === 'checkbox' ? 'checked' : 'value';
            const sync = () => {
                if (document.activeElement !== input) {
                    input[key] = read();
                    input.removeAttribute('aria-invalid');
                }
            };
            input.addEventListener('input', () => {
                const valid = input.checkValidity() && (type !== 'number' || Number.isFinite(input.valueAsNumber));
                input.setAttribute('aria-invalid', String(!valid));
                if (!valid)
                    return;
                write(type === 'number' ? input.valueAsNumber : input[key]);
                object.updateMatrixWorld(true);
                this.onChange(object);
            });
            input.addEventListener('change', () => input.reportValidity());
            label.append(caption, input);
            parent.append(label);
            this.fields.push(sync);
        };
        const identity = group('对象');
        field(identity, '名称', 'text', () => object.name, (value) => { object.name = value; });
        field(identity, '可见', 'checkbox', () => object.visible, (value) => { object.visible = value; });
        for (const [property, title] of [['position', '位置'], ['rotation', '旋转（度）'], ['scale', '缩放']]) {
            const transform = group(title);
            transform.className = 'model-inspector-vector';
            for (const axis of ['x', 'y', 'z']) {
                const factor = property === 'rotation' ? 180 / Math.PI : 1;
                field(transform, `${title} ${axis.toUpperCase()}`, 'number',
                    () => Number((object[property][axis] * factor).toFixed(6)),
                    (value) => { object[property][axis] = value / factor; });
            }
        }
        if (object.isMesh) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material, index) => {
                const section = group(materials.length > 1 ? `材质 ${index + 1}` : '材质');
                if (material.color)
                    field(section, '基础颜色', 'color', () => `#${material.color.getHexString()}`, (value) => material.color.set(value));
                for (const [property, title] of [['metalness', '金属度'], ['roughness', '粗糙度']]) {
                    if (typeof material[property] === 'number')
                        field(section, title, 'number', () => material[property], (value) => { material[property] = value; }, { min: '0', max: '1' });
                }
            });
        }
        if (object.isLight) {
            const section = group('灯光');
            field(section, '颜色', 'color', () => `#${object.color.getHexString()}`, (value) => object.color.set(value));
            field(section, '强度', 'number', () => object.intensity, (value) => { object.intensity = value; }, { min: '0' });
        }
        this.sync();
    }

    sync() {
        this.fields.forEach((sync) => sync());
    }
}

Object.assign(globalThis.SudoFront, { ObjectInspector });
})();
