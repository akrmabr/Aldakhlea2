/* Service Worker: تخزين ملفات التطبيق للعمل دون إنترنت. غيّر رقم الإصدار عند أي تحديث. */
const CACHE='housing-app-v2.0.3';
const CORE=['./','./index.html','./manifest.webmanifest','./css/app.css','./js/logo.js','./js/util.js','./js/db.js','./js/cloud-config.js','./js/sync.js','./js/security.js','./js/printing.js','./js/pages-core.js','./js/pages-finance.js','./js/pages-staff.js','./js/pages-admin.js','./js/main.js','./assets/fund-logo.jpg','./assets/icon-192.png','./assets/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 /* الشبكة أولاً مع الرجوع للنسخة المخزنة: يحصل المستخدم على آخر تحديث عند توفر الإنترنت ويعمل دونه */
 e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(r,cp));}return res;}).catch(()=>caches.match(r,{ignoreSearch:true}).then(c=>c||caches.match('./index.html'))));
});
