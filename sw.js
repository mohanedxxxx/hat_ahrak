/* هات آخرك — Service Worker: تخزين كل حاجة محليًا عشان اللعبة تشتغل أوفلاين 100% */
const VERSION = 'hat-akhrak-v11';
const ASSETS = [
  './',
  './index.html',
  './css/fonts.css',
  './css/style.css',
  './js/data.js',
  './js/sfx.js',
  './js/dice.js',
  './js/rules.js',
  './js/app.js',
  './assets/icon.svg',
  './manifest.webmanifest',
  './assets/avatars/a1.svg',
  './assets/avatars/a2.svg',
  './assets/avatars/a3.svg',
  './assets/avatars/a4.svg',
  './assets/avatars/a5.svg',
  './assets/avatars/a6.svg',
  './assets/avatars/a7.svg',
  './assets/avatars/a8.svg',
  './assets/avatars/a9.svg',
  './assets/avatars/a10.svg',
  './assets/avatars/a11.svg',
  './assets/avatars/a12.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;

  // صفحات التنقل: شبكة أولاً مع رجوع للكاش (أوفلاين)
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // باقي الملفات: كاش أولاً
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && new URL(req.url).origin === self.location.origin) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
    )
  );
});
