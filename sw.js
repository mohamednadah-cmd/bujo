// Bujo : fonctionnement hors ligne et notifications.
// Le contenu des notifications est calculé ici, sur le téléphone : rien de personnel ne passe par le serveur.
const CACHE = 'bujo-v1';
const FICHIERS = ['./', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-180.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('bujo-') && k !== CACHE) await caches.delete(k);
  await clients.claim();
})()));

// Réseau d'abord (pour recevoir les mises à jour), copie locale sinon.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await fetch(e.request);
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || (await c.match('./')) || Response.error();
    }
  })());
});

const lire = () => new Promise((ok, ko) => {
  const o = indexedDB.open('bujo', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('kv');
  o.onerror = () => ko(o.error);
  o.onsuccess = () => {
    const r = o.result.transaction('kv').objectStore('kv').get('s');
    r.onsuccess = () => { ok(r.result); o.result.close(); };
    r.onerror = () => ko(r.error);
  };
});
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

function message(s, n) {
  const j = iso(n), h = n.getHours(), jour = s.days[j] || {}, js = (n.getDay() + 6) % 7;
  const dues = s.habits.filter(x => x.push && x.days.includes(js) && x.c <= j && !(x.arch && x.arch <= j));
  const reste = dues.filter(x => !jour.h?.[x.id]);
  const vide = s.tr.filter(x => !x.arch && x.type !== 'n').some(x => jour.t?.[x.id] == null);
  if (!dues.length) return { t: 'Bujo', b: "Aucune habitude à rappeler aujourd'hui.", n: 0 };
  if (!reste.length) return { t: 'Tout est coché', b: h >= 21 && vide ? 'Il te reste à remplir ta journée.' : 'Tes habitudes du jour sont faites.', n: 0, calme: true };
  const noms = reste.map(x => x.n).join(', ');
  if (h >= 21) {
    const m = 1440 - h * 60 - n.getMinutes(), t = m > 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + String(m % 60).padStart(2, '0') : '') : m + ' min';
    const serie = x => { let k = 0, d = new Date(n); for (let i = 0; i < 400; i++) { d.setDate(d.getDate() - 1); const q = iso(d); if (q < x.c) break; if (!x.days.includes((d.getDay() + 6) % 7)) continue; if (!s.days[q]?.h?.[x.id]) break; k++; } return k; };
    const top = reste.map(x => [serie(x), x.n]).sort((a, b) => b[0] - a[0])[0];
    return { t: `Plus que ${t} avant minuit`, b: `Il reste : ${noms}.` + (top[0] > 1 ? ` Série de ${top[0]} jours en jeu sur « ${top[1]} ».` : ''), n: reste.length };
  }
  const fait = dues.length - reste.length;
  return { t: fait ? `${fait} sur ${dues.length}, continue` : h < 12 ? `${dues.length} habitude${dues.length > 1 ? 's' : ''} pour aujourd'hui` : 'Rien de coché pour le moment', b: `À faire : ${noms}.`, n: reste.length };
}

self.addEventListener('push', e => e.waitUntil((async () => {
  let m;
  try { m = message(await lire(), new Date()); } catch { m = { t: 'Bujo', b: 'Ouvre ton carnet pour faire le point.', n: 0 }; }
  let test = false; try { test = e.data?.json().test; } catch {}
  if (test) m.t = 'Test réussi : ' + m.t;
  await self.registration.showNotification(m.t, { body: m.b, tag: 'bujo', renotify: !m.calme, silent: !!m.calme, icon: 'icones/icone-192.png' });
  try { await (m.n ? self.navigator.setAppBadge(m.n) : self.navigator.clearAppBadge()); } catch {}
})()));

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const l = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    return l.length ? l[0].focus() : clients.openWindow('./');
  })());
});
