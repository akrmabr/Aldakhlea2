'use strict';
/* =====================================================================
   الوحدات الأساسية: لوحة التحكم — الطلاب — المباني والغرف — التسكين
   ===================================================================== */
const load=async(...names)=>{const r=await Promise.all(names.map(n=>DB.all(n)));const o={};names.forEach((n,i)=>o[n]=r[i]);return o;};
const audit=(action,store,rec,details)=>DB.audit(S.user,action,store,rec,details);
async function persist(store,obj,action='إضافة'){await DB.save(store,obj);await audit(action,store,obj);return obj;}
const filt=page=>S.filters[page]||(S.filters[page]={});
const activeAllocs=a=>a.filter(x=>x.status==='active');
const paidFor=(invId,payments)=>sum(payments.filter(p=>p.invoice_id===invId),p=>p.amount);
function invoiceInfo(inv,payments){const paid=paidFor(inv.id,payments),rest=Math.max(0,Number(inv.amount)-paid);let st='unpaid';if(inv.status==='paid'||rest<=0)st='paid';else if(paid>0)st='partial';return {paid,rest:st==='paid'?0:rest,status:st};}
const INV_LABEL={unpaid:'غير مدفوعة',partial:'مدفوعة جزئياً',paid:'مدفوعة'};
const INV_TONE={unpaid:'bad',partial:'warn',paid:''};
const hasPerm=p=>can(S.user,p);
const countLine=(n,total)=>`<div class="count-line">عدد النتائج: <b>${n}</b>${total!=null&&total!==n?` من أصل ${total}`:''}</div>`;
async function confirmDelete(store,id,msg='هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذه العملية.'){if(!await askConfirm(msg,{ok:'نعم، احذف'}))return false;const row=await DB.get(store,id);await DB.del(store,id);await audit('حذف',store,row||{id});toast('تم الحذف');window.dispatchEvent(new Event('datachanged'));return true;}

