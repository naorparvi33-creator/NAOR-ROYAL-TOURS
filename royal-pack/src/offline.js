/* Playing on a plane: the service worker stores the whole game on the phone the first time it is opened.
   The menu shows the download, then "ready for the flight". iPhone users get a short guide to Add to Home Screen
   (Safari clears sites that are not on the Home Screen after 7 days unused); Android gets an install button. */
(function(){
  const $ = id => document.getElementById(id);
  const box = $('rp-offline'), txt = $('rp-off-txt'), inst = $('rp-install'), ios = $('rp-ios');
  if (!box) return;
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const READY = 'rp-offline-ready';
  const ready = () => { box.hidden = false; box.classList.add('ready'); txt.textContent = navigator.onLine ? 'מוכן לטיסה: המשחק עובד גם בלי אינטרנט' : 'מצב טיסה: משחקים בלי אינטרנט'; try { localStorage.setItem(READY, '1'); } catch(e){} };
  if (isIOS && !standalone){ ios.hidden = false; ios.addEventListener('click', () => { $('rp-iosg').hidden = false; }); }
  let deferred = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; inst.hidden = false; });
  inst.addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; inst.hidden = true; });
  addEventListener('appinstalled', () => { inst.hidden = true; });
  addEventListener('online', () => { if (box.classList.contains('ready')) ready(); });
  addEventListener('offline', () => { if (box.classList.contains('ready')) ready(); });
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  box.hidden = false;
  try { if (localStorage.getItem(READY)) ready(); } catch(e){}
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => {
    const d = e.data || {};
    if (d.type === 'rp-progress' && !box.classList.contains('ready')) txt.textContent = 'מוריד את המשחק לטלפון לטיסה… ' + Math.round(d.done / d.total * 100) + '%';
    if (d.type === 'rp-ready') ready();
  });
  navigator.serviceWorker.register('sw.js').then(reg => {
    navigator.serviceWorker.ready.then(r => { if (r.active) r.active.postMessage('rp-status'); });
  }).catch(() => { box.hidden = true; });
})();
