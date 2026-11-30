/* Service worker de Alertas APD: cache de la app + notificaciones push */
const VERSION = "apd-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "config.js", "manifest.webmanifest",
  "icons/favicon.svg", "icons/icon-192.png", "icons/badge-72.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/data/")) {
    // datos: siempre de la red; si no hay conexion, lo ultimo guardado
    e.respondWith(fetch(e.request).then((r) => {
      const copia = r.clone();
      caches.open(VERSION).then((c) => c.put(url.pathname, copia));
      return r;
    }).catch(() => caches.match(url.pathname)));
    return;
  }
  // app: red primero (para tomar actualizaciones), cache si no hay conexion
  e.respondWith(fetch(e.request).then((r) => {
    const copia = r.clone();
    caches.open(VERSION).then((c) => c.put(e.request, copia));
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Alertas APD", body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Alertas APD", {
    body: d.body || "Hay ofertas nuevas para vos",
    icon: "icons/icon-192.png",
    badge: "icons/badge-72.png",
    tag: d.tag || "apd",
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: d.url || "./" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) {
      if (c.url.startsWith(self.registration.scope)) {
        c.postMessage({ tipo: "abrir", url });
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  }));
});