/* ------------------------------ لوحة التحكم ------------------------------ */
async function pageDashboard(v){
 const D=await load('students','beds','allocations','payments','invoices','maintenance','employees','product_requests','violations','visitors');
 const meta=await DB.get('settings','meta');
 const resident=activeAllocs(D.allocations).length,cap=D.beds.length,free=Math.max(0,cap-resident);
 const month=today().slice(0,7);
 const income=sum(D.payments.filter(p=>String(p.date||'').startsWith(month)),p=>p.amount);
 const outstanding=sum(D.invoices,i=>invoiceInfo(i,D.payments).rest);
 const openM=D.maintenance.filter(m=>m.status!=='مكتمل'),urgent=openM.filter(m=>m.priority==='طارئة').length;
 const pendingP=D.product_requests.filter(p=>['جديد','قيد المراجعة'].includes(p.status)).length;
 const activeStaff=D.employees.filter(e=>e.active!==false),onDuty=activeStaff.filter(e=>(e.work_days||[]).includes(todayKey()));
 const activeStudents=D.students.filter(s=>(s.status||'نشط')==='نشط').length;
 const hasData=D.students.length+D.payments.length+D.employees.length>0;
 const lastBk=meta?.last_backup?new Date(meta.last_backup):null,daysSince=lastBk?Math.floor((Date.now()-lastBk)/864e5):null;
 const alerts=[];
 if(hasData&&(daysSince==null||daysSince>=7)&&hasPerm('settings'))alerts.push(`<div class="alert warn">⚠ ${daysSince==null?'لم يتم أخذ أي نسخة احتياطية بعد':`آخر نسخة احتياطية منذ ${daysSince} يوماً`} — بياناتك محفوظة على هذا الجهاز فقط. <button class="btn btn-sm btn-primary" data-go="settings">أخذ نسخة احتياطية الآن</button></div>`);
 if(urgent&&hasPerm('maintenance'))alerts.push(`<div class="alert bad">🔧 يوجد ${urgent} بلاغ صيانة طارئ مفتوح. <button class="btn btn-sm btn-secondary" data-go="maintenance">عرض البلاغات</button></div>`);
 if(cap&&free===0)alerts.push(`<div class="alert warn">🏠 جميع الأسرة مشغولة حالياً.</div>`);
 const cards=[stat('الطلاب النشطون',activeStudents,`${D.students.length} ملفاً مسجلاً`,'♙'),stat('المقيمون حالياً',resident,`من ${cap} سريراً — شاغر ${free}`,'⌂','teal')];
 if(hasPerm('finance'))cards.push(stat('تحصيل هذا الشهر',fmt(income)+' '+esc(S.settings.currency||''),'مدفوعات الشهر الحالي','▣'),stat('مستحقات غير مسددة',fmt(outstanding),'من الفواتير المفتوحة','◈',outstanding>0?'warn':''));
 if(hasPerm('maintenance'))cards.push(stat('صيانة مفتوحة',openM.length,urgent?`${urgent} طارئ`:'لا طوارئ','⚒',urgent?'bad':''),stat('طلبات منتجات معلقة',pendingP,'بانتظار القرار','▤'));
 if(hasPerm('employees'))cards.push(stat('العاملون النشطون',activeStaff.length,`${onDuty.length} على رأس العمل اليوم`,'♧'));
 const quick=[['students','＋ تسجيل طالب','ملف جديد'],['housing','⌂ تسكين طالب','تخصيص سرير'],['finance','▣ تسجيل دفعة','إصدار إيصال'],['maintenance','⚒ بلاغ صيانة','عطل جديد'],['product-requests','▤ طلب منتج','توريد احتياجات'],['employees','♧ العاملون','الدوام والأيام']].filter(([p])=>hasPerm(p));
 v.innerHTML=pageHead('نظرة عامة',`${esc(S.facility)} — ${new Date().toLocaleDateString('ar',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}`)+alerts.join('')+`<div class="stats">${cards.join('')}</div><div class="grid-2"><div class="panel"><h3>الوصول السريع</h3><div class="quick-grid">${quick.map(([p,t,s])=>`<button class="tile" data-go="${p}"><b>${t}</b><small>${s}</small></button>`).join('')}</div></div><div class="panel"><h3>نسبة الإشغال</h3><div class="occ-num">${cap?Math.round(resident/cap*100):0}%</div><div class="bar"><span style="width:${cap?Math.min(100,resident/cap*100):0}%"></span></div><p class="muted">${resident} مقيم من أصل ${cap} سريراً</p>${hasPerm('employees')?`<h3 style="margin-top:16px">على رأس العمل اليوم (${DAY_LABEL[todayKey()]})</h3><div class="chips">${onDuty.length?onDuty.slice(0,12).map(e=>`<span class="chip">${esc(e.name)}</span>`).join('')+(onDuty.length>12?`<span class="chip gray">+${onDuty.length-12}</span>`:''):'<span class="muted">لا يوجد عاملون مجدولون اليوم</span>'}</div>`:''}</div></div>`+contactPanel('الدعم الفني والبرمجة','للاستفسار أو الإبلاغ عن أي مشكلة في النظام تواصل على الأرقام التالية:');
 v.onclick=e=>{const b=e.target.closest('[data-go]');if(b)navTo(b.dataset.go);};
}

