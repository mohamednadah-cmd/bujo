// Bujo : fonctionnement hors ligne et notifications.
// Le contenu des notifications est composé ici, sur le téléphone : rien de personnel ne passe par le serveur.
importScripts('citations.js', 'moteur.js');
const CACHE = 'bujo-v3';
const FICHIERS = ['./', 'style.css', 'police.woff2', 'citations.js', 'moteur.js', 'dessins.js', 'app.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-180.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bujo-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));

// Réseau d'abord (pour recevoir les mises à jour), copie locale sinon.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await fetch(e.request, { cache: 'no-cache' }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch { return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await c.match('./')) || Response.error(); }
  })());
});

const lire = () => new Promise((ok, ko) => {
  const o = indexedDB.open('bujo', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('kv');
  o.onerror = () => ko(o.error);
  o.onsuccess = () => { const r = o.result.transaction('kv').objectStore('kv').get('s'); r.onsuccess = () => { ok(r.result); o.result.close(); }; r.onerror = () => ko(r.error); };
});
self.addEventListener('push', e => e.waitUntil((async () => {
  let m; try { m = BUJO.message((await lire()) || {}, new Date()); } catch { m = { t: 'Bujo', b: 'Ouvre ton carnet pour faire le point.', n: null }; }
  let essai = false; try { essai = e.data?.json().test; } catch { }
  await self.registration.showNotification((essai ? 'Essai réussi : ' : '') + m.t, { body: m.b, tag: 'bujo', renotify: !m.calme, silent: !!m.calme, icon: 'icones/icone-192.png' });
  try { if (m.n != null) await (m.n ? self.navigator.setAppBadge(m.n) : self.navigator.clearAppBadge()); } catch { }
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => { const l = await clients.matchAll({ type: 'window', includeUncontrolled: true }); return l.length ? l[0].focus() : clients.openWindow('./'); })());
});
