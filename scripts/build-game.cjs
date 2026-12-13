'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
function inlineScript(source) {
    return source.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
}

function bundlePage(filename, root = ROOT, ancestors = []) {
    if (ancestors.includes(filename))
        throw new Error(`Circular HTML navigation: ${[...ancestors, filename].join(' -> ')}`);
    const resolveLocal = (reference) => {
        if (/^(?:[a-z]+:|\/\/)|[?#]/i.test(reference))
            throw new Error(`Expected a local file in ${filename}: ${reference}`);
        const resolved = path.resolve(root, path.dirname(filename), reference);
        if (!resolved.startsWith(root + path.sep))
            throw new Error(`File is outside the project: ${reference}`);
        return path.relative(root, resolved);
    };
    const read = (reference) => {
        const local = resolveLocal(reference);
        return fs.readFileSync(path.join(root, local), 'utf8');
    };
    let html = fs.readFileSync(path.join(root, filename), 'utf8');
    html = html.replace(/<link\s+rel="stylesheet"\s+href="([^"]+)"\s*\/?>/gi, (_, reference) =>
        `<style>\n${read(reference).replace(/<\/style/gi, '<\\/style')}\n</style>`);
    html = html.replace(/<script\s+src="([^"]+)"\s*>\s*<\/script>/gi, (_, reference) =>
        `<script>\n${inlineScript(read(reference))}\n</script>`);
    const pages = {};
    html = html.replace(/(<a\b[^>]*\bhref=")([^"]+\.html)(")/gi, (_, before, reference, after) => {
        pages[reference] = Buffer.from(bundlePage(
            resolveLocal(reference), root, [...ancestors, filename]
        )).toString('base64');
        return `${before}#${after} data-bundled-page="${reference}"`;
    });
    const navigation = Object.keys(pages).length ? `<script>
(function () {
    const pages = ${JSON.stringify(pages)};
    for (const link of document.querySelectorAll('a[data-bundled-page]')) {
        const bytes = Uint8Array.from(atob(pages[link.dataset.bundledPage]), (character) => character.charCodeAt(0));
        link.href = URL.createObjectURL(new Blob([bytes], { type: 'text/html;charset=utf-8' }));
    }
})();
</script>` : '';
    return html.replace('</body>', `${navigation}\n</body>`);
}

function buildGame(output = path.join(ROOT, 'game.html')) {
    const destination = path.resolve(output);
    if (['battletest.html', 'models.html', 'index.html'].some((name) => destination === path.join(ROOT, name)))
        throw new Error('Output must not overwrite a development page.');
    if (path.extname(destination).toLowerCase() !== '.html')
        throw new Error('Output must be an .html file.');
    const html = bundlePage('battletest.html');
    const license = fs.readFileSync(path.join(ROOT, 'vendor/THREE-LICENSE.txt'), 'utf8');
    fs.writeFileSync(destination, html.replace('<head>', `<head>\n<!--\n${license}\n-->`));
    return destination;
}

module.exports = { buildGame, bundlePage };

if (require.main === module) {
    try {
        if (process.argv.length > 3)
            throw new Error('Usage: node scripts/build-game.cjs [output.html]');
        const output = buildGame(process.argv[2]);
        console.log(`Built ${output} (${fs.statSync(output).size.toLocaleString('en-US')} bytes)`);
    }
    catch (error) {
        console.error('Game packaging failed:', error.message);
        process.exitCode = 1;
    }
}
