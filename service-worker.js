// Chaque installation ne lit et ne nettoie que ses propres ressources.
const base = new URL(self.registration.scope);
const prefix = 'fracstrike-' + base.pathname + '-';
const name = prefix + '1.1.0';
const index = new URL('index.html',base).href;
const urls = [
    './','./index.html','./manifest.json','./rules.js?v=1.1.0','./game.js?v=1.1.0',
    './icons/icon.svg','./icons/icon-192.png','./icons/icon-512.png'
].map(path => new URL(path,base).href);

self.addEventListener('install',event => {
    event.waitUntil((async () => {
        const cache = await caches.open(name);
        await cache.addAll(urls.map(url => new Request(url,{cache:'reload'})));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate',event => {
    event.waitUntil((async () => {
        for (const key of await caches.keys()) {
            const oldRoot = base.pathname === '/' && /^fracstrike-v[0-9]+$/.test(key);
            if (oldRoot || (key.startsWith(prefix) && key !== name)) await caches.delete(key);
        }
        await self.clients.claim();
    })());
});

self.addEventListener('fetch',event => {
    const req = event.request;
    if (req.method !== 'GET' || !req.url.startsWith(base.href)) return;
    const url = new URL(req.url);
    const home = req.mode === 'navigate' &&
        (url.pathname === base.pathname || url.pathname === new URL(index).pathname);
    if (!home && !urls.includes(req.url)) return;
    event.respondWith((async () => {
        const cache = await caches.open(name);
        if (!home) return await cache.match(req) || fetch(req);
        try {
            const response = await fetch(req,{cache:'no-cache'});
            if (response.ok) return response;
            return await cache.match(index) || response;
        } catch {
            return await cache.match(index) || Response.error();
        }
    })());
});
