import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const paths = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && !f.name.endsWith('.txt') && f.name !== 'sw.js')
  .map((f) => '/' + (f.parentPath + '/' + f.name).replace(/^.*?dist\//, ''));
const hash = createHash('sha256');
for (const p of paths.sort()) hash.update(await readFile('dist' + p));
const name = 'rhythm-shell-' + hash.digest('hex').slice(0, 12);
await writeFile(
  'dist/sw.js',
  `const cacheName=${JSON.stringify(name)}, assets=${JSON.stringify(paths)};
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rhythm-shell-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||u.pathname.startsWith('/api/'))return;event.respondWith(caches.open(cacheName).then(async c=>{if(r.mode==='navigate'){try{const fresh=await fetch(r);if(fresh.ok)return fresh}catch{}return await c.match('/index.html')||Response.error()}return await c.match(r)||fetch(r)}))});`,
);
console.log('Prepared offline shell:', paths.length, 'local assets');
