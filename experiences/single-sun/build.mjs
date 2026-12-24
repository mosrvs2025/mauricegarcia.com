import { build } from 'esbuild'; import fs from 'fs';
const min = { name: 'glsl', setup(b) { b.onLoad({ filter: /glsl.*\.js$/ }, a => ({ contents: fs.readFileSync(a.path, 'utf8').replace(/^[ \t]*\/\/ .*$/gm, m => m) })); } };
const r = await build({ entryPoints: ['src/index.js'], bundle: true, minify: !process.argv.includes('dev'), write: false, format: 'iife', target: 'es2020', charset: 'utf8' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'); fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', fs.readFileSync('src/page.html', 'utf8').replace('/*BUNDLE*/', () => js)); console.log((js.length / 1024).toFixed(0) + ' KB');
