const CACHE_NAME = 'rafiq-muslim-v15';

const PRECACHE_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    './icon-192.png',
    './kaaba-anim.png',
    './quran-search-recite.css',
    './quran-search-recite.js',
    './offline-pack.js',
    './khatmah-wird.css',
    './khatmah-wird.js',
    './tafsir-library.css',
    './tafsir-library.js',
    './quran-offline-pack.js',
    './adhan-alert-kaaba.css',
    './adhan-alert-kaaba.js',
    './hifz-tracker.js',
    './share-card.js',
    './reminder-bridge.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => Promise.allSettled(
                PRECACHE_ASSETS.map((asset) => cache.add(asset).catch(() => null))
            ))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key.startsWith('rafiq-muslim-') && key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    const isSameOrigin = url.origin === self.location.origin;

    if (isSameOrigin) {
        event.respondWith(
            caches.match(req, { ignoreSearch: true }).then((cached) => {
                const networkFetch = fetch(req)
                    .then((res) => {
                        if (res && res.ok) {
                            const copy = res.clone();
                            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
                        }
                        return res;
                    })
                    .catch(() => cached);

                return cached || networkFetch;
            })
        );
        return;
    }

    event.respondWith(
        fetch(req)
            .then((res) => {
                if (res && res.ok && (url.hostname.includes('alquran.cloud') || url.hostname.includes('aladhan.com'))) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
                }
                return res;
            })
            .catch(() => caches.match(req, { ignoreSearch: true }))
    );
});
