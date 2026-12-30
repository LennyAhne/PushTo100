// The entire shell is replaced only once every local file has loaded.
const base = self.registration.scope
const prefix = "pushto100-shell:" + new URL(base).pathname + ":"
const cacheName = prefix + "178f83c3fa03bc37"
const urls = ["index.html","app.js","app.css","apple-touch-icon.png","aurora.webp","crystal.webp","favicon.svg","fire.webp","freeze.webp","geist.woff2","manifest.webmanifest","push-192.png","push-512.png"].map(path => new URL(path, base).href)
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

self.addEventListener("push",event=>{
  const copy={
    daily:"Zeit für deine Liegestütze. Packst du heute dein Tagesziel?",
    streak:"Bleib dran! Schütze heute noch deine Serie.",
    roll:"Der Wochenwurf wartet auf dich. Würfle dein nächstes Ziel!",
    test:"Die Testmitteilung ist angekommen."
  }
  let kinds=[]
  try{kinds=event.data.json().kinds.filter(k=>Object.hasOwn(copy,k))}catch{}
  const body=kinds.map(k=>copy[k]).join(" ")||"Dein Training wartet auf dich."
  event.waitUntil(self.registration.showNotification("PushTo100",{
    body,icon:new URL("push-192.png",base).href,tag:"push100-"+kinds.join("-")
  }))
})
self.addEventListener("notificationclick",event=>{
  event.notification.close()
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true})
    const app=windows.find(w=>w.url.startsWith(base))
    if(app)return app.focus()
    return self.clients.openWindow(base)
  })())
})
