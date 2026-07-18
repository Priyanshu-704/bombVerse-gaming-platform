const CACHE_NAME = 'bombverse-cache-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/favicon.svg',
  '/manifest.json'
];

// Installs service worker and caches assets shell
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
});

// Cache intercept fetch fallback
self.addEventListener('fetch', (e) => {
  // Only handle GET requests and skip browser extensions or HTTP socket logs
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) {
    return;
  }
  e.respondWith(
    caches.match(e.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;
      return fetch(e.request).then((response) => {
        if (!response || response.status !== 200) return response;
        const cacheCopy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(e.request, cacheCopy));
        return response;
      }).catch(() => caches.match('/index.html'));
    })
  );
});

// Handle push notification updates
self.addEventListener('push', (e) => {
  const payload = e.data ? e.data.json() : { title: 'BombVerse Platform', body: 'Incoming combat update!' };
  const options = {
    body: payload.body,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    vibrate: [100, 50, 100],
    data: { url: '/' }
  };
  e.waitUntil(self.registration.showNotification(payload.title, options));
});
