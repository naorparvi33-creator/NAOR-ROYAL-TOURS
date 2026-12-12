/* NAOR ROYAL TOURS · שמירה במכשיר (Service Worker)
   אחרי הכניסה הראשונה, קבצי האתר נשמרים בדפדפן. בכניסה הבאה האתר נפתח מיד,
   וגם בלי קליטה. הדף עצמו תמיד נבדק קודם מול השרת, כך שעדכונים מגיעים מיד.
   בכל העלאה של גרסה חדשה מעדכנים את VERSION (סקריפט הבנייה עושה את זה לבד). */
const VERSION = 'nrt-2026-12-12-deal';
const CORE = [
  './', 'index.html', '404.html', 'favicon.svg', 'site.webmanifest',
  'assets/css/fonts.css', 'assets/css/site.css', 'assets/css/additions.css',
  'assets/js/boot.js', 'assets/js/loader.js', 'assets/js/config.js', 'assets/js/art.js',
  'assets/js/core.js', 'assets/js/destinations.js', 'assets/js/reviews.js', 'assets/js/page.js',
  'assets/js/hero-suitcase.js', 'assets/js/hero.js',
  'assets/js/pack-data.js', 'assets/js/pack-suitcase.js', 'assets/js/pack-items.js', 'assets/js/pack.js', 'assets/js/leads.js',
  'assets/fonts/heebo-300-hebrew.woff2', 'assets/fonts/frankruhllibre-500-hebrew.woff2',
  'img/naor.webp',
  'deal.html', 'assets/css/deal.css', 'assets/js/deal.js'
];

const ROOT = new URL('./', self.location).pathname;
const HOME = new RegExp('^' + ROOT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(index\\.html)?$');

self.addEventListener('install', e => {
  // cache:'reload' = take the files fresh from the server, never an older copy
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, {cache:'reload'})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // pages: network first (fresh content), cached copy when offline
  if (req.mode === 'navigate'){
    e.respondWith(
      fetch(req).then(res => {
        // only the home page is kept as the offline copy; other pages (such as /h/) must not replace it
        if (res.ok && HOME.test(url.pathname)){ const copy = res.clone(); caches.open(VERSION).then(c => c.put('index.html', copy)); }
        return res;
      })
        .catch(() => caches.match('index.html').then(r => r || caches.match('404.html')))
    );
    return;
  }

  // code and styles: network first, so a new page never runs with an old stylesheet or script;
  // the saved copy is used only when offline
  if (/\/assets\/(css|js)\//.test(url.pathname)){
    e.respondWith(
      fetch(req).then(res => {
        if (res.ok && res.type === 'basic'){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req))
    );
    return;
  }

  // fonts and images (they don't change): cache first, then network, and keep a copy
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok && res.type === 'basic'){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
