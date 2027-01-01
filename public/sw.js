import { syncExpenses, syncTag } from './sync.js';
import { phoneProtection } from './vault.js';

// Increment when changing a cached asset. The next worker switches the whole shell together.
const shellCache = 'finance-shell-v43';
const shell = [
  '/', '/app.css', '/app.js', '/login.js', '/expense.js', '/storage.js', '/vault.js', '/phone-lock.js', '/sync.js', '/loans.js', '/planning.js',
  '/manifest.webmanifest', '/icon-192.png', '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(shellCache);
    await cache.addAll(shell.map((path) => new Request(path, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames.filter((name) => name.startsWith('finance-shell-') && name !== shellCache)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  const path = pathname === '/index.html' ? '/' : pathname;
  if (request.method !== 'GET' || origin !== self.location.origin || !shell.includes(path)) return;

  event.respondWith((async () => {
    const cache = await caches.open(shellCache);
    return (await cache.match(path)) ?? fetch(request);
  })());
});

self.addEventListener('sync', (event) => {
  if (event.tag !== syncTag) return;
  event.waitUntil((async () => {
    if (await phoneProtection()) return; // The decryption key exists only in an unlocked page.
    try {
      await syncExpenses();
    } finally {
      for (const client of await self.clients.matchAll({ type: 'window' })) {
        client.postMessage({ type: 'expenses-changed' });
      }
    }
  })());
});
