/* ROYAL PACK service worker: the whole game is stored on the phone at the first visit, then it runs from there,
   with or without internet. A new version downloads quietly in the background and is used from the next launch. */
const VERSION = 'be6d6b16342d';
const CACHE = 'royal-pack-' + VERSION;
const FILES = ["./","assets/css/fonts.css","assets/css/game.css","assets/fonts/bodonimoda-500-latin.woff2","assets/fonts/frankruhllibre-500-hebrew.woff2","assets/fonts/frankruhllibre-500-latin.woff2","assets/fonts/heebo-300-hebrew.woff2","assets/fonts/heebo-300-latin.woff2","assets/fonts/ibmplexmono-500-latin.woff2","assets/fonts/ibmplexmono-600-latin.woff2","assets/js/config.js","assets/js/rp.js","assets/ph/models/concrete_road_barrier.gltf.json","assets/ph/models/fire_hydrant.gltf.json","assets/ph/models/metal_trash_can.gltf.json","assets/ph/models/modular_street_seating.gltf.json","assets/ph/models/potted_plant_01.gltf.json","assets/ph/models/street_lamp_01.gltf.json","assets/ph/models/tree_small_02.gltf.json","assets/ph/sky/clear.exp.png","assets/ph/sky/clear.rgb.png","assets/ph/sky/cloudy.exp.png","assets/ph/sky/cloudy.rgb.png","assets/ph/sky/dusk.exp.png","assets/ph/sky/dusk.rgb.png","assets/ph/sky/night.exp.png","assets/ph/sky/night.rgb.png","assets/ph/sky/overcast.exp.png","assets/ph/sky/overcast.rgb.png","assets/ph/sky/sunset.exp.png","assets/ph/sky/sunset.rgb.png","assets/ph/tex/asphalt_arm.jpg","assets/ph/tex/asphalt_diff.jpg","assets/ph/tex/asphalt_nor.jpg","assets/ph/tex/brick_red_arm.jpg","assets/ph/tex/brick_red_diff.jpg","assets/ph/tex/brick_red_nor.jpg","assets/ph/tex/cobblestone_arm.jpg","assets/ph/tex/cobblestone_diff.jpg","assets/ph/tex/cobblestone_nor.jpg","assets/ph/tex/concrete_arm.jpg","assets/ph/tex/concrete_diff.jpg","assets/ph/tex/concrete_nor.jpg","assets/ph/tex/plaster_white_arm.jpg","assets/ph/tex/plaster_white_diff.jpg","assets/ph/tex/plaster_white_nor.jpg","assets/ph/tex/sand_arm.jpg","assets/ph/tex/sand_diff.jpg","assets/ph/tex/sand_nor.jpg","assets/ph/tex/sidewalk_arm.jpg","assets/ph/tex/sidewalk_diff.jpg","assets/ph/tex/sidewalk_nor.jpg","assets/ph/tex/stone_limestone_arm.jpg","assets/ph/tex/stone_limestone_diff.jpg","assets/ph/tex/stone_limestone_nor.jpg","favicon.svg","img/icons/apple-180.png","img/icons/icon-192.png","img/icons/icon-512.png","img/icons/maskable-192.png","img/icons/maskable-512.png","img/og.jpg","manifest.webmanifest","robots.txt"];
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE); let done = 0;
    const report = async () => { const cl = await self.clients.matchAll({includeUncontrolled:true}); cl.forEach(x => x.postMessage({type:'rp-progress', done, total:FILES.length})); };
    // a few files at a time, reporting progress to the page
    const queue = FILES.slice();
    await Promise.all(Array.from({length:6}, async () => { while (queue.length){ const f = queue.shift(); const r = await fetch(new Request(f, {cache:'reload'})); if (!r.ok) throw new Error(f); await c.put(f === './' ? './' : f, r); done++; if (done % 4 === 0 || done === FILES.length) report(); } }));
    await report();
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('royal-pack-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
    const cl = await self.clients.matchAll(); cl.forEach(x => x.postMessage({type:'rp-ready', version:VERSION}));
  })());
});
self.addEventListener('message', e => { if (e.data === 'rp-status') caches.open(CACHE).then(c => c.keys()).then(k => e.source && e.source.postMessage({type:k.length >= FILES.length ? 'rp-ready' : 'rp-partial', version:VERSION})); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url); if (url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    if (req.mode === 'navigate') return (await c.match('./')) || fetch(req);
    const hit = await c.match(req, {ignoreSearch:true}); if (hit) return hit;
    try { return await fetch(req); } catch (err) { return (await c.match('./')) || Response.error(); }
  })());
});
