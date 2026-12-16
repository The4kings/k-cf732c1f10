/* Kharcha offline cache. Caches only the app's own files; never your data. */
const VERSION="kharcha-v1";
const FILES=["./","index.html","app.css","icons.js","logic.js","core.js","app.js","manifest.webmanifest",
"vendor/jspdf.umd.min.js","vendor/jspdf.plugin.autotable.min.js","fonts/inter.woff2","fonts/sora.woff2",
"img/icon-192.png","img/icon-512.png","img/apple-touch-icon.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{
    if(res.ok&&res.type==="basic"){const cp=res.clone();caches.open(VERSION).then(c=>c.put(e.request,cp))}return res;
  }).catch(()=>caches.match("index.html"))));
});
