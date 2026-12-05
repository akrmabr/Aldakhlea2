'use strict';
/* قاعدة البيانات المحلية (IndexedDB) — نفس الاسم والإصدار السابق للحفاظ على البيانات الحالية */
const DB_NAME='housing_manager_v2',DB_VER=6;
const STORES=['students','buildings','rooms','beds','allocations','invoices','payments','expenses','maintenance','violations','visitors','users','employees','workgroups','product_requests','audit','settings'];
/* مخازن لا تُزامَن مع السحابة: السجل المحلي، والعدّادات، وبيانات الجهاز */
const NO_SYNC_SETTINGS=new Set(['counters','meta','sync']);
const isSyncable=(store,id)=>store!=='audit'&&store!=='outbox'&&!(store==='settings'&&NO_SYNC_SETTINGS.has(id));
const cloudOn=()=>{try{return localStorage.getItem('housing_cloud_on')==='1';}catch{return false;}};
const deviceCode=()=>{try{let c=localStorage.getItem('housing_device');if(!c){c=Math.random().toString(36).slice(2,5).toUpperCase().padEnd(3,'X');localStorage.setItem('housing_device',c);}return c;}catch{return 'DEV';}};
const DB=(()=>{
 let opening=null;
 function open(){
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   if(!window.indexedDB){reject(new Error('هذا المتصفح لا يدعم التخزين المحلي (IndexedDB). استخدم Chrome أو Edge حديث، وتجنب وضع التصفح الخفي.'));return;}
   const r=indexedDB.open(DB_NAME,DB_VER);
   r.onupgradeneeded=()=>{const d=r.result;for(const s of STORES)if(!d.objectStoreNames.contains(s))d.createObjectStore(s,{keyPath:'id'});if(!d.objectStoreNames.contains('outbox'))d.createObjectStore('outbox',{keyPath:'k'});for(const old of ['queue','conflicts'])if(d.objectStoreNames.contains(old))d.deleteObjectStore(old);};
   r.onsuccess=()=>{const d=r.result;d.onversionchange=()=>{d.close();opening=null;};resolve(d);};
   r.onerror=()=>{opening=null;reject(r.error||new Error('تعذر فتح قاعدة البيانات'));};
   r.onblocked=()=>{opening=null;reject(new Error('أغلق بقية نوافذ التطبيق المفتوحة ثم أعد المحاولة'));};
  });
  return opening;
 }
 const req=(store,mode,fn)=>open().then(d=>new Promise((ok,no)=>{const tx=d.transaction(store,mode);let out;const r=fn(tx.objectStore(store));if(r)r.onsuccess=()=>{out=r.result;};tx.oncomplete=()=>ok(out);tx.onerror=tx.onabort=()=>no(tx.error||new Error('فشل قراءة البيانات'));}));
 /* كل الكتابات تمر من هنا: معاملة واحدة تحفظ البيانات وتسجل التغيير في صندوق المزامنة (outbox) إن كانت السحابة مفعلة */
 const write=(ops,noSync=false)=>open().then(d=>new Promise((ok,no)=>{
  if(!ops.length)return ok();
  const track=!noSync&&cloudOn(),names=new Set(ops.map(o=>o[1]));if(track)names.add('outbox');
  const tx=d.transaction([...names],'readwrite'),ob=track?tx.objectStore('outbox'):null,now=Date.now();
  for(const [k,s,v] of ops){const st=tx.objectStore(s),id=k==='put'?v.id:v;if(k==='put')st.put(v);else st.delete(v);if(track&&isSyncable(s,id))ob.put({k:s+'|'+id,store:s,id,op:k,data:k==='put'?v:null,ts:now});}
  tx.oncomplete=()=>{ok();if(track)window.dispatchEvent(new Event('outbox-changed'));};
  tx.onerror=tx.onabort=()=>no(tx.error||new Error('فشل حفظ البيانات (قد تكون مساحة التخزين ممتلئة) ولم يتم حفظ أي تغيير'));
 }));
 return {
  all:s=>req(s,'readonly',st=>st.getAll()).then(x=>x||[]),
  get:(s,id)=>req(s,'readonly',st=>st.get(id)),
  save:(s,o)=>write([['put',s,o]]).then(()=>o),
  del:(s,id)=>write([['del',s,id]]),
  async clear(s){const rows=await this.all(s);for(let i=0;i<rows.length;i+=500)await write(rows.slice(i,i+500).map(r=>['del',s,r.id]));},
  /* عدة عمليات في معاملة واحدة: إما تنجح كلها أو تفشل كلها */
  batch:ops=>write(ops),
  /* واجهة المزامنة */
  applyRemote:ops=>write(ops,true),
  outboxAll:()=>req('outbox','readonly',st=>st.getAll()).then(x=>x||[]),
  outboxClear:()=>req('outbox','readwrite',st=>{st.clear();}),
  outboxCount:()=>req('outbox','readonly',st=>st.count()),
  async outboxRemove(items){const d=await open();return new Promise((ok,no)=>{const tx=d.transaction('outbox','readwrite'),st=tx.objectStore('outbox');for(const it of items){const r=st.get(it.k);r.onsuccess=()=>{if(r.result&&r.result.ts===it.ts)st.delete(it.k);};}tx.oncomplete=()=>ok();tx.onerror=tx.onabort=()=>no(tx.error);});},
  /* عند ربط جهاز يحمل بيانات: ضع كل السجلات الحالية في صندوق الرفع */
  async enqueueAll(){let n=0;for(const s of STORES){if(s==='audit')continue;const rows=(await this.all(s)).filter(r=>isSyncable(s,r.id));for(let i=0;i<rows.length;i+=300){const d=await open();await new Promise((ok,no)=>{const tx=d.transaction('outbox','readwrite'),ob=tx.objectStore('outbox'),ts=Date.now();rows.slice(i,i+300).forEach(r=>ob.put({k:s+'|'+r.id,store:s,id:r.id,op:'put',data:r,ts}));tx.oncomplete=ok;tx.onerror=tx.onabort=()=>no(tx.error);});}n+=rows.length;}return n;},
  async hasLocalData(){for(const s of ['students','buildings','employees','payments','invoices'])if((await this.all(s)).length)return true;return false;},
  /* ترقيم تسلسلي للإيصالات والفواتير: يحمل رمز الجهاز لمنع تكرار الرقم بين هاتفين يعملان معاً */
  nextNumber:(key,prefix,width=4)=>open().then(d=>new Promise((ok,no)=>{const tx=d.transaction('settings','readwrite'),st=tx.objectStore('settings'),r=st.get('counters');let n=0;r.onsuccess=()=>{const c=r.result||{id:'counters'};c[key]=(c[key]||0)+1;n=c[key];st.put(c);};tx.oncomplete=()=>ok(prefix+deviceCode()+'-'+String(n).padStart(width,'0'));tx.onerror=tx.onabort=()=>no(tx.error);})),
 async exportAll(){const data={app:'student-housing-manager',version:DB_VER,app_version:APP_VERSION,exported_at:new Date().toISOString()};for(const s of STORES){const rows=await this.all(s);data[s]=s==='settings'?rows.filter(r=>isSyncable('settings',r.id)):rows;}return data;},
  async importAll(data){
   if(!data||data.app!=='student-housing-manager')throw new Error('ملف النسخة الاحتياطية غير معروف');
   let n=0;
   for(const s of STORES){if(!Array.isArray(data[s]))continue;const rows=data[s].filter(r=>r&&typeof r==='object'&&r.id&&(s!=='settings'||isSyncable('settings',r.id)));for(let i=0;i<rows.length;i+=400){await this.batch(rows.slice(i,i+400).map(r=>['put',s,r]));}n+=rows.length;}
   return n;
  },
  async clearOperational(){const keep=new Set(['users','settings']);for(const s of STORES)if(!keep.has(s))await this.clear(s);await this.del('settings','counters');},
  async audit(user,action,table,record,details={}){try{await this.save('audit',{id:uid(),user_id:user?.id||null,user_name:user?.name||'النظام',action,table,record_id:record?.id||null,details,at:new Date().toISOString()});}catch(e){console.warn('audit',e);}},
  async pruneAudit(max=4000){const a=await this.all('audit');if(a.length<=max)return;a.sort((x,y)=>String(x.at).localeCompare(String(y.at)));await this.batch(a.slice(0,a.length-max).map(r=>['del','audit',r.id]));},
  async persistStorage(){try{return await navigator.storage?.persist?.()||false;}catch{return false;}},
  async estimate(){try{return await navigator.storage?.estimate?.()||null;}catch{return null;}}
 };
})();
