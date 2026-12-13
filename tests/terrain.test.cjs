'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

require('../vendor/three.js');
require('../src/domain/board.js');
require('../src/levels/generator.js');
require('../src/three/battlefield.js');

const { Raycaster, Vector3 } = globalThis.THREE;
const { createLandscape, createSeededTerrainNoise, terrainSurfaceHeight } = globalThis.SudoFront;

test('地形噪声按种子复现，不同种子改变起伏', () => {
    const first = createSeededTerrainNoise(1);
    const same = createSeededTerrainNoise(1);
    const other = createSeededTerrainNoise(2);
    const points = [[0, 0], [1.5, -2.7], [-8, 3], [24, 24]];
    assert.deepEqual(points.map(([x, z]) => first(x, z)), points.map(([x, z]) => same(x, z)));
    assert.notDeepEqual(points.map(([x, z]) => first(x, z)), points.map(([x, z]) => other(x, z)));
    assert.throws(() => createSeededTerrainNoise(), RangeError);
});

test('地形沿 X 和 Z 方向以 1 为顶点间隔', () => {
    const { terrain } = createLandscape();
    const positions = terrain.geometry.attributes.position;
    const { widthSegments, heightSegments } = terrain.geometry.parameters;
    for (let row = 0; row <= heightSegments; row++) {
        for (let col = 0; col <= widthSegments; col++) {
            const index = row * (widthSegments + 1) + col;
            if (col < widthSegments)
                assert.equal(positions.getX(index + 1) - positions.getX(index), 1);
            if (row < heightSegments)
                assert.equal(Math.abs(positions.getZ(index + widthSegments + 1) - positions.getZ(index)), 1);
        }
    }
});

test('中心 20×20 棋盘内随机起伏不超过 0.2，背景地面不遮挡', () => {
    const { landscape, terrain } = createLandscape();
    const positions = terrain.geometry.attributes.position;
    assert.equal(terrain.geometry.type, 'PlaneGeometry');
    const heights = [];
    for (let index = 0; index < positions.count; index++) {
        const edge = Math.max(Math.abs(positions.getX(index)), Math.abs(positions.getZ(index)));
        if (edge <= 10) {
            const height = positions.getY(index);
            assert.ok(Math.abs(height) <= 0.2);
            assert.ok(height > landscape.children[0].position.y, '背景地面遮挡棋盘');
            heights.push(height);
        }
    }
    assert.ok(Math.max(...heights) - Math.min(...heights) > 0.1);
    landscape.updateMatrixWorld(true);
    for (const [x, z] of [[0, 0], [9.9, 9.9], [10, 10], [-10, -10], [10, -5]]) {
        const hit = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0))
            .intersectObject(terrain, false)[0];
        assert.ok(hit);
        assert.ok(Math.abs(hit.point.y) <= 0.2);
    }
});

test('棋盘边界平缓过渡至外围，基础高度向外升至 20，随机起伏不超过 1', () => {
    const { terrain } = createLandscape();
    const repeated = createLandscape().terrain;
    const noise = createSeededTerrainNoise(1);
    const positions = terrain.geometry.attributes.position;
    const normals = terrain.geometry.attributes.normal;
    const heights = [];
    const nearHeights = [];
    let inclinedNormals = 0;
    for (let index = 0; index < positions.count; index++) {
        const edge = Math.max(Math.abs(positions.getX(index)), Math.abs(positions.getZ(index)));
        if (edge > 10) {
            heights.push(positions.getY(index));
            const t = (edge - 10) / 110;
            const baseHeight = 20 * t * t * (3 - 2 * t);
            assert.ok(Math.abs(positions.getY(index) - baseHeight) <= 1 + 2e-6);
        }
        if (edge > 10 && edge <= 15)
            nearHeights.push(positions.getY(index));
        const normal = new Vector3().fromBufferAttribute(normals, index);
        assert.ok(Number.isFinite(normal.length()) && Math.abs(normal.length() - 1) < 1e-6);
        if (edge > 10 && Math.abs(normal.y - 1) > 1e-6)
            inclinedNormals++;
    }
    assert.ok(Math.max(...heights) > 0);
    assert.ok(new Set(heights).size > 1);
    assert.ok(Math.max(...nearHeights) > 0, '棋盘边界之外的地形应产生起伏');
    assert.ok(new Set(nearHeights).size > 1);
    const sameEdgeHeights = [-20, -10, 0, 10, 20].map((z) => terrainSurfaceHeight(40, z));
    assert.ok(new Set(sameEdgeHeights).size > 1, '相同基础高度应有随机起伏');
    for (const edge of [20, 40, 80, 120]) {
        const t = (edge - 10) / 110;
        const baseHeight = 20 * t * t * (3 - 2 * t);
        assert.ok(Math.abs(terrainSurfaceHeight(edge, 0) - baseHeight) <= 1 + 1e-6);
    }
    for (const z of [-10, -5, 0, 5, 10]) {
        const baseAtEdge = terrainSurfaceHeight(10, z) - 0.2 * noise(2, z / 5);
        const transition = 0.1;
        const amplitude = 0.2 + 0.8 * transition * transition * (3 - 2 * transition);
        const baseOutside = terrainSurfaceHeight(11, z) - amplitude * noise(2.2, z / 5);
        assert.ok(Math.abs(baseAtEdge) < 1e-8);
        assert.ok(baseOutside > 0 && baseOutside < 0.01, '棋盘边界的基础坡度应平缓');
    }
    assert.ok(terrainSurfaceHeight(120, 0) > terrainSurfaceHeight(80, 0));
    assert.ok(terrainSurfaceHeight(80, 0) > terrainSurfaceHeight(40, 0));
    assert.ok(terrainSurfaceHeight(40, 0) > terrainSurfaceHeight(20, 0));
    assert.ok(inclinedNormals > 0, '外围法线应反映起伏后的坡面');
    assert.deepEqual(positions.array, repeated.geometry.attributes.position.array);
});

test('单位和标记使用的贴地高度与实际三角网格一致', () => {
    const { terrain } = createLandscape();
    terrain.updateMatrixWorld(true);
    for (const [x, z] of [[0, 0], [9.9, -9.9], [10, 0], [10.5, 0.2], [10.1, 9.9], [11.2, 0.3], [11.8, 0.7], [-15.2, 1.7], [116.5, -4]]) {
        const hit = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0))
            .intersectObject(terrain, false)[0];
        assert.ok(hit, `${x}, ${z} 未命中地形`);
        assert.ok(Math.abs(hit.point.y - terrainSurfaceHeight(x, z)) < 1e-6, `${x}, ${z} 贴地高度与网格不一致`);
    }
});
