import { marked } from "marked";
import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: !process.argv.includes('dev'), write: false, format: 'iife', target: 'es2020', charset: 'utf8', loader: { '.webp': 'dataurl' } });
const F = [500, 600].map(w => `@font-face{font-family:Outfit;font-weight:${w};src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/outfit/files/outfit-latin-${w}-normal.woff2`).toString('base64')})}`).join('');
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/index.html', fs.readFileSync('src/page.html', 'utf8').replace('/*FONT*/', () => F).replace('/*BUNDLE*/', () => r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'))); console.log((fs.statSync('dist/index.html').size / 1024).toFixed(0) + ' KB');

const policy = marked.parse(fs.readFileSync('src/privacy.md', 'utf8'))
  .replaceAll('<table>', '<div class="table-scroll" tabindex="0"><table>')
  .replaceAll('</table>', '</table></div>');
const privacy = fs.readFileSync('src/privacy.html', 'utf8')
  .replace('/*FONT*/', () => F)
  .replace('<!--POLICY-->', () => policy);
fs.writeFileSync('dist/privacy.html', privacy);
