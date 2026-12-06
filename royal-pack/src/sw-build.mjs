// Writes sw.js: a service worker that stores every file of the game on the first visit, so it plays with no internet (on a plane).
import { readdirSync, statSync, readFileSync, writeFileSync } from 'fs';
import { createHash } from 'crypto';
import { join, relative } from 'path';
const root = new URL('..', import.meta.url).pathname;
const skip = /^(src|node_modules|README\.md|vercel\.json|_headers|sw\.js|assets\/ph\/CREDITS\.txt)/;
const files = []; const h = createHash('sha256');
(function walk(d){ for (const n of readdirSync(d).sort()){ const p = join(d, n), r = relative(root, p);
  if (skip.test(r) || n.startsWith('.')) continue;
  if (statSync(p).isDirectory()) walk(p); else { files.push(r); h.update(r); h.update(readFileSync(p)); } } })(root);
const version = h.digest('hex').slice(0, 12);
const tpl = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
writeFileSync(join(root, 'sw.js'), tpl.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files.filter(f => f !== 'index.html')], null, 0)));
console.log('sw.js', version, files.length, 'files');
