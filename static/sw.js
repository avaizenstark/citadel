/* Keeps a copy of the app's own files so it opens without internet. build.js fills in the version and the list.
   It never sees or stores what is typed in the app: that stays in the page's own storage. */
var NAME = "citadel-files-%VERSION%", FILES = %FILES%;
self.addEventListener("install", function (e) { e.waitUntil(caches.open(NAME).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) { e.waitUntil(caches.keys().then(function (L) { return Promise.all(L.filter(function (n) { return n.indexOf("citadel-files-") === 0 && n !== NAME; }).map(function (n) { return caches.delete(n); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(function (c) { return c.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true }); }).then(function (r) { return r || fetch(e.request); }));
});
