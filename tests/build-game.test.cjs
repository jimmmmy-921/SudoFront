'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { buildGame, bundlePage } = require('../scripts/build-game.cjs');

function temporaryDirectory(t) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sudofront-pack-'));
    t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
    return directory;
}

function assertInlined(html) {
    assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=/i);
    assert.doesNotMatch(html, /<link\b[^>]*rel="stylesheet"/i);
    assert.doesNotMatch(html, /class GLTFLoader|MODEL_DATA|MODEL_URLS|loadSpecialModel/);
    for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi))
        new vm.Script(match[1]);
}

test('单文件包含游戏脚本、pureJS3D 风格刺客模型及离线资源', (t) => {
    const directory = temporaryDirectory(t);
    const output = buildGame(path.join(directory, 'game.html'));
    const html = fs.readFileSync(output, 'utf8');
    assertInlined(html);
    assert.ok(html.includes(fs.readFileSync(path.join(__dirname, '../src/three/models/assassin.js'), 'utf8').trim()));
    assert.match(html, /window\.Models\.createAssassin/);
    assert.doesNotMatch(html, /model-gallery|ObjectInspector|TransformControls|exportUnitModel|exportEditedScene/);
    assert.doesNotMatch(html, /models\.html/);
    assert.match(html, /The MIT License/);
});

test('内嵌脚本中的 HTML 结束标签不会截断脚本或改变字符串', (t) => {
    const directory = temporaryDirectory(t);
    fs.writeFileSync(path.join(directory, 'page.html'), '<html><body><script src="logic.js"></script></body></html>');
    fs.writeFileSync(path.join(directory, 'logic.js'), 'globalThis.marker = "</script><!--";');
    const html = bundlePage('page.html', directory);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
    assert.equal(scripts.length, 1);
    const context = {};
    vm.runInNewContext(scripts[0][1], context);
    assert.equal(context.marker, '</script><!--');
});

test('打包遇到缺失依赖会报错，并禁止覆盖开发入口', (t) => {
    const directory = temporaryDirectory(t);
    fs.writeFileSync(path.join(directory, 'page.html'), '<html><body><script src="missing.js"></script></body></html>');
    assert.throws(() => bundlePage('page.html', directory), /ENOENT/);
    assert.throws(() => buildGame(path.join(__dirname, '../battletest.html')), /overwrite/);
});