/* -------------------------------- الطلاب -------------------------------- */
const STUDENT_STATUS=['نشط','موقوف','متخرج','منسحب'];
const STUDENT_TONE={'نشط':'','موقوف':'warn','متخرج':'gray','منسحب':'bad'};
async function pageStudents(v){
 requirePermission(S.user,'students');
 const D=await load('students','allocations','rooms','buildings');
 const F=filt('students');F.q??='';F.status??='';
 const rooms=byId(D.rooms),blds=byId(D.buildings),res=new Map(activeAllocs(D.allocations).map(a=>[a.student_id,a]));
 const place=id=>{const a=res.get(id);if(!a)return '<span class="muted">غير مسكّن</span>';const r=rooms.get(a.room_id);return esc(`${blds.get(r?.building_id)?.name||''} / غرفة ${r?.room_no||'؟'} / سرير ${a.bed_no||'؟'}`);};
 const list=()=>D.students.filter(s=>(!F.status||(s.status||'نشط')===F.status)&&matchQuery(F.q,[s.name,s.student_no,s.national_id,s.phone,s.faculty,s.guardian_name,s.guardian_phone])).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
 v.innerHTML=pageHead('ملفات الطلاب','تسجيل وتحديث بيانات الطلاب المقيمين',`<button class="btn btn-primary" data-act="add">＋ طالب جديد</button>`)
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالاسم أو الرقم الجامعي أو الرقم الوطني أو الهاتف" value="${esc(F.q)}"><select class="select-filter" id="st"><option value="">كل الحالات</option>${STUDENT_STATUS.map(s=>`<option ${F.status===s?'selected':''}>${s}</option>`).join('')}</select><button class="btn btn-secondary" data-act="print">🖨 طباعة الكشف</button><button class="btn btn-secondary" data-act="csv">⬇ تصدير Excel</button></div><div id="list"></div>`;
 const draw=()=>{const xs=list();$('#list').innerHTML=countLine(xs.length,D.students.length)+table(['الاسم','الرقم الجامعي','الرقم الوطني','الهاتف','الكلية / القسم','السكن الحالي','الحالة','إجراءات'],xs.map(x=>`<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.student_no)}</td><td>${esc(x.national_id||'—')}</td><td dir="ltr" class="ltr">${esc(x.phone||'—')}</td><td>${esc(x.faculty||'—')}</td><td>${place(x.id)}</td><td>${tag(x.status||'نشط',STUDENT_TONE[x.status||'نشط'])}</td><td class="acts"><button class="btn btn-sm btn-secondary" data-act="edit" data-id="${x.id}">تعديل</button><button class="btn btn-sm btn-secondary" data-act="stmt" data-id="${x.id}">كشف حساب</button><button class="btn btn-sm btn-danger" data-act="del" data-id="${x.id}">حذف</button></td></tr>`).join(''));};
 draw();
 $('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#st').onchange=e=>{F.status=e.target.value;draw();};
 v.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const id=b.dataset.id,x=id&&D.students.find(s=>s.id===id);
  switch(b.dataset.act){
   case 'add':return studentForm();
   case 'edit':return studentForm(x);
   case 'stmt':return studentStatement(x);
   case 'del':return deleteStudent(x);
   case 'print':{const xs=list();return printA4('كشف الطلاب',ptable(['#','الاسم','الرقم الجامعي','الرقم الوطني','الهاتف','الكلية','الحالة'],xs.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.name)}</td><td>${esc(x.student_no)}</td><td>${esc(x.national_id||'')}</td><td>${esc(x.phone||'')}</td><td>${esc(x.faculty||'')}</td><td>${esc(x.status||'نشط')}</td></tr>`).join('')),{subtitle:`عدد الطلاب: ${xs.length}`});}
   case 'csv':{const xs=list();return exportCSV('students-'+today()+'.csv',['الاسم','الرقم الجامعي','الرقم الوطني','الهاتف','الكلية','المستوى','الجنس','ولي الأمر','هاتف ولي الأمر','الحالة'],xs.map(x=>[x.name,csvText(x.student_no),csvText(x.national_id),csvText(x.phone),x.faculty||'',x.level||'',x.gender||'',x.guardian_name||'',csvText(x.guardian_phone),x.status||'نشط']));}
  }};
}
function studentForm(x=null){
 x=x||{};
 openModal(x.id?'تعديل ملف طالب':'تسجيل طالب جديد',
  `<div class="form-grid">${field('اسم الطالب الرباعي','name',{required:true,value:x.name})}${field('الرقم الجامعي','student_no',{required:true,value:x.student_no})}${field('الرقم الوطني','national_id',{value:x.national_id,type:'tel'})}${field('رقم الهاتف','phone',{type:'tel',value:x.phone})}${field('الكلية / القسم','faculty',{value:x.faculty})}${field('المستوى / الفرقة','level',{value:x.level})}${selectField('الجنس','gender',['','ذكر','أنثى'].map(g=>({value:g,label:g||'— غير محدد —'})),{value:x.gender||''})}${selectField('الحالة','status',STUDENT_STATUS,{value:x.status||'نشط'})}${field('اسم ولي الأمر','guardian_name',{value:x.guardian_name})}${field('هاتف ولي الأمر','guardian_phone',{type:'tel',value:x.guardian_phone})}</div>${textArea('ملاحظات','notes',{value:x.notes})}`,
  async()=>{
   const o={...x,id:x.id||uid(),name:fv('name'),student_no:digits(fv('student_no')),national_id:digits(fv('national_id')),phone:digits(fv('phone')),faculty:fv('faculty'),level:fv('level'),gender:fv('gender'),status:fv('status')||'نشط',guardian_name:fv('guardian_name'),guardian_phone:digits(fv('guardian_phone')),notes:fv('notes')};
   if(!o.name||!o.student_no)throw Error('الاسم والرقم الجامعي مطلوبان');
   const all=await DB.all('students');
   if(all.some(s=>s.id!==o.id&&norm(s.student_no)===norm(o.student_no)))throw Error('الرقم الجامعي مسجل مسبقاً لطالب آخر');
   if(o.national_id&&all.some(s=>s.id!==o.id&&s.national_id&&norm(s.national_id)===norm(o.national_id)))throw Error('الرقم الوطني مسجل مسبقاً لطالب آخر');
   await persist('students',o,x.id?'تعديل':'إضافة');
  },{wide:true});
}
async function deleteStudent(x){
 const D=await load('allocations','invoices','payments','violations','visitors');
 if(activeAllocs(D.allocations).some(a=>a.student_id===x.id))return toast('الطالب مسكّن حالياً — قم بإخلائه أولاً ثم احذفه','err');
 const rel=D.allocations.filter(a=>a.student_id===x.id).length+D.invoices.filter(a=>a.student_id===x.id).length+D.payments.filter(a=>a.student_id===x.id).length+D.violations.filter(a=>a.student_id===x.id).length+D.visitors.filter(a=>a.student_id===x.id).length;
 if(rel)return toast(`لا يمكن حذف طالب لديه ${rel} سجلاً مرتبطاً (تسكين/مالية/مخالفات). غيّر حالته إلى «متخرج» أو «منسحب» بدلاً من الحذف للحفاظ على السجلات.`,'err');
 await confirmDelete('students',x.id,`حذف ملف الطالب «${x.name}» نهائياً؟`);
}

/* ---------------------------- المباني والغرف ---------------------------- */
const ROOM_TYPES=['عادية','فردية','ثنائية','ثلاثية','جناح'];
async function pageBuildings(v){
 requirePermission(S.user,'buildings');
 const D=await load('buildings','rooms','beds','allocations');
 const F=filt('buildings');F.q??='';F.b??='';
 const act=activeAllocs(D.allocations),blds=byId(D.buildings);
 const bedsOf=id=>D.beds.filter(b=>b.room_id===id).length,usedOf=id=>act.filter(a=>a.room_id===id).length;
 const rows=()=>D.rooms.filter(r=>(!F.b||r.building_id===F.b)&&matchQuery(F.q,[r.room_no,r.floor,r.room_type,blds.get(r.building_id)?.name])).sort((a,b)=>String(blds.get(a.building_id)?.name).localeCompare(String(blds.get(b.building_id)?.name),'ar')||String(a.room_no).localeCompare(String(b.room_no),undefined,{numeric:true}));
 v.innerHTML=pageHead('المباني والغرف والأسرة','إدارة المباني والطوابق والغرف والطاقة الاستيعابية',`<button class="btn btn-primary" data-act="add-room">＋ غرفة / أسرة</button><button class="btn btn-secondary" data-act="add-building">＋ مبنى</button>`)
 +`<div class="cards-row">${D.buildings.map(b=>{const rs=D.rooms.filter(r=>r.building_id===b.id),cap=sum(rs,r=>bedsOf(r.id)),used=sum(rs,r=>usedOf(r.id));return `<div class="mini-card"><div><b>${esc(b.name)}</b> ${b.code?`<span class="muted">(${esc(b.code)})</span>`:''}<small>${rs.length} غرفة — ${used}/${cap} سريراً مشغولاً</small></div><div class="acts"><button class="btn btn-sm btn-secondary" data-act="edit-building" data-id="${b.id}">تعديل</button><button class="btn btn-sm btn-danger" data-act="del-building" data-id="${b.id}">حذف</button></div></div>`;}).join('')||'<div class="panel muted">لم تتم إضافة أي مبنى بعد. ابدأ بإضافة مبنى ثم الغرف.</div>'}</div>`
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث برقم الغرفة أو الطابق أو المبنى" value="${esc(F.q)}"><select class="select-filter" id="bf"><option value="">كل المباني</option>${D.buildings.map(b=>`<option value="${b.id}" ${F.b===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select></div><div id="list"></div>`;
 const draw=()=>{const rs=rows();$('#list').innerHTML=countLine(rs.length,D.rooms.length)+table(['المبنى','الغرفة','الطابق','النوع','الأسرة','المشغول','المتاح','إجراءات'],rs.map(r=>{const n=bedsOf(r.id),u=usedOf(r.id);return `<tr><td>${esc(blds.get(r.building_id)?.name||'—')}</td><td><b>${esc(r.room_no)}</b></td><td>${esc(r.floor||'—')}</td><td>${esc(r.room_type||'—')}</td><td>${n}</td><td>${u}</td><td>${tag(Math.max(0,n-u),n-u>0?'':'gray')}</td><td class="acts"><button class="btn btn-sm btn-secondary" data-act="beds" data-id="${r.id}">الأسرة</button><button class="btn btn-sm btn-secondary" data-act="edit-room" data-id="${r.id}">تعديل</button><button class="btn btn-sm btn-danger" data-act="del-room" data-id="${r.id}">حذف</button></td></tr>`;}).join(''));};
 draw();$('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#bf').onchange=e=>{F.b=e.target.value;draw();};
 v.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const id=b.dataset.id;
  switch(b.dataset.act){
   case 'add-building':return buildingForm();
   case 'edit-building':return buildingForm(blds.get(id));
   case 'del-building':{if(D.rooms.some(r=>r.building_id===id))return toast('لا يمكن حذف مبنى يحتوي على غرف — احذف الغرف أولاً','err');return confirmDelete('buildings',id,'حذف المبنى؟');}
   case 'add-room':return roomForm(null,D.buildings);
   case 'edit-room':return roomForm(D.rooms.find(r=>r.id===id),D.buildings);
   case 'del-room':{if(usedOf(id))return toast('الغرفة بها طلاب مقيمون — انقلهم أو أخلهم أولاً','err');if(!await askConfirm('حذف الغرفة وجميع أسرتها؟',{ok:'نعم، احذف'}))return;const room=D.rooms.find(r=>r.id===id);await DB.batch([['del','rooms',id],...D.beds.filter(x=>x.room_id===id).map(x=>['del','beds',x.id])]);await audit('حذف','rooms',room);toast('تم حذف الغرفة');return window.dispatchEvent(new Event('datachanged'));}
   case 'beds':return bedsManager(id);
  }};
}
function buildingForm(b=null){b=b||{};openModal(b.id?'تعديل مبنى':'إضافة مبنى',`${field('اسم المبنى','name',{required:true,value:b.name})}${field('رمز المبنى','code',{value:b.code})}`,async()=>{const all=await DB.all('buildings');if(all.some(x=>x.id!==b.id&&norm(x.name)===norm(fv('name'))))throw Error('اسم المبنى مستخدم مسبقاً');await persist('buildings',{...b,id:b.id||uid(),name:fv('name'),code:fv('code')},b.id?'تعديل':'إضافة');});}
function roomForm(r,buildings){
 if(!buildings.length)return toast('أضف مبنى أولاً','err');r=r||{};
 openModal(r.id?'تعديل غرفة':'إضافة غرفة',`${selectField('المبنى','building_id',buildings.map(x=>({value:x.id,label:x.name})),{value:r.building_id,required:true})}<div class="form-grid">${field('رقم الغرفة','room_no',{required:true,value:r.room_no})}${field('الطابق','floor',{value:r.floor})}${selectField('نوع الغرفة','room_type',ROOM_TYPES,{value:r.room_type||'عادية'})}${r.id?'':field('عدد الأسرة','capacity',{type:'number',required:true,value:'4',attrs:'min="1" max="40" step="1"'})}</div>${r.id?'<p class="notice">لتغيير عدد الأسرة استخدم زر «الأسرة» في صف الغرفة.</p>':''}`,
 async()=>{const rooms=await DB.all('rooms'),bid=fv('building_id'),no=fv('room_no');if(rooms.some(x=>x.id!==r.id&&x.building_id===bid&&norm(x.room_no)===norm(no)))throw Error('رقم الغرفة موجود مسبقاً في هذا المبنى');
  if(r.id){await persist('rooms',{...r,building_id:bid,room_no:no,floor:fv('floor'),room_type:fv('room_type')},'تعديل');return;}
  const cap=parseInt(fv('capacity'),10);if(!(cap>=1&&cap<=40))throw Error('عدد الأسرة يجب أن يكون بين 1 و40');
  const room={id:uid(),building_id:bid,room_no:no,floor:fv('floor'),capacity:cap,room_type:fv('room_type')};
  await DB.batch([['put','rooms',room],...Array.from({length:cap},(_,i)=>['put','beds',{id:uid(),room_id:room.id,bed_no:String(i+1),status:'available'}])]);await audit('إضافة','rooms',room);});
}
async function bedsManager(roomId){
 const D=await load('rooms','beds','allocations','students','buildings');const room=D.rooms.find(r=>r.id===roomId);if(!room)return;
 const act=activeAllocs(D.allocations),stu=byId(D.students),beds=D.beds.filter(b=>b.room_id===roomId).sort((a,b)=>String(a.bed_no).localeCompare(String(b.bed_no),undefined,{numeric:true}));
 const occ=id=>act.find(a=>a.bed_id===id);
 openModal(`أسرة الغرفة ${room.room_no} — ${D.buildings.find(b=>b.id===room.building_id)?.name||''}`,
  `<div class="toolbar"><button type="button" class="btn btn-primary" id="add-bed">＋ إضافة سرير</button></div>`+table(['رقم السرير','الحالة','الطالب','إجراء'],beds.map(b=>{const a=occ(b.id);return `<tr><td>${esc(b.bed_no)}</td><td>${a?tag('مشغول','warn'):tag('متاح')}</td><td>${a?esc(stu.get(a.student_id)?.name||'—'):'—'}</td><td>${a?'—':`<button type="button" class="btn btn-sm btn-danger" data-delbed="${b.id}">حذف السرير</button>`}</td></tr>`;}).join('')),
  null,{hideSave:true,refresh:false,onOpen:()=>{
   const sync=async()=>{const n=(await DB.all('beds')).filter(b=>b.room_id===roomId).length;await DB.save('rooms',{...room,capacity:n});window.dispatchEvent(new Event('datachanged'));bedsManager(roomId);};
   $('#add-bed').onclick=async()=>{const max=Math.max(0,...beds.map(b=>parseInt(b.bed_no,10)||0));await DB.save('beds',{id:uid(),room_id:roomId,bed_no:String(max+1),status:'available'});await sync();};
   $$('[data-delbed]').forEach(b=>b.onclick=async()=>{if(!await askConfirm('حذف هذا السرير؟',{ok:'نعم، احذف'}))return;await DB.del('beds',b.dataset.delbed);await sync();});
  }});
}

/* -------------------------- التسكين والنقل والإخلاء -------------------------- */
async function pageHousing(v){
 requirePermission(S.user,'housing');
 const D=await load('allocations','students','rooms','buildings','beds');
 const F=filt('housing');F.q??='';F.st??='active';
 const stu=byId(D.students),rooms=byId(D.rooms),blds=byId(D.buildings);
 const STL={active:['مقيم',''],vacated:['تم الإخلاء','gray'],transferred:['منقول','warn']};
 const rows=()=>D.allocations.filter(a=>(!F.st||a.status===F.st)&&matchQuery(F.q,[stu.get(a.student_id)?.name,stu.get(a.student_id)?.student_no,stu.get(a.student_id)?.national_id,rooms.get(a.room_id)?.room_no,blds.get(rooms.get(a.room_id)?.building_id)?.name])).sort((a,b)=>String(b.start_date).localeCompare(String(a.start_date)));
 v.innerHTML=pageHead('التسكين والنقل والإخلاء','إدارة الإقامة وتخصيص الأسرة وحركة الطلاب',`<button class="btn btn-primary" data-act="allocate">＋ تسكين طالب</button><button class="btn btn-secondary" data-act="roster">🖨 كشف المقيمين</button>`)
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالاسم أو الرقم الجامعي أو الرقم الوطني أو الغرفة" value="${esc(F.q)}"><select class="select-filter" id="sf"><option value="active" ${F.st==='active'?'selected':''}>المقيمون حالياً</option><option value="" ${F.st===''?'selected':''}>كل السجلات</option><option value="vacated" ${F.st==='vacated'?'selected':''}>تم إخلاؤهم</option><option value="transferred" ${F.st==='transferred'?'selected':''}>منقولون</option></select></div><div id="list"></div>`;
 const draw=()=>{const xs=rows();$('#list').innerHTML=countLine(xs.length,D.allocations.length)+table(['الطالب','الرقم الجامعي','المبنى','الغرفة','السرير','من تاريخ','إلى تاريخ','الحالة','إجراء'],xs.map(x=>{const st=stu.get(x.student_id),room=rooms.get(x.room_id),[l,t]=STL[x.status]||[x.status,'gray'];return `<tr><td><b>${esc(st?.name||'—')}</b></td><td>${esc(st?.student_no||'—')}</td><td>${esc(blds.get(room?.building_id)?.name||'—')}</td><td>${esc(room?.room_no||'—')}</td><td>${esc(x.bed_no||'—')}</td><td>${esc(x.start_date||'—')}</td><td>${esc(x.end_date||'—')}</td><td>${tag(l,t)}</td><td class="acts">${x.status==='active'?`<button class="btn btn-sm btn-secondary" data-act="transfer" data-id="${x.id}">نقل</button><button class="btn btn-sm btn-danger" data-act="vacate" data-id="${x.id}">إخلاء</button>`:'—'}</td></tr>`;}).join(''));};
 draw();$('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#sf').onchange=e=>{F.st=e.target.value;draw();};
 v.onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=D.allocations.find(y=>y.id===b.dataset.id);
  switch(b.dataset.act){
   case 'allocate':return allocationForm(D);
   case 'transfer':return transferForm(a,D);
   case 'vacate':return vacate(a);
   case 'roster':{const xs=activeAllocs(D.allocations).sort((p,q)=>String(blds.get(rooms.get(p.room_id)?.building_id)?.name).localeCompare(String(blds.get(rooms.get(q.room_id)?.building_id)?.name),'ar')||String(rooms.get(p.room_id)?.room_no).localeCompare(String(rooms.get(q.room_id)?.room_no),undefined,{numeric:true}));return printA4('كشف المقيمين',ptable(['#','المبنى','الغرفة','السرير','الطالب','الرقم الجامعي','الهاتف','تاريخ الدخول'],xs.map((x,i)=>{const s=stu.get(x.student_id),r=rooms.get(x.room_id);return `<tr><td>${i+1}</td><td>${esc(blds.get(r?.building_id)?.name||'')}</td><td>${esc(r?.room_no||'')}</td><td>${esc(x.bed_no||'')}</td><td>${esc(s?.name||'')}</td><td>${esc(s?.student_no||'')}</td><td>${esc(s?.phone||'')}</td><td>${esc(x.start_date||'')}</td></tr>`;}).join('')),{subtitle:`عدد المقيمين: ${xs.length}`});}
  }};
}
const freeBeds=(roomId,beds,allocs,excludeId=null)=>{const used=new Set(activeAllocs(allocs).filter(a=>a.id!==excludeId).map(a=>a.bed_id));return beds.filter(b=>b.room_id===roomId&&!used.has(b.id));};
const roomLabel=(r,blds)=>`${blds.get(r.building_id)?.name||'—'} — غرفة ${r.room_no}${r.floor?` (طابق ${r.floor})`:''}`;
function bindRoomBed(D,excludeId=null){
 const rs=$('#f-room_id'),bs=$('#f-bed_id'),blds=byId(D.buildings);
 const fill=()=>{const fb=freeBeds(rs.value,D.beds,D.allocations,excludeId).sort((a,b)=>String(a.bed_no).localeCompare(String(b.bed_no),undefined,{numeric:true}));bs.innerHTML=fb.map(b=>`<option value="${b.id}">سرير ${esc(b.bed_no)}</option>`).join('')||'<option value="">لا أسرة متاحة</option>';};
 rs.onchange=fill;fill();
}
function roomOptions(D,excludeId=null){const blds=byId(D.buildings);return D.rooms.map(r=>({r,n:freeBeds(r.id,D.beds,D.allocations,excludeId).length})).filter(x=>x.n>0).sort((a,b)=>roomLabel(a.r,blds).localeCompare(roomLabel(b.r,blds),'ar',{numeric:true})).map(({r,n})=>({value:r.id,label:`${roomLabel(r,blds)} — متاح ${n}`}));}
function allocationForm(D){
 const housed=new Set(activeAllocs(D.allocations).map(a=>a.student_id)),eligible=D.students.filter(s=>(s.status||'نشط')==='نشط'&&!housed.has(s.id)),opts=roomOptions(D);
 if(!D.rooms.length)return toast('أضف مباني وغرفاً أولاً','err');
 if(!eligible.length)return toast('لا يوجد طلاب نشطون غير مسكّنين','err');
 if(!opts.length)return toast('لا توجد أسرة متاحة حالياً','err');
 openModal('تسكين طالب',`${studentPicker()}${selectField('الغرفة','room_id',opts,{required:true})}${selectField('السرير','bed_id',[],{required:true})}<div class="form-grid">${field('تاريخ الدخول','start_date',{type:'date',value:today(),required:true})}${field('ملاحظات','notes')}</div>`,
 async()=>{
  const fresh=await DB.all('allocations'),bed=await DB.get('beds',fv('bed_id')),sid=fv('student_id');
  if(!bed)throw Error('اختر سريراً متاحاً');
  if(activeAllocs(fresh).some(a=>a.bed_id===bed.id))throw Error('هذا السرير لم يعد متاحاً');
  if(activeAllocs(fresh).some(a=>a.student_id===sid))throw Error('هذا الطالب مسكّن بالفعل');
  const a={id:uid(),student_id:sid,room_id:bed.room_id,bed_id:bed.id,bed_no:bed.bed_no,start_date:fv('start_date')||today(),notes:fv('notes'),status:'active'};
  await DB.batch([['put','allocations',a],['put','beds',{...bed,status:'occupied'}]]);await audit('تسكين','allocations',a);
 },{onOpen:()=>{bindStudentPicker(eligible);bindRoomBed(D);}});
}
async function vacate(a){
 if(!await askConfirm('تأكيد إخلاء الطالب وتحرير سريره؟',{ok:'نعم، إخلاء'}))return;
 const cur=await DB.get('allocations',a.id);if(!cur||cur.status!=='active')return toast('تم تغيير حالة هذا السجل مسبقاً','err');
 const bed=await DB.get('beds',cur.bed_id);
 await DB.batch([['put','allocations',{...cur,status:'vacated',end_date:today()}],...(bed?[['put','beds',{...bed,status:'available'}]]:[])]);
 await audit('إخلاء','allocations',cur);toast('تم الإخلاء');window.dispatchEvent(new Event('datachanged'));
}
function transferForm(a,D){
 const opts=roomOptions(D,a.id);if(!opts.length)return toast('لا توجد أسرة متاحة للنقل','err');
 const s=D.students.find(x=>x.id===a.student_id);
 openModal('نقل الطالب: '+(s?.name||''),`${selectField('الغرفة الجديدة','room_id',opts,{required:true})}${selectField('السرير الجديد','bed_id',[],{required:true})}${field('تاريخ النقل','start_date',{type:'date',value:today(),required:true})}`,
 async()=>{
  const fresh=await DB.all('allocations'),cur=fresh.find(x=>x.id===a.id);if(!cur||cur.status!=='active')throw Error('هذا التسكين لم يعد نشطاً');
  const nb=await DB.get('beds',fv('bed_id'));if(!nb)throw Error('اختر سريراً متاحاً');
  if(activeAllocs(fresh).some(x=>x.id!==a.id&&x.bed_id===nb.id))throw Error('السرير لم يعد متاحاً');
  if(nb.id===cur.bed_id)throw Error('اختر سريراً مختلفاً عن السرير الحالي');
  const old=await DB.get('beds',cur.bed_id),date=fv('start_date')||today();
  const na={...cur,id:uid(),room_id:nb.room_id,bed_id:nb.id,bed_no:nb.bed_no,start_date:date,end_date:undefined,status:'active'};delete na.end_date;
  await DB.batch([['put','allocations',{...cur,status:'transferred',end_date:date}],['put','allocations',na],...(old?[['put','beds',{...old,status:'available'}]]:[]),['put','beds',{...nb,status:'occupied'}]]);
  await audit('نقل','allocations',cur);
 },{onOpen:()=>bindRoomBed(D,a.id)});
}
