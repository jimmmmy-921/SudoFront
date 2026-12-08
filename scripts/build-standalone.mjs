import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const threeDirectory = resolve(dirname(require.resolve('three')), '..');

const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  legalComments: 'inline',
  write: false,
  outdir: 'standalone-build',
  entryNames: 'app',
  logLevel: 'info',
});

const js = result.outputFiles.find((file) => file.path.endsWith('app.js'));
const css = result.outputFiles.find((file) => file.path.endsWith('app.css'));
if (!js || !css) {
  throw new Error('Standalone build did not produce both JavaScript and CSS.');
}

const template = await readFile(resolve(root, 'index.html'), 'utf8');
const license = await readFile(resolve(threeDirectory, 'LICENSE'), 'utf8');
const entryTag = '<script type="module" src="/src/main.ts"></script>';
if (!template.includes(entryTag) || !template.includes('</head>')) {
  throw new Error('Standalone build could not find the HTML entry point.');
}

const html = template
  .replace('</head>', () => `<style>${css.text.replace(/<\/style/gi, '<\\/style')}</style>\n  </head>`)
  .replace(
    entryTag,
    () => `<!-- Three.js license:\n${license}-->\n    <script>${js.text.replace(/<\/script/gi, '<\\/script')}</script>`,
  );
await writeFile(resolve(root, 'battlefield.html'), html, 'utf8');
console.log('Created battlefield.html');
