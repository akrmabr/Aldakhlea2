'use strict';
/* =====================================================================
   التشغيل: الإعداد الأول، تسجيل الدخول، التنقل، عرض الصفحات
   ===================================================================== */
const TITLES={dashboard:'لوحة التحكم',students:'إدارة الطلاب',buildings:'المباني والغرف والأسرة',housing:'التسكين والنقل والإخلاء',finance:'الحسابات والمدفوعات',employees:'الموظفون والعاملون',maintenance:'الصيانة','product-requests':'طلبات المنتجات',violations:'المخالفات',visitors:'الزيارات',users:'المستخدمون والصلاحيات',reports:'التقارير والإحصائيات',settings:'الإعدادات والنسخ'};
const PAGES={dashboard:pageDashboard,students:pageStudents,buildings:pageBuildings,housing:pageHousing,finance:pageFinance,employees:pageEmployees,maintenance:pageMaintenance,'product-requests':pageProducts,violations:pageViolations,visitors:pageVisitors,users:pageUsers,reports:pageReports,settings:pageSettings};
const SESSION_KEY='housing_session';
const lsGet=k=>{try{return localStorage.getItem(k);}catch{return null;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v);}catch{}};
const lsDel=k=>{try{localStorage.removeItem(k);}catch{}};

async function loadSettings(){
 const f=await DB.get('settings','facility');if(f?.name)S.facility=f.name;
 const brand=await DB.get('settings','branding');S.branding={logo:brand?.logo||''};setBrandLogo(S.branding.logo||DEFAULT_LOGO_DATA);
 const p=await DB.get('settings','printing');
 S.settings={currency:'جنيه',paper_width:'80mm',receipt_footer:'',...(p||{})};delete S.settings.id;
}
function applyUserUI(){
 $('#facility-name').textContent=S.facility;$('#user-label').textContent=S.user.name;
 $('#brand-name').textContent=S.facility;$$('.brand-logo-img,.login-logo,.boot img').forEach(img=>{img.src=LOGO_DATA;img.alt='شعار '+S.facility;});const bn=$('.brand small');if(bn)bn.textContent=S.facility;const bootName=$('#boot b');if(bootName)bootName.textContent=S.facility;
 $$('.nav').forEach(b=>b.classList.toggle('hidden',!can(S.user,b.dataset.page)));
 $$('.nav-caption').forEach(c=>{let n=c.nextElementSibling,any=false;while(n&&!n.classList.contains('nav-caption')){if(n.classList.contains('nav')&&!n.classList.contains('hidden'))any=true;n=n.nextElementSibling;}c.classList.toggle('hidden',!any);});
}
const authShell=inner=>{document.body.insertAdjacentHTML('beforeend',`<div class="login-wrap" id="auth-screen"><form class="login-card" id="auth-form" autocomplete="on"><img class="login-logo" src="${LOGO_DATA}" alt="شعار ${esc(S.facility)}">${inner}${Cloud.enabled()?'':'<button type="button" class="login-link" id="link-cloud">☁ ربط هذا الجهاز بحساب السحابة (لديّ نظام معدّ مسبقاً)</button>'}<div class="login-foot">إدارة السكن — ${esc(S.facility)}<br>الدعم الفني والبرمجة: <span dir="ltr">${SUPPORT_PHONES.join(' — ')}</span></div></form></div>`);const lc=$('#link-cloud');if(lc)lc.onclick=()=>cloudLinkModal({reloadAfter:true});};

