const CACHE = 'norie-v64';
const SHELL = ['./', './index.html', './finance.js', './cloud.js', './push.js', './tasks-clean.js', './manifest.json', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.startsWith('/api/')) return;
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(r => {
        if (r && r.ok) {
          const clone = r.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
        }
        return r;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('./index.html') || caches.match('./')))
  );
});

/* ---------- tiny IndexedDB queue: button taps that still need to reach the server / the app ---------- */
function db() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('norie-push', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('out', { keyPath: 'id' }); r.result.createObjectStore('local', { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idb(store, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const tx = d.transaction(store, 'readwrite'), s = tx.objectStore(store);
    let out; const q = fn(s); if (q) q.onsuccess = () => { out = q.result; };
    tx.oncomplete = () => res(out); tx.onerror = () => rej(tx.error);
  });
}
const put = (store, v) => idb(store, s => s.put(v));
const del = (store, id) => idb(store, s => s.delete(id));
const all = store => idb(store, s => s.getAll());

async function sendAct(a) {
  try {
    const r = await fetch('/api/push?op=act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(a) });
    if (r.ok || r.status === 400 || r.status === 403) { await del('out', a.id); return true; }
  } catch (_) {}
  return false;
}
async function flushOut() { for (const a of await all('out').catch(() => [])) await sendAct(a); }

/* ---------- push ---------- */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { t: 'Norie', b: e.data ? e.data.text() : '' }; }
  const title = d.t || 'Norie';
  const real = d.id && d.id !== '__test' && !String(d.id).startsWith('fin_');
  const opts = {
    body: (d.n > 1 ? 'Reminder #' + d.n + ' · ' : '') + (d.b || ''),
    tag: d.id || 'norie',
    renotify: true,
    requireInteraction: !!real,
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    vibrate: [200, 100, 200],
    data: d,
    actions: real ? [{ action: 'done', title: '✓ Done' }, { action: 'h1', title: '+1 hour' }, { action: 'd1', title: '+1 day' }] : []
  };
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, opts),
    flushOut()
  ]));
});

self.addEventListener('notificationclick', e => {
  const n = e.notification, d = n.data || {}, act = e.action;
  n.close();
  if (act === 'done' || act === 'h1' || act === 'd1') {
    /* handled right here: the app does not open */
    const a = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), u: d.u, t: d.id, s: d.s, k: d.k, a: act, at: Date.now() };
    e.waitUntil((async () => {
      await put('local', a).catch(() => {});
      await put('out', a).catch(() => {});
      const ok = await sendAct(a);
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      list.forEach(c => c.postMessage({ type: 'norie-act', act: a }));
      if (act !== 'done') {
        await self.registration.showNotification(ok ? 'Snoozed ' + (act === 'h1' ? '1 hour' : '1 day') : 'Snoozed — will sync when online', { body: n.title, tag: 'norie-ack', silent: true, icon: 'icon-192.png', badge: 'icon-192.png' });
        setTimeout(() => self.registration.getNotifications({ tag: 'norie-ack' }).then(l => l.forEach(x => x.close())), 4000);
      }
    })());
    return;
  }
  /* tapped the notification itself (iPhone always does this): open Norie on that task with quick buttons */
  const url = d.id && d.id !== '__test' && !String(d.id).startsWith('fin_') ? './?n=' + encodeURIComponent(d.id) + '&s=' + encodeURIComponent(d.s || '') : './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if ('focus' in c) { c.postMessage({ type: 'norie-open', id: d.id, s: d.s }); return c.focus(); }
    }
    return self.clients.openWindow(String(d.id || '').startsWith('fin_') ? './?n=' + encodeURIComponent(d.id) : url);
  }));
});

self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage({ type: 'norie-resub' }))));
});

self.addEventListener('message', e => {
  if (e.data === 'norie-flush') e.waitUntil(flushOut());
});
