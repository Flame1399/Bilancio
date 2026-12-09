const CACHE_NAME = 'smartbudget-cache-v2.0';
const CHART_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', CHART_URL];

// La nuova versione resta in attesa finché l'utente non preme "Aggiorna ora"
self.addEventListener('install', event => {
    event.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(caches.keys()
        .then(keys => Promise.all(keys.filter(k => k.startsWith('smartbudget') && k !== CACHE_NAME).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

// Cache prima (veloce e offline); file della stessa versione sempre coerenti
self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin && req.url !== CHART_URL) return;
    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
        if (hit) return hit;
        try {
            const res = await fetch(req);
            if (res.status === 200) await cache.put(req, res.clone());
            return res;
        } catch (err) {
            if (req.mode === 'navigate') {
                const page = await cache.match('./index.html');
                if (page) return page;
            }
            return Response.error();
        }
    })());
});

self.addEventListener('notificationclick', event => {
    event.notification.close();
    const id = event.notification.data && event.notification.data.id;
    event.waitUntil((async () => {
        const [client] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        if (client) {
            await client.focus();
            if (id) client.postMessage({ type: 'OPEN_RECURRING', id });
        } else {
            await self.clients.openWindow(id ? `./?open_recurring=${encodeURIComponent(id)}` : './');
        }
    })());
});
