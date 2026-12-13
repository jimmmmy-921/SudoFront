(function () {
'use strict';

function exportEditedScene(root) {
    if (!root?.isGroup)
        throw new TypeError('Scene export requires the editable root Group.');
    const lines = [
        'export function createEditedScene(THREE) {',
        '    if (!THREE?.Group) throw new TypeError("Pass your Three.js namespace to createEditedScene(THREE).");',
    ];
    const emit = (line) => lines.push(`    ${line}`);
    const literal = (value) => JSON.stringify(value);
    const numbers = (values) => {
        if (!values.every(Number.isFinite))
            throw new Error('Scene export encountered non-finite numeric data.');
        return values.map((value) => Object.is(value, -0) ? '-0' : String(value)).join(', ');
    };
    const geometries = new Map();
    const materials = new Map();
    const nodes = new Map();
    root.traverse((object) => nodes.set(object, `node${nodes.size}`));

    function geometrySource(geometry) {
        if (geometries.has(geometry))
            return geometries.get(geometry);
        const name = `geometry${geometries.size}`;
        geometries.set(geometry, name);
        emit(`const ${name} = new THREE.BufferGeometry();`);
        emit(`${name}.name = ${literal(geometry.name || geometry.type)};`);
        for (const [attributeName, attribute] of Object.entries(geometry.attributes)) {
            if (attribute.isInterleavedBufferAttribute || attribute.isInstancedBufferAttribute)
                throw new Error('Scene export does not support interleaved or instanced attributes.');
            emit(`${name}.setAttribute(${literal(attributeName)}, new THREE.BufferAttribute(new ${attribute.array.constructor.name}([${numbers([...attribute.array])}]), ${attribute.itemSize}, ${attribute.normalized}));`);
        }
        if (Object.keys(geometry.morphAttributes).length)
            throw new Error('Scene export does not support morph targets.');
        if (geometry.index)
            emit(`${name}.setIndex(new THREE.BufferAttribute(new ${geometry.index.array.constructor.name}([${numbers([...geometry.index.array])}]), 1));`);
        for (const group of geometry.groups)
            emit(`${name}.addGroup(${numbers([group.start, group.count, group.materialIndex])});`);
        if (geometry.drawRange.start !== 0 || geometry.drawRange.count !== Infinity)
            emit(`${name}.setDrawRange(${numbers([geometry.drawRange.start])}, ${geometry.drawRange.count === Infinity ? 'Infinity' : numbers([geometry.drawRange.count])});`);
        return name;
    }

    function materialSource(material) {
        if (materials.has(material))
            return materials.get(material);
        if (!['MeshStandardMaterial', 'MeshBasicMaterial'].includes(material.type))
            throw new Error(`Unsupported scene material: ${material.type}`);
        if (Object.values(material).some((value) => value?.isTexture))
            throw new Error('Scene export does not support textured materials.');
        const name = `material${materials.size}`;
        materials.set(material, name);
        const properties = {};
        for (const key of ['name', 'metalness', 'roughness', 'emissiveIntensity', 'opacity', 'transparent',
            'side', 'shadowSide', 'depthTest', 'depthWrite', 'colorWrite', 'alphaTest', 'flatShading',
            'wireframe', 'vertexColors', 'visible', 'toneMapped', 'blending']) {
            if (material[key] !== undefined) {
                if (typeof material[key] === 'number')
                    numbers([material[key]]);
                properties[key] = material[key];
            }
        }
        emit(`const ${name} = new THREE.${material.type}(${literal(properties)});`);
        emit(`${name}.color.setRGB(${numbers(material.color.toArray())}, THREE.LinearSRGBColorSpace);`);
        if (material.emissive)
            emit(`${name}.emissive.setRGB(${numbers(material.emissive.toArray())}, THREE.LinearSRGBColorSpace);`);
        return name;
    }

    for (const [object, name] of nodes) {
        let constructor;
        if (object.isSkinnedMesh || object.isInstancedMesh)
            throw new Error(`Unsupported scene object: ${object.type}`);
        if (object.isMesh) {
            const geometry = geometrySource(object.geometry);
            const material = Array.isArray(object.material)
                ? `[${object.material.map(materialSource).join(', ')}]`
                : materialSource(object.material);
            constructor = `Mesh(${geometry}, ${material})`;
        }
        else if (object.isAmbientLight || object.isDirectionalLight) {
            constructor = `${object.type}(0xffffff, ${numbers([object.intensity])})`;
        }
        else if (['Group', 'Bone', 'Object3D'].includes(object.type)) {
            constructor = `${object.type}()`;
        }
        else {
            throw new Error(`Unsupported scene object: ${object.type}`);
        }
        emit(`const ${name} = new THREE.${constructor};`);
        emit(`${name}.name = ${literal(object.name)};`);
        emit(`${name}.position.set(${numbers(object.position.toArray())});`);
        emit(`${name}.rotation.order = ${literal(object.rotation.order)};`);
        emit(`${name}.quaternion.set(${numbers(object.quaternion.toArray())});`);
        emit(`${name}.scale.set(${numbers(object.scale.toArray())});`);
        emit(`${name}.up.set(${numbers(object.up.toArray())});`);
        emit(`${name}.visible = ${object.visible};`);
        emit(`${name}.castShadow = ${object.castShadow};`);
        emit(`${name}.receiveShadow = ${object.receiveShadow};`);
        emit(`${name}.frustumCulled = ${object.frustumCulled};`);
        emit(`${name}.renderOrder = ${numbers([object.renderOrder])};`);
        emit(`${name}.layers.mask = ${object.layers.mask};`);
        if (Object.keys(object.userData).length)
            emit(`${name}.userData = ${literal(object.userData)};`);
        if (!object.matrixAutoUpdate) {
            emit(`${name}.matrix.fromArray([${numbers(object.matrix.toArray())}]);`);
            emit(`${name}.matrixAutoUpdate = false;`);
        }
        if (object.isLight)
            emit(`${name}.color.setRGB(${numbers(object.color.toArray())}, THREE.LinearSRGBColorSpace);`);
        if (object !== root)
            emit(`${nodes.get(object.parent)}.add(${name});`);
    }
    for (const [object, name] of nodes) {
        if (!object.isDirectionalLight)
            continue;
        if (!nodes.has(object.target))
            throw new Error('Directional light targets must belong to the editable scene.');
        emit(`${name}.target = ${nodes.get(object.target)};`);
    }
    emit(`${nodes.get(root)}.updateMatrixWorld(true);`);
    emit(`return ${nodes.get(root)};`);
    lines.push('}', '', 'export default createEditedScene;', '');
    return lines.join('\n');
}

Object.assign(globalThis.SudoFront, { exportEditedScene });
})();