async function boot(){
 $('#clock-label').textContent=new Date().toLocaleDateString('ar',{weekday:'short',year:'numeric',month:'short',day:'numeric'});
 await DB.persistStorage();
 await loadSettings();
 renderCloudBadge();Cloud.start();
 const users=await DB.all('users');
 if(!users.length)return showSetup();
 const sid=lsGet(SESSION_KEY);
 if(sid){const u=users.find(x=>x.id===sid&&x.enabled);if(u){S.user=u;return showApp();}}
 showLogin();
}
function showSetup(){
 $('#boot').classList.add('hidden');
 authShell(`<h2>إعداد النظام لأول مرة</h2><p>أنشئ حساب مدير النظام وبيانات المنشأة</p><div class="field"><label>اسم السكن / المنشأة</label><input id="setup-facility" value="${esc(S.facility)}" required></div><div class="field"><label>اسم المدير</label><input id="setup-name" required></div><div class="field"><label>اسم المستخدم</label><input id="setup-user" dir="ltr" autocomplete="username" required></div><div class="field"><label>كلمة المرور (8 أحرف على الأقل)</label><input id="setup-pass" type="password" autocomplete="new-password" required minlength="8"></div><div class="field"><label>تأكيد كلمة المرور</label><input id="setup-pass2" type="password" autocomplete="new-password" required></div><button class="btn btn-primary btn-block" id="setup-submit" type="submit">إنشاء النظام</button><div class="notice">تُحفظ البيانات محلياً على هذا الجهاز. تذكّر كلمة المرور جيداً وخذ نسخة احتياطية دورية.</div>`);
 $('#auth-form').onsubmit=async e=>{e.preventDefault();
  const name=$('#setup-name').value.trim(),username=$('#setup-user').value.trim(),password=$('#setup-pass').value,fac=$('#setup-facility').value.trim();
  if(!name||!username||!fac)return toast('أكمل جميع البيانات','err');
  if(password.length<8)return toast('كلمة المرور يجب أن تكون 8 أحرف على الأقل','err');
  if(password!==$('#setup-pass2').value)return toast('تأكيد كلمة المرور غير مطابق','err');
  const btn=$('#setup-submit');btn.disabled=true;
  try{const h=await hashPassword(password);const u={id:uid(),name,username,role:'admin',enabled:true,salt:h.salt,password_hash:h.hash,created_at:new Date().toISOString()};
   await DB.batch([['put','users',u],['put','settings',{id:'facility',name:fac}]]);S.facility=fac;S.user=u;lsSet(SESSION_KEY,u.id);$('#auth-screen').remove();showApp();}
  catch(err){toast(err.message||'تعذر إنشاء النظام','err');btn.disabled=false;}};
}
function showLogin(){
 $('#boot').classList.add('hidden');
 authShell(`<h2>تسجيل الدخول</h2><p>${esc(S.facility)}</p><div class="field"><label>اسم المستخدم</label><input id="login-user" dir="ltr" autocomplete="username" required></div><div class="field"><label>كلمة المرور</label><input id="login-pass" type="password" autocomplete="current-password" required></div><button class="btn btn-primary btn-block" id="login-submit" type="submit">دخول النظام</button><div class="notice">إذا نسيت كلمة المرور فتواصل مع مدير النظام. لا توجد كلمة مرور افتراضية.</div>`);
 $('#login-user').focus();
 $('#auth-form').onsubmit=async e=>{e.preventDefault();
  const wait=Lockout.remaining();if(wait)return toast(`تم تجاوز عدد المحاولات — انتظر ${wait} ثانية`,'err');
  const btn=$('#login-submit');btn.disabled=true;
  try{const users=await DB.all('users'),name=$('#login-user').value.trim().toLowerCase(),u=users.find(x=>x.username.toLowerCase()===name&&x.enabled);
   if(!u||!await verifyPassword($('#login-pass').value,u)){Lockout.fail();toast('بيانات الدخول غير صحيحة','err');btn.disabled=false;return;}
   Lockout.reset();S.user=u;lsSet(SESSION_KEY,u.id);$('#auth-screen').remove();showApp();}
  catch(err){toast(err.message||'تعذر تسجيل الدخول','err');btn.disabled=false;}};
}
async function showApp(){
 applyUserUI();$('#boot').classList.add('hidden');$('#app').classList.remove('hidden');
 DB.pruneAudit().catch(()=>{});
 const first=can(S.user,S.page)?S.page:'dashboard';
 navTo(first);
}
function navTo(p){
 if(!can(S.user,p))return toast('لا تملك صلاحية الوصول لهذه الوحدة','err');
 S.page=p;$$('.nav').forEach(b=>b.classList.toggle('active',b.dataset.page===p));$('#page-title').textContent=TITLES[p];closeSidebar();
 $('#view').scrollTop=0;render();
}
const closeSidebar=()=>{$('#sidebar').classList.remove('open');$('#scrim').classList.remove('show');};
let rendering=false,again=false;
async function render(){
 if(!S.user)return;if(rendering){again=true;return;}rendering=true;
 try{do{again=false;const v=$('#view'),top=v.scrollTop,page=S.page;$('#page-title').textContent=TITLES[page];
   try{await PAGES[page](v);}catch(e){console.error(e);v.innerHTML=`<div class="panel error-panel">${esc(e.message||'حدث خطأ')}</div>`;}
   if(page===S.page&&!again)v.scrollTop=top;}while(again);}
 finally{rendering=false;}
}
function userMenu(){
 openModal('حسابي',`<div class="panel" style="box-shadow:none"><b>${esc(S.user.name)}</b><p class="muted">${esc(ROLE_LABELS[S.user.role]||S.user.role)} — <span dir="ltr">${esc(S.user.username)}</span></p></div><div class="head-actions" style="margin-top:12px"><button type="button" class="btn btn-secondary" id="um-pw">تغيير كلمة مروري</button><button type="button" class="btn btn-danger-solid" id="um-out">تسجيل الخروج</button></div>`,null,{hideSave:true,refresh:false,kicker:'الحساب',onOpen:()=>{
  $('#um-pw').onclick=()=>{closeModal();passwordForm(S.user,{ownAccount:true});};
  $('#um-out').onclick=()=>{lsDel(SESSION_KEY);location.reload();};}});
}
$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)navTo(b.dataset.page);});
$('#menu-toggle').onclick=()=>{$('#sidebar').classList.toggle('open');$('#scrim').classList.toggle('show');};
$('#scrim').onclick=closeSidebar;
$('#profile-btn').onclick=userMenu;
window.addEventListener('datachanged',()=>render());
const CLOUD_TXT={off:['gray','☁ غير مرتبط بالسحابة'],idle:['amber','☁ جاهز للمزامنة'],syncing:['amber','☁ جاري المزامنة...'],ok:['','☁ متزامن مع السحابة'],offline:['amber','☁ غير متصل بالإنترنت'],error:['red','☁ تعذرت المزامنة (اضغط)']};
function renderCloudBadge(s=Cloud.status()){
 const [cls,txt]=CLOUD_TXT[s.state]||CLOUD_TXT.off;$('#cloud-dot').className='live-dot '+cls;
 $('#net-label').textContent=txt+(s.pending?` (${s.pending} بانتظار الرفع)`:'');
 $('#cloud-badge').title=s.msg||(s.last?'آخر مزامنة: '+dtStr(s.last):'');
}
window.addEventListener('cloud-status',e=>renderCloudBadge(e.detail));
window.addEventListener('online',()=>renderCloudBadge());window.addEventListener('offline',()=>renderCloudBadge());
$('#cloud-badge').onclick=()=>{if(S.user&&can(S.user,'settings'))navTo('settings');else toast($('#cloud-badge').title||'حالة المزامنة','ok');};
let deferredRender=false;
window.addEventListener('cloud-pulled',async()=>{
 if(!S.user)return;
 await loadSettings();const u=await DB.get('users',S.user.id);
 if(!u||!u.enabled){lsDel(SESSION_KEY);toast('تم تعطيل حسابك أو حذفه من جهاز آخر','err');setTimeout(()=>location.reload(),1500);return;}
 S.user=u;applyUserUI();if(!can(S.user,S.page))S.page='dashboard';
 const a=document.activeElement;
 if(a&&a.closest&&a.closest('#view')&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)){if(!deferredRender){deferredRender=true;a.addEventListener('blur',()=>{deferredRender=false;setTimeout(()=>render(),250);},{once:true});}return;}
 render();
});
async function cloudLinkModal({reloadAfter=false}={}){
 const hasLocal=await DB.hasLocalData();
 openModal('ربط الجهاز بالسحابة',`<p class="muted" style="line-height:1.9">أدخل بريد وكلمة مرور <b>حساب السحابة</b> الذي أنشأته في Supabase. بعد الربط تظهر نفس البيانات على كل هاتف مرتبط، ويستمر التطبيق في العمل دون إنترنت.</p>${field('البريد الإلكتروني','cloud_email',{type:'email',required:true,attrs:'dir="ltr" autocomplete="off"'})}${field('كلمة المرور','cloud_pass',{type:'password',required:true,attrs:'autocomplete="off"'})}${hasLocal?`<label class="daycheck"><input type="checkbox" id="cloud-upload" checked> رفع بيانات هذا الجهاز الحالية إلى السحابة</label>`:'<p class="notice">هذا الجهاز لا يحتوي بيانات — سيتم تنزيل بيانات السحابة إليه.</p>'}`,
 async()=>{await Cloud.link(fv('cloud_email'),$('#modal-form').elements.cloud_pass.value,{upload:hasLocal?$('#cloud-upload').checked:false});},
 {saveText:'ربط ومزامنة',refresh:false,successMsg:'تم ربط الجهاز بالسحابة',after:async()=>{await loadSettings();if(reloadAfter||!S.user)location.reload();else{renderCloudBadge();render();}}});
}
window.addEventListener('unhandledrejection',e=>{console.error(e.reason);toast(e.reason?.message||'حدث خطأ غير متوقع','err');});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSidebar();});

boot().catch(e=>{console.error(e);$('#boot').innerHTML=`<img src="./assets/fund-logo.jpg" alt=""><b>تعذر تشغيل التطبيق</b><span style="max-width:420px;text-align:center;line-height:1.8">${esc(e.message||e)}</span>`;});
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
