/* Keeps the app and the recorded Japanese and English clips on the phone so it opens offline.
   The long listening tracks are streamed straight from the network (they need byte-range requests). */
const VER='kuchi-c44b0c57b0',SHELL=["./", "index.html", "deck.js", "web-shim.js", "data.js", "ja-index.js", "track-index.js", "en-index.js", "manifest.webmanifest"];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(VER).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).catch(()=>{}))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('kuchi-')&&k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||r.headers.has('range')||/\/track\d+\.mp4$/.test(u.pathname))return;
  const font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(u.origin!==location.origin&&!font)return;
  const put=res=>{if(res&&(res.ok||res.type==='opaque')){const cp=res.clone();caches.open(VER).then(c=>c.put(r,cp))}return res};
  if(r.mode==='navigate'){e.respondWith(fetch(r).then(put).catch(()=>caches.match(r).then(m=>m||caches.match('./'))));return}
  /* audio never changes once made: serve the saved copy. Everything else: newest first, saved copy when offline */
  if(font||/\.mp4$/.test(u.pathname)){e.respondWith(caches.match(r).then(m=>m||fetch(r).then(put)));return}
  e.respondWith(fetch(r).then(put).catch(()=>caches.match(r)))});
