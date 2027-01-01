// Network first, so updates show at once. The saved copy is only for when there is no connection.
const C="schedule-22",F=["./","index.html","config.js","lang.js","data.js","years.js","map.js","app.js","icon-192.png"];
addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
addEventListener("activate",e=>e.waitUntil(clients.claim()));
addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
