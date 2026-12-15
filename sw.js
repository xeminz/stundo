// Service Worker: Offline-Start, Updates nur auf Knopfdruck, Push-Mitteilungen und Klicks darauf.
//
// Neue Version veröffentlichen: VERSION hier erhöhen und einen Eintrag oben in app/changelog.json ergänzen.
// Die App lädt die neue Version dann im Hintergrund und zeigt einen Update-Knopf mit „Was ist neu“.
// Erst wenn man darauf tippt, wird gewechselt. Vorher läuft die bisherige Version unverändert weiter.
const VERSION = "1.3.0";
importScripts("app/config.js"); // setzt self.SP_CONFIG
const CACHE = `stundo-${VERSION}`;
const SHELL = ["./app/", "./app/app.js", "./app/timetable.js", "./app/config.js", "./app/motion.css", "./app/motion.js", "./manifest.webmanifest",
  "./fonts/inter-normal-latin-7.woff2", "./fonts/inter-normal-latin-ext-6.woff2",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/favicon-32.png", "./icons/badge-96.png"];

self.addEventListener("install", (e) => {
  // Kein skipWaiting: die neue Version wartet, bis der Nutzer auf „Aktualisieren“ tippt.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  // Nur eigene alte Caches löschen: Andere Apps auf xeminz.github.io (z. B. ClipCards) teilen sich
  // denselben Browser-Speicher, deren Offline-Daten dürfen nicht angerührt werden.
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("stundo-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (e.data?.type === "VERSION") e.ports[0]?.postMessage({ version: VERSION });
});

// Die App selbst (app/, Schriften, Symbole) kommt aus dem Cache der installierten Version, damit sich nichts
// ungefragt ändert. Website, rechtliche Seiten, Widget-Skript und changelog.json kommen immer frisch aus dem Netz.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope).pathname;
  const rel = url.pathname.slice(scope.length);
  const pinned = (rel.startsWith("app/") && rel !== "app/changelog.json") || rel.startsWith("fonts/") || rel.startsWith("icons/") || rel === "manifest.webmanifest";
  if (pinned) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    })());
  } else {
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
  }
});

self.addEventListener("push", (e) => {
  let m = {};
  try { m = e.data.json(); } catch { m = { title: "Stundo", body: e.data?.text() || "" }; }
  if (typeof m.badge === "number" && self.navigator.setAppBadge) (m.badge ? self.navigator.setAppBadge(m.badge) : self.navigator.clearAppBadge()).catch(() => {});
  e.waitUntil(self.registration.showNotification(m.title || "Stundo", {
    body: m.body || "",
    tag: m.tag,
    renotify: !!m.tag,
    icon: "icons/icon-192.png",
    badge: "icons/badge-96.png",
    actions: m.actions || [], // Android/Windows zeigen Knöpfe, iPhone ignoriert sie
    data: { url: m.url || "./app/", code: m.code, date: m.date },
  }));
});

async function openApp(url) {
  const target = new URL(url, self.registration.scope).href;
  const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  for (const w of wins) {
    if (w.url.startsWith(self.registration.scope)) {
      await w.focus();
      w.postMessage({ type: "open", url: target });
      return;
    }
  }
  await self.clients.openWindow(target);
}

self.addEventListener("notificationclick", (e) => {
  const n = e.notification;
  const { url, code, date } = n.data || {};
  n.close();
  if (e.action === "none" && code && date) {
    // "Keine HÜ" direkt aus der Mitteilung: ohne die App zu öffnen beim Server eintragen
    e.waitUntil((async () => {
      const base = self.SP_CONFIG?.api;
      if (!base) return openApp("./app/?a=none");
      const res = await fetch(`${base.replace(/\/$/, "")}/api/sync`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, records: { [`day:${date}`]: { id: `day:${date}`, type: "day", date, status: "none", u: Date.now() } } }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`); // sonst wäre "Keine HÜ" stillschweigend verloren
      (await self.clients.matchAll({ type: "window" })).forEach((c) => c.postMessage({ type: "synced" }));
    })().catch(() => openApp("./app/?a=none")));
    return;
  }
  if (e.action === "add") return e.waitUntil(openApp("./app/?a=hue"));
  e.waitUntil(openApp(url || "./app/"));
});
