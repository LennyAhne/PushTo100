// The entire shell is replaced only once every local file has loaded.
const base = self.registration.scope
const prefix = "pushto100-shell:" + new URL(base).pathname + ":"
const cacheName = prefix + "__BUILD__"
const urls = __PRECACHE__.map(path => new URL(path, base).href)
const home = new URL("index.html", base).href
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(urls.map(url => new Request(url, {cache:"reload",credentials:"omit"})))
    await self.skipWaiting()
  })())
})
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})
self.addEventListener("fetch", event => {
  const request = event.request
  if (request.method !== "GET") return
  const url = new URL(request.url)
  url.search = ""
  url.hash = ""
  if (!url.href.startsWith(base)) return
  const key = request.mode === "navigate" ? home : url.href
  if (!urls.includes(key)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    const saved = await cache.match(key)
    return saved || fetch(request)
  })())
})
