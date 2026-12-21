import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
let html = readFileSync(resolve(root, 'dist/index.html'), 'utf8');
html = html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) => {
  const js = readFileSync(resolve(root, 'dist', src), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
html = html.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g, (_, href) => {
  const css = readFileSync(resolve(root, 'dist', href), 'utf8');
  return `<style>${css}</style>`;
});
const favicon = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
html = html.replace('./favicon.svg', `data:image/svg+xml,${encodeURIComponent(favicon)}`);
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];
if (!script || !html.includes("script-src 'self'"))
  throw new Error('Missing offline script or policy');
const hash = createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64');
html = html
  .replace("script-src 'self'", "script-src 'sha256-" + hash + "'")
  .replace("img-src 'self' data:", 'img-src data:')
  .replace("style-src 'self'", 'style-src');
writeFileSync(resolve(root, 'dist/framelab-offline.html'), html);
console.log('Created dist/framelab-offline.html — self-contained, no installation required.');
