(function () {
'use strict';

const SudoFront = globalThis.SudoFront;

function createSeededTerrainNoise(seed) {
    if (!Number.isInteger(seed) || seed < -2147483648 || seed > 2147483647)
        throw new RangeError('Terrain seed must be a signed 32-bit integer.');

    function sample(x, z) {
        let value = seed ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495);
        value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
        value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
        return ((value ^ (value >>> 16)) >>> 0) / 0xffffffff * 2 - 1;
    }

    return (x, z) => {
        const x0 = Math.floor(x);
        const z0 = Math.floor(z);
        const dx = x - x0;
        const dz = z - z0;
        const u = dx * dx * (3 - 2 * dx);
        const v = dz * dz * (3 - 2 * dz);
        const a = sample(x0, z0) * (1 - u) + sample(x0 + 1, z0) * u;
        const b = sample(x0, z0 + 1) * (1 - u) + sample(x0 + 1, z0 + 1) * u;
        return a * (1 - v) + b * v;
    };
}

Object.assign(SudoFront, { createSeededTerrainNoise });
})();
