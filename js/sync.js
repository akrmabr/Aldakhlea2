'use strict';
/* =====================================================================
   المزامنة السحابية مع Supabase (بدون مكتبات خارجية — تعمل بـ fetch فقط)
   - الحفظ المحلي أولاً (يعمل دون إنترنت) ثم يُرفع كل تغيير للسحابة عند توفر الاتصال.
   - كل جهاز يسحب تغييرات الأجهزة الأخرى تلقائياً كل ~20 ثانية وعند العودة للتطبيق.
   - الحذف يُزامَن كذلك (Soft delete)، وعند تعارض تعديلين لنفس السجل يفوز الأحدث وصولاً للسحابة.
   ===================================================================== */
const Cloud=(()=>{
 const AUTH_KEY='housing_cloud_auth';
 const OVERLAP_MS=15000,PAGE=1000,CHUNK=100;
 const ls={get:k=>{try{return localStorage.getItem(k);}catch{return null;}},set:(k,v)=>{try{localStorage.setItem(k,v);}catch{}},del:k=>{try{localStorage.removeItem(k);}catch{}}};
 const st={state:cloudOn()?'idle':'off',msg:'',last:null,pending:0};
 let busy=false,timer=null,debounceT=null,retryT=null,fails=0,started=false,applied=new Map();
 const emit=()=>window.dispatchEvent(new CustomEvent('cloud-status',{detail:{...st}}));
 const set=(state,msg='')=>{st.state=state;st.msg=msg;emit();};
 const loadAuth=()=>{try{return JSON.parse(ls.get(AUTH_KEY));}catch{return null;}};
 const saveAuth=j=>{const a={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:Math.floor(Date.now()/1000)+(Number(j.expires_in)||3600),email:j.user?.email||loadAuth()?.email||''};ls.set(AUTH_KEY,JSON.stringify(a));return a;};
 const arErr=(r,j)=>{
  const m=String(j?.error_description||j?.msg||j?.message||j?.error||'').toLowerCase();
  if(r.status===400&&(m.includes('invalid')||m.includes('credentials')))return 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
  if(m.includes('email not confirmed'))return 'لم يتم تأكيد البريد — فعّل الحساب (Auto Confirm) من لوحة Supabase';
  if(r.status===401)return 'انتهت صلاحية الدخول للسحابة — أعد ربط الجهاز';
  if(r.status===403||j?.code==='42501')return 'هذا الحساب غير مصرّح له بالوصول لبيانات السكن — نفّذ الخطوة 3 من ملف الإعداد (تفعيل الحساب)';
  if(r.status===404||j?.code==='PGRST205'||j?.code==='42P01')return 'جدول records غير موجود في Supabase — نفّذ ملف setup.sql أولاً';
  if(r.status===429)return 'محاولات كثيرة — انتظر قليلاً ثم أعد المحاولة';
  return j?.message||j?.msg||j?.error_description||('خطأ من السحابة ('+r.status+')');
 };
 async function authCall(path,body){
  let r;try{r=await fetch(CLOUD.url+path,{method:'POST',headers:{apikey:CLOUD.key,'Content-Type':'application/json'},body:JSON.stringify(body)});}catch{throw new Error('تعذر الاتصال بالإنترنت');}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(arErr(r,j));return j;
 }
 async function token(){
  const a=loadAuth();if(!a)throw new Error('الجهاز غير مرتبط بحساب السحابة');
  if(Date.now()/1000<a.expires_at-60)return a.access_token;
  const j=await authCall('/auth/v1/token?grant_type=refresh_token',{refresh_token:a.refresh_token});return saveAuth(j).access_token;
 }
 async function api(method,path,{body,headers={}}={}){
  const tok=await token();let r;
  try{r=await fetch(CLOUD.url+'/rest/v1/'+path,{method,headers:{apikey:CLOUD.key,Authorization:'Bearer '+tok,'Content-Type':'application/json',...headers},body:body?JSON.stringify(body):undefined});}catch{throw new Error('تعذر الاتصال بالإنترنت');}
  if(!r.ok){const j=await r.json().catch(()=>({}));const e=new Error(arErr(r,j));e.status=r.status;throw e;}
  return r.status===204?null:r.json().catch(()=>null);
 }
 /* ---------- رفع التغييرات المحلية ---------- */
 async function push(){
  const items=await DB.outboxAll();if(!items.length)return 0;let n=0;
  items.sort((a,b)=>a.ts-b.ts);
  for(let i=0;i<items.length;i+=CHUNK){
   const chunk=items.slice(i,i+CHUNK);
   await api('POST',`${CLOUD.table}?on_conflict=store,id`,{headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:chunk.map(x=>({store:x.store,id:String(x.id),data:x.op==='put'?x.data:{},deleted:x.op==='del'}))});
   await DB.outboxRemove(chunk);n+=chunk.length;
  }
  return n;
 }
 /* ---------- سحب تغييرات الأجهزة الأخرى ---------- */
 async function pull(){
  const meta=(await DB.get('settings','sync'))||{id:'sync'};
  const base=meta.cursor?new Date(new Date(meta.cursor).getTime()-OVERLAP_MS).toISOString():'1970-01-01T00:00:00.000Z';
  let offset=0,changed=0,maxTs=meta.cursor?new Date(meta.cursor).getTime():0,settingsChanged=false;
  const pending=new Set((await DB.outboxAll()).map(x=>x.k));
  for(;;){
   const rows=await api('GET',`${CLOUD.table}?select=store,id,data,deleted,updated_at&updated_at=gt.${encodeURIComponent(base)}&order=updated_at.asc,store.asc,id.asc&limit=${PAGE}&offset=${offset}`);
   if(!rows||!rows.length)break;
   const ops=[];
   for(const r of rows){
    const t=new Date(r.updated_at).getTime();if(t>maxTs)maxTs=t;
    const key=r.store+'|'+r.id;
    if(!STORES.includes(r.store)||!isSyncable(r.store,r.id))continue;
    if(pending.has(key))continue;                       /* لدينا تعديل محلي أحدث لم يُرفع بعد */
    if(applied.get(key)===r.updated_at)continue;        /* طُبّق سابقاً ضمن نافذة التداخل */
    applied.set(key,r.updated_at);
    if(r.deleted)ops.push(['del',r.store,r.id]);else if(r.data&&r.data.id)ops.push(['put',r.store,r.data]);
    if(r.store==='settings'||r.store==='users')settingsChanged=true;
   }
   if(ops.length){await DB.applyRemote(ops);changed+=ops.length;}
   if(rows.length<PAGE)break;offset+=PAGE;
  }
  if(applied.size>5000)applied=new Map([...applied].slice(-2000));
  if(maxTs)await DB.save('settings',{...meta,cursor:new Date(maxTs).toISOString()});
  return {changed,settingsChanged};
 }
 /* ---------- دورة المزامنة ---------- */
 async function sync({manual=false,rethrow=false}={}){
  if(!cloudOn()||busy)return;
  if(!navigator.onLine){st.pending=await DB.outboxCount();set('offline','لا يوجد اتصال — التغييرات محفوظة محلياً وسترفع تلقائياً');if(rethrow)throw new Error('تعذر الاتصال بالإنترنت');return;}
  busy=true;set('syncing','جاري المزامنة...');
  try{
   await push();
   const r=await pull();
   st.pending=await DB.outboxCount();st.last=new Date().toISOString();fails=0;clearTimeout(retryT);set('ok');
   if(r.changed)window.dispatchEvent(new CustomEvent('cloud-pulled',{detail:r}));
   if(manual)toast(r.changed?`تمت المزامنة — وصل ${r.changed} تحديث`:'تمت المزامنة — لا توجد تحديثات جديدة');
  }catch(e){
   console.warn('sync',e);st.pending=await DB.outboxCount().catch(()=>0);
   set(e.status===401||e.status===403?'error':(navigator.onLine?'error':'offline'),e.message||'فشلت المزامنة');
   if(manual)toast(e.message||'فشلت المزامنة','err');
   if(!rethrow&&e.status!==401&&e.status!==403){fails++;clearTimeout(retryT);retryT=setTimeout(()=>sync(),Math.min(60000,3000*2**Math.min(fails,4)));}
   if(rethrow)throw e;
  }finally{busy=false;}
 }
 function start({initial=true}={}){
  if(started||!cloudOn())return;started=true;
  clearInterval(timer);timer=setInterval(()=>{if(!document.hidden)sync();},CLOUD.intervalMs);
  window.addEventListener('online',()=>sync());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync();});
  window.addEventListener('outbox-changed',()=>{clearTimeout(debounceT);debounceT=setTimeout(()=>sync(),1200);DB.outboxCount().then(n=>{st.pending=n;emit();});});
  if(initial)sync();
 }
 /* ---------- الربط والفصل ---------- */
 async function link(email,password,{upload=true}={}){
  set('syncing','جاري تسجيل الدخول للسحابة...');
  try{
   const j=await authCall('/auth/v1/token?grant_type=password',{email:String(email).trim(),password});saveAuth(j);
   ls.set('housing_cloud_on','1');
   /* اختبار صلاحية الكتابة قبل المتابعة (يفشل برسالة واضحة إن لم يُنفَّذ ملف setup.sql أو لم يُفعَّل الحساب) */
   await api('POST',`${CLOUD.table}?on_conflict=store,id`,{headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:[{store:'_probe',id:deviceCode(),data:{at:new Date().toISOString()},deleted:false}]});
   if(upload)await DB.enqueueAll();
   started=false;start({initial:false});
   await sync({rethrow:true});
   return true;
  }catch(e){ls.del('housing_cloud_on');ls.del(AUTH_KEY);set('off',e.message);throw e;}
 }
 async function unlink(){clearInterval(timer);started=false;ls.del('housing_cloud_on');ls.del(AUTH_KEY);applied=new Map();await DB.del('settings','sync');await DB.outboxClear().catch(()=>{});set('off');}
 return {status:()=>({...st}),enabled:cloudOn,email:()=>loadAuth()?.email||'',sync,start,link,unlink,pendingCount:()=>DB.outboxCount()};
})();
