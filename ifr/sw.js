// IFRブリーフィング service worker: keeps the app available offline.
// Weather (wx.json on raw.githubusercontent.com) and external links are not cached here.
const VERSION = 'ifr-20261225030516';
const SCOPE = new URL(self.registration.scope).pathname;
const APP = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './jp.js', './lakes.js', './pgeo.js', './asp.js', './lib/maplibre-gl.js', './lib/maplibre-gl.css'];
self.addEventListener('install', e => {
  // ブラウザの一時保存（HTTPキャッシュ）を通さず、必ず最新を取って保存する
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ifr-') && k !== VERSION && k !== 'ifr-charts' && k !== 'ifr-erc').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // エンルートチャートのタイル（IFR/erc/）：一度見たタイルは機内でも出せるように保存する
  if (u.pathname.includes('/IFR/erc/') && u.pathname.endsWith('.webp')) {
    e.respondWith(caches.open('ifr-erc').then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  if (!u.pathname.startsWith(SCOPE)) return;
  if (u.pathname.includes('/charts/')) {
    e.respondWith(caches.open('ifr-charts').then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { if (r && r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // ページを開くとき（navigate）は、元の依頼にオプションを付けて取り直せない（ブラウザがエラーにする）ので、URLで取り直す。
  // ここが失敗して古い保存済みのページが出続けると、「更新する」が消えなくなる
  const req = e.request.mode === 'navigate' ? new Request(e.request.url, {cache: 'no-cache', credentials: 'same-origin'}) : new Request(e.request, {cache: 'no-cache'});
  e.respondWith(fetch(req).then(r => {
    if (r && r.ok) { const cp = r.clone(); caches.open(VERSION).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(m => m || caches.match('./index.html'))));
});
