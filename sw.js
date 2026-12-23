// 온라인이면 항상 최신 내용을, 오프라인이면 마지막으로 본 내용을 보여 줍니다.
const CACHE = 'ttobagi-v5';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'backend.js', 'member.js', 'config.js', 'manifest.webmanifest', 'icons/mark.png', 'data/menu.json', 'data/retreat.json',
  'data/notices.json', 'data/events.json', 'data/minutes.json', 'data/lessons.json', 'data/links.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ttobagi-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return res;
  }).catch(async () => (await caches.match(e.request)) ||
    (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});

self.addEventListener('push', e => {
  const m = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(m.title || '또바기 교사회', { body: m.body || '', icon: 'icons/icon-192.png', data: { url: m.url || '#home' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./' + e.notification.data.url, self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async list => {
    const w = list.find(c => c.url.startsWith(self.registration.scope));
    if (!w) return self.clients.openWindow(url);
    await w.focus();
    return w.navigate(url).catch(() => self.clients.openWindow(url));
  }));
});
