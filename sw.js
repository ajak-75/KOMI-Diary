/* Ajak — service worker (offline-first shell) */
const CACHE = 'komidiary-v71-momoshop1';
const SHELL = [
  './',
  './index.html',
  './terms.html',
  './privacy.html',
  './styles.css',
  './app.js',
  './i18n-world.js',
  './manifest.webmanifest',
  './icon.svg',
  './img/ajak-logo-144.webp',
  './icons/favicon-32.png?v=ajak4',
  './icons/apple-touch-icon.png?v=ajak4',
  './img/komi-avatar-256.webp',
  './img/momo-avatar-224.webp',
  './img/momo-shop-banner-900.webp',
  './img/myeongdong-720.webp',
  './img/bukchon-720.webp',
  './img/nami-720.webp',
  './img/dancheong-flower.svg',
  './img/dancheong-1-144.webp',
  './img/dancheong-2-144.webp',
  './img/dancheong-3-144.webp',
  './img/dancheong-4-144.webp',
  './img/dancheong-5-144.webp',
  './assets/zodiac/01-rat.webp',
  './assets/zodiac/02-ox.webp',
  './assets/zodiac/03-tiger.webp',
  './assets/zodiac/04-rabbit.webp',
  './assets/zodiac/05-dragon.webp',
  './assets/zodiac/06-snake.webp',
  './assets/zodiac/07-horse.webp',
  './assets/zodiac/08-sheep.webp',
  './assets/zodiac/09-monkey.webp',
  './assets/zodiac/10-rooster.webp',
  './assets/zodiac/11-dog.webp',
  './assets/zodiac/12-pig.webp',
  './assets/shop/jagae-zodiac-circles-v15-640.webp',
  './assets/shop/jagae-zodiac-wallpapers-v12-640.webp',
  './assets/shop/wallpaper-v12-01-rat.jpg?v=wm2',
  './assets/shop/wallpaper-v12-02-ox.jpg?v=wm2',
  './assets/shop/wallpaper-v12-03-tiger.jpg?v=wm2',
  './assets/shop/wallpaper-v12-04-rabbit.jpg?v=wm2',
  './assets/shop/wallpaper-v12-05-dragon.jpg?v=wm2',
  './assets/shop/wallpaper-v12-06-snake.jpg?v=wm2',
  './assets/shop/wallpaper-v12-07-horse.jpg?v=wm2',
  './assets/shop/wallpaper-v12-08-sheep.jpg?v=wm2',
  './assets/shop/wallpaper-v12-09-monkey.jpg?v=wm2',
  './assets/shop/wallpaper-v12-10-rooster.jpg?v=wm2',
  './assets/shop/wallpaper-v12-11-dog.jpg?v=wm2',
  './assets/shop/wallpaper-v12-12-pig.jpg?v=wm2',
  './assets/shop/circle-v15-01-rat.jpg?v=wm2',
  './assets/shop/circle-v15-02-ox.jpg?v=wm2',
  './assets/shop/circle-v15-03-tiger.jpg?v=wm2',
  './assets/shop/circle-v15-04-rabbit.jpg?v=wm2',
  './assets/shop/circle-v15-05-dragon.jpg?v=wm2',
  './assets/shop/circle-v15-06-snake.jpg?v=wm2',
  './assets/shop/circle-v15-07-horse.jpg?v=wm2',
  './assets/shop/circle-v15-08-sheep.jpg?v=wm2',
  './assets/shop/circle-v15-09-monkey.jpg?v=wm2',
  './assets/shop/circle-v15-10-rooster.jpg?v=wm2',
  './assets/shop/circle-v15-11-dog.jpg?v=wm2',
  './assets/shop/circle-v15-12-pig.jpg?v=wm2',
  './icons/icon-192.png?v=ajak4',
  './icons/icon-512.png?v=ajak4',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      /* cache: 'reload' so a fresh deploy is fetched from the network, not the HTTP cache */
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const oldKeys = keys.filter((k) => k.startsWith('komidiary-') && k !== CACHE);
    await Promise.all(oldKeys.map((k) => caches.delete(k)));
    await self.clients.claim();
    /* An update rather than a first install: reload open tabs once, so a visitor
       whose browser still held the previous version sees the new first page on
       this very refresh instead of the next one. */
    if (oldKeys.length) {
      const wins = await self.clients.matchAll({ type: 'window' });
      wins.forEach((c) => { try { c.navigate(c.url); } catch (err) {} });
    }
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* Video clips (the live preview MP4) go straight to the browser: it asks for
     byte ranges while playing, and a cached partial reply would break later plays.
     Kept out of SHELL on purpose, so it never slows the first visit (v65). */
  if (req.headers.has('range') || /\.(?:mp4|webm|m4v)$/i.test(url.pathname)) return;

  /* Documents and code: network first, so a new deploy reaches visitors immediately.
     The cache copy is kept for offline use. */
  const isCode = req.mode === 'navigate'
    || url.pathname.endsWith('/')
    || /\.(?:html|js|css|webmanifest|svg)$/.test(url.pathname);

  if (isCode) {
    e.respondWith(
      fetch(new Request(req, { cache: 'no-store' }))
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          if (req.mode === 'navigate') return caches.match('./index.html');
          return Response.error();
        }))
    );
    return;
  }

  /* Images and other assets: cache first, refreshed in the background. */
  e.respondWith(
    /* exact match only: a changed ?v= cache-buster must fetch the new file */
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => Response.error());
    })
  );
});
