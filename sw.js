const CACHE_NAME = 'capsule-video-v6';
const STATIC_ASSETS = [
    './',
    './index.html',
    './index-demo.html',
    './dashboard.html',
    './dashboard-demo.html',
    './dashboard-proche.html',
    './dashboard-soignant.html',
    './dashboard-admin.html',
    './record.html',
    './script.html',
    './access.html',
    './historique.html',
    './about.html',
    './tutoriel.html',
    './changelog.html',
    './css/style.css',
    './css/login.css',
    './js/app.js',
    './js/login.js',
    './js/crypto.js',
    './js/recorder.js',
    './js/access.js',
    './manifest.json',
    './icons/LogoBleu.png',
    './icons/LogoBleuFondBlanc.png',
    './icons/PhotoProfilEmilie.jpg',
    './icons/avatar_guide.png',
    'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap'
];

// Install: cache static assets and activate immediately
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(STATIC_ASSETS.map(url => {
                return new Request(url, { mode: 'no-cors' });
            }));
        }).then(() => self.skipWaiting())
    );
});

// Activate: clean up all old caches (v4, v5, etc.)
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

// Fetch: Network-First for HTML/JS/CSS (prevents stale module/cache mismatches), Cache-First for static media
self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    const isSameOrigin = url.origin === self.location.origin;
    const isAppCode = isSameOrigin && /\.(html|js|css|json)$/.test(url.pathname) || (isSameOrigin && url.pathname.endsWith('/'));

    if (isAppCode) {
        event.respondWith(
            fetch(event.request).then(response => {
                if (response && response.status === 200) {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                }
                return response;
            }).catch(() => {
                return caches.match(event.request, { ignoreSearch: true }).then(cached => {
                    if (cached) return cached;
                    const accept = event.request.headers.get('accept');
                    if (accept && accept.includes('text/html')) {
                        return caches.match('./index.html');
                    }
                });
            })
        );
        return;
    }

    event.respondWith(
        caches.match(event.request, { ignoreSearch: true }).then(cached => {
            if (cached) return cached;
            return fetch(event.request).then(response => {
                if (!response || response.status !== 200) return response;
                const clone = response.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
                return response;
            });
        })
    );
});
