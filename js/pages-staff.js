'use strict';
/* =====================================================================
   العاملون وأيام الدوام — الصيانة — طلبات المنتجات
   ===================================================================== */
const JOB_TITLES=['مشرف سكن','مشرفة سكن','حارس أمن','عامل نظافة','فني صيانة','كهربائي','سباك','طباخ','أمين مخزن','سكرتير','سائق','مدير سكن','محاسب'];
const dayChips=(ds)=>ds&&ds.length?`<div class="day-chips">${WEEK_DAYS.map(([k,l])=>ds.includes(k)?`<span class="dchip ${k===todayKey()?'today':''}">${l}</span>`:'').join('')}</div>`:'<span class="muted">—</span>';
const dayChecks=(sel=[])=>`<div class="preset-row"><button type="button" class="btn btn-sm btn-secondary" data-preset="sat-thu">السبت – الخميس</button><button type="button" class="btn btn-sm btn-secondary" data-preset="sun-thu">الأحد – الخميس</button><button type="button" class="btn btn-sm btn-secondary" data-preset="all">كل الأيام</button><button type="button" class="btn btn-sm btn-secondary" data-preset="none">مسح</button></div><div class="days-grid">${WEEK_DAYS.map(([k,l])=>`<label class="daycheck"><input type="checkbox" name="work_day" value="${k}" ${sel.includes(k)?'checked':''}> <span>${l}</span></label>`).join('')}</div>`;
const chosenDays=()=>$$('#modal-form [name="work_day"]:checked').map(x=>x.value);
function setDays(ds){$$('#modal-form [name="work_day"]').forEach(c=>c.checked=ds.includes(c.value));}
function bindDayPresets(){const P={'sat-thu':['sat','sun','mon','tue','wed','thu'],'sun-thu':['sun','mon','tue','wed','thu'],all:WEEK_DAYS.map(d=>d[0]),none:[]};$$('#modal-form [data-preset]').forEach(b=>b.onclick=()=>setDays(P[b.dataset.preset]));}
const sameDays=(a=[],b=[])=>a.length===b.length&&a.every(x=>b.includes(x));
const effShift=(e,groups)=>{const g=groups.find(x=>x.id===e.group_id);return {s:e.shift_start||g?.shift_start||'',e:e.shift_end||g?.shift_end||''};};
const shiftText=sh=>sh.s||sh.e?`${sh.s||'؟'} – ${sh.e||'؟'}`:'—';
const selectedStaff=new Set();

async function pageEmployees(v){
 requirePermission(S.user,'employees');
 const D=await load('employees','workgroups');
 const F=filt('employees');F.q??='';F.g??='';F.t??='';F.st??='';F.day??='';F.tab??='list';
 const gById=byId(D.workgroups);
 const gname=id=>gById.get(id)?.name||'دوام فردي';
 const list=()=>D.employees.filter(e=>(!F.g||(F.g==='none'?!e.group_id:e.group_id===F.g))&&(!F.t||e.job_title===F.t)&&(!F.st||(F.st==='active'?e.active!==false:e.active===false))&&(!F.day||(e.work_days||[]).includes(F.day==='today'?todayKey():F.day))&&matchQuery(F.q,[e.name,e.phone,e.national_id,e.job_title,e.department,gname(e.group_id)])).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
 const titles=[...new Set(D.employees.map(e=>e.job_title).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
 const activeAll=D.employees.filter(e=>e.active!==false),onDuty=activeAll.filter(e=>(e.work_days||[]).includes(todayKey()));
 v.innerHTML=pageHead('الموظفون والعاملون','تسجيل العاملين بالسكن وتحديد أيام الدوام لكل فرد أو لكل مجموعة',`<button class="btn btn-primary" data-act="add">＋ موظف / عامل</button><button class="btn btn-secondary" data-act="add-group">＋ مجموعة دوام</button><button class="btn btn-secondary" data-act="print">🖨 جدول الدوام</button><button class="btn btn-secondary" data-act="csv">⬇ Excel</button>`)
 +`<div class="stats">${stat('إجمالي العاملين',D.employees.length,`${activeAll.length} نشط`,'♧')}${stat('على رأس العمل اليوم',onDuty.length,DAY_LABEL[todayKey()],'✔','teal')}${stat('غير نشطين',D.employees.length-activeAll.length,'موقوف / إجازة / منتهي','⏸')}${stat('مجموعات الدوام',D.workgroups.length,'مجموعات مسجلة','▤')}</div>`
 +`<div class="panel groups-panel"><h3>مجموعات الدوام</h3>${D.workgroups.length?D.workgroups.map(g=>{const n=D.employees.filter(e=>e.group_id===g.id).length;return `<div class="group-line"><b>${esc(g.name)}</b><span>${daysText(g.days)}</span><span>${g.shift_start||g.shift_end?`⏰ ${shiftText({s:g.shift_start,e:g.shift_end})}`:''}</span><span>👥 ${n} عامل</span><button class="btn btn-sm btn-secondary" data-act="edit-group" data-id="${g.id}">تعديل</button><button class="btn btn-sm btn-danger" data-act="del-group" data-id="${g.id}">حذف</button></div>`;}).join(''):'<p class="muted">لا توجد مجموعات دوام بعد. أنشئ مجموعة (مثل: «نظافة — صباحي») وحدد أيامها ثم أضف إليها العاملين دفعة واحدة.</p>'}</div>`
 +`<div class="tabs"><button class="tab ${F.tab==='list'?'active':''}" data-tab="list">قائمة العاملين</button><button class="tab ${F.tab==='board'?'active':''}" data-tab="board">جدول الأسبوع (اضغط اليوم للتعديل)</button></div>`
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالاسم أو الهاتف أو الرقم الوطني أو الوظيفة" value="${esc(F.q)}"><select class="select-filter" id="fg"><option value="">كل المجموعات</option><option value="none" ${F.g==='none'?'selected':''}>دوام فردي</option>${D.workgroups.map(g=>`<option value="${g.id}" ${F.g===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select><select class="select-filter" id="ft"><option value="">كل الوظائف</option>${titles.map(t=>`<option ${F.t===t?'selected':''}>${esc(t)}</option>`).join('')}</select><select class="select-filter" id="fd"><option value="">كل الأيام</option><option value="today" ${F.day==='today'?'selected':''}>يعمل اليوم</option>${WEEK_DAYS.map(([k,l])=>`<option value="${k}" ${F.day===k?'selected':''}>يعمل يوم ${l}</option>`).join('')}</select><select class="select-filter" id="fs"><option value="">كل الحالات</option><option value="active" ${F.st==='active'?'selected':''}>نشط</option><option value="inactive" ${F.st==='inactive'?'selected':''}>غير نشط</option></select></div><div id="bulk"></div><div id="list"></div>`;
 const drawBulk=()=>{const n=selectedStaff.size;$('#bulk').innerHTML=n&&F.tab==='list'?`<div class="bulk-bar"><b>${n} محدد</b><select id="bulk-group"><option value="">— اختر مجموعة —</option>${D.workgroups.map(g=>`<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select><button class="btn btn-sm btn-primary" data-act="bulk-group">تعيين للمجموعة</button><button class="btn btn-sm btn-secondary" data-act="bulk-days">تحديد أيام الدوام</button><button class="btn btn-sm btn-secondary" data-act="bulk-on">تفعيل</button><button class="btn btn-sm btn-secondary" data-act="bulk-off">إيقاف</button><button class="btn btn-sm btn-secondary" data-act="bulk-clear">إلغاء التحديد</button></div>`:'';};
 const draw=()=>{
  const xs=list();let h=countLine(xs.length,D.employees.length);
  if(F.tab==='board'){h+=table(['العامل','الوظيفة',...WEEK_DAYS.map(d=>d[1])],xs.map(e=>`<tr class="${e.active===false?'dim':''}"><td><b>${esc(e.name)}</b><br><small class="muted">${esc(gname(e.group_id))}</small></td><td>${esc(e.job_title||'—')}</td>${WEEK_DAYS.map(([k])=>{const on=(e.work_days||[]).includes(k);return `<td class="cell-day ${k===todayKey()?'today':''}"><button class="daybtn ${on?'on':''}" data-act="toggle-day" data-id="${e.id}" data-day="${k}" title="اضغط للتبديل">${on?'✔':'—'}</button></td>`;}).join('')}</tr>`).join(''),{cls:'board'});}
  else{h+=table(['<input type="checkbox" id="sel-all" title="تحديد الكل">','العامل','الوظيفة','القسم / الموقع','المجموعة','الوردية','أيام العمل','الحالة','إجراءات'],xs.map(e=>`<tr class="${e.active===false?'dim':''}"><td><input type="checkbox" data-sel="${e.id}" ${selectedStaff.has(e.id)?'checked':''}></td><td><b>${esc(e.name)}</b>${e.phone?`<br><a class="ltr small-link" href="tel:${esc(e.phone)}" dir="ltr">${esc(e.phone)}</a>`:''}</td><td>${esc(e.job_title||'—')}</td><td>${esc(e.department||'—')}</td><td>${esc(gname(e.group_id))}${e.custom_days&&e.group_id?' <span class="muted" title="أيام مخصصة لهذا الفرد">✎</span>':''}</td><td>${esc(shiftText(effShift(e,D.workgroups)))}</td><td>${dayChips(e.work_days)}</td><td><button class="btn btn-sm ${e.active===false?'btn-secondary':'btn-ok'}" data-act="toggle-active" data-id="${e.id}" title="اضغط لتغيير الحالة">${e.active===false?'غير نشط':'نشط'}</button></td><td class="acts">${e.phone?`<a class="btn btn-sm btn-secondary" href="tel:${esc(e.phone)}">📞</a>`:''}<button class="btn btn-sm btn-secondary" data-act="edit" data-id="${e.id}">تعديل</button><button class="btn btn-sm btn-danger" data-act="del" data-id="${e.id}">حذف</button></td></tr>`).join(''));}
  $('#list').innerHTML=h;drawBulk();
  const all=$('#sel-all');if(all){all.checked=xs.length&&xs.every(e=>selectedStaff.has(e.id));all.onchange=()=>{xs.forEach(e=>all.checked?selectedStaff.add(e.id):selectedStaff.delete(e.id));draw();};}
  $$('[data-sel]').forEach(c=>c.onchange=()=>{c.checked?selectedStaff.add(c.dataset.sel):selectedStaff.delete(c.dataset.sel);draw();});
 };
 draw();
 $('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);
 for(const [id,k] of [['fg','g'],['ft','t'],['fd','day'],['fs','st']])$('#'+id).onchange=e=>{F[k]=e.target.value;draw();};
 const saveEmp=async(e,patch)=>{const n={...e,...patch};await persist('employees',n,'تعديل موظف');Object.assign(e,n);};
 v.onclick=async ev=>{
  const t=ev.target.closest('[data-tab]');if(t){F.tab=t.dataset.tab;return render();}
  const b=ev.target.closest('[data-act]');if(!b)return;const id=b.dataset.id,e=id&&D.employees.find(x=>x.id===id);
  switch(b.dataset.act){
   case 'add':return employeeForm(null,D.workgroups);
   case 'edit':return employeeForm(e,D.workgroups);
   case 'add-group':return workgroupForm();
   case 'edit-group':return workgroupForm(gById.get(id));
   case 'del-group':{if(!await askConfirm('حذف المجموعة؟ سيبقى أعضاؤها كدوام فردي بنفس أيامهم.',{ok:'نعم، احذف'}))return;const g=gById.get(id);await DB.batch([['del','workgroups',id],...D.employees.filter(x=>x.group_id===id).map(x=>['put','employees',{...x,group_id:null,custom_days:false}])]);await audit('حذف','workgroups',g);toast('تم حذف المجموعة');return window.dispatchEvent(new Event('datachanged'));}
   case 'del':{selectedStaff.delete(id);return confirmDelete('employees',id,`حذف سجل «${e.name}» نهائياً؟ (للإيقاف المؤقت استخدم زر الحالة بدلاً من الحذف)`);}
   case 'toggle-active':{await saveEmp(e,{active:e.active===false});return draw();}
   case 'toggle-day':{const d=b.dataset.day,ds=new Set(e.work_days||[]);ds.has(d)?ds.delete(d):ds.add(d);const days=WEEK_DAYS.map(x=>x[0]).filter(k=>ds.has(k)),g=gById.get(e.group_id);await saveEmp(e,{work_days:days,custom_days:!!g&&!sameDays(days,g.days||[])});return draw();}
   case 'bulk-clear':selectedStaff.clear();return draw();
   case 'bulk-group':{const gid=$('#bulk-group').value;if(!gid)return toast('اختر المجموعة أولاً','err');const g=gById.get(gid);await DB.batch([...selectedStaff].map(i=>D.employees.find(x=>x.id===i)).filter(Boolean).map(x=>['put','employees',{...x,group_id:gid,work_days:g.days||[],custom_days:false}]));await audit('تعيين مجموعة','employees',{id:null},{n:selectedStaff.size,group:g.name});toast('تم تعيين المجموعة');selectedStaff.clear();return window.dispatchEvent(new Event('datachanged'));}
   case 'bulk-on':case 'bulk-off':{const on=b.dataset.act==='bulk-on';await DB.batch([...selectedStaff].map(i=>D.employees.find(x=>x.id===i)).filter(Boolean).map(x=>['put','employees',{...x,active:on}]));toast('تم تحديث الحالة');selectedStaff.clear();return window.dispatchEvent(new Event('datachanged'));}
   case 'bulk-days':return openModal(`تحديد أيام الدوام لـ ${selectedStaff.size} عامل`,`<div class="field"><label>أيام العمل</label>${dayChecks([])}</div>`,async()=>{const days=chosenDays();if(!days.length)throw Error('حدد يوماً واحداً على الأقل');await DB.batch([...selectedStaff].map(i=>D.employees.find(x=>x.id===i)).filter(Boolean).map(x=>['put','employees',{...x,work_days:days,custom_days:!!x.group_id&&!sameDays(days,gById.get(x.group_id)?.days||[])}]));await audit('تحديد أيام','employees',{id:null},{n:selectedStaff.size,days});selectedStaff.clear();},{onOpen:bindDayPresets});
   case 'print':{const xs=list();return printA4('جدول دوام العاملين',ptable(['#','الاسم','الوظيفة','المجموعة','الوردية',...WEEK_DAYS.map(d=>d[1])],xs.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.name)}</td><td>${esc(x.job_title||'')}</td><td>${esc(gname(x.group_id))}</td><td>${esc(shiftText(effShift(x,D.workgroups)))}</td>${WEEK_DAYS.map(([k])=>`<td class="c">${(x.work_days||[]).includes(k)?'✔':''}</td>`).join('')}</tr>`).join('')),{landscape:true,signatures:true,subtitle:`عدد العاملين: ${xs.length}`});}
   case 'csv':{const xs=list();return exportCSV('employees-'+today()+'.csv',['الاسم','الهاتف','الرقم الوطني','الوظيفة','القسم','المجموعة','من','إلى',...WEEK_DAYS.map(d=>d[1]),'الحالة'],xs.map(x=>{const sh=effShift(x,D.workgroups);return [x.name,csvText(x.phone),csvText(x.national_id),x.job_title||'',x.department||'',gname(x.group_id),sh.s,sh.e,...WEEK_DAYS.map(([k])=>(x.work_days||[]).includes(k)?'✔':''),x.active===false?'غير نشط':'نشط'];}));}
  }};
}
function workgroupForm(g=null){
 g=g||{};
 openModal(g.id?'تعديل مجموعة دوام':'إنشاء مجموعة دوام',`${field('اسم المجموعة','name',{required:true,value:g.name,placeholder:'مثال: عمال النظافة — الفترة الصباحية'})}<div class="form-grid">${field('بداية الدوام','shift_start',{type:'time',value:g.shift_start})}${field('نهاية الدوام','shift_end',{type:'time',value:g.shift_end})}</div><div class="field"><label>أيام العمل الأسبوعية <i class="req">*</i></label>${dayChecks(g.days||[])}</div>${g.id?'<p class="notice">عند الحفظ تتحدث أيام الدوام لجميع أعضاء المجموعة، عدا من تم تخصيص أيامهم بصورة فردية.</p>':''}`,
 async()=>{const name=fv('name'),days=chosenDays();if(!days.length)throw Error('حدد يوماً واحداً على الأقل');
  const all=await DB.all('workgroups');if(all.some(x=>x.id!==g.id&&norm(x.name)===norm(name)))throw Error('اسم المجموعة موجود مسبقاً');
  const ng={...g,id:g.id||uid(),name,days,shift_start:fv('shift_start'),shift_end:fv('shift_end')};
  const members=g.id?(await DB.all('employees')).filter(x=>x.group_id===g.id&&!x.custom_days):[];
  await DB.batch([['put','workgroups',ng],...members.map(m=>['put','employees',{...m,work_days:days}])]);await audit(g.id?'تعديل مجموعة دوام':'إضافة مجموعة دوام','workgroups',ng);},{onOpen:bindDayPresets});
}
function employeeForm(x,groups){
 const e=x||{},sel=e.work_days||[];
 openModal(x?'تعديل بيانات موظف':'إضافة موظف / عامل',
 `<datalist id="titles">${JOB_TITLES.map(t=>`<option value="${t}">`).join('')}</datalist><div class="form-grid">${field('الاسم الكامل','name',{required:true,value:e.name})}${field('رقم الهاتف','phone',{type:'tel',value:e.phone})}${field('المسمى الوظيفي','job_title',{required:true,value:e.job_title,list:'titles',placeholder:'اختر أو اكتب'})}${field('القسم / موقع العمل','department',{value:e.department})}${field('الرقم الوطني','national_id',{type:'tel',value:e.national_id})}${field('تاريخ التعيين','hire_date',{type:'date',value:e.hire_date})}${field('بداية الدوام','shift_start',{type:'time',value:e.shift_start,hint:'اتركه فارغاً لاستخدام وقت المجموعة'})}${field('نهاية الدوام','shift_end',{type:'time',value:e.shift_end})}</div>${selectField('مجموعة الدوام (اختياري)','group_id',[{value:'',label:'دوام فردي'},...groups.map(g=>({value:g.id,label:g.name}))],{value:e.group_id||''})}<div class="field"><label>أيام العمل لهذا الشخص</label><p class="hint">اختيار المجموعة يملأ أيامها تلقائياً، ويمكنك تعديل أيام الفرد وحده.</p>${dayChecks(sel)}</div><div class="form-grid">${selectField('الحالة','active',[{value:'true',label:'نشط'},{value:'false',label:'غير نشط'}],{value:e.active===false?'false':'true'})}${field('ملاحظات','notes',{value:e.notes})}</div>`,
 async()=>{
  const name=fv('name');if(!name)throw Error('اسم الموظف مطلوب');
  const gid=fv('group_id'),g=groups.find(y=>y.id===gid),days=chosenDays();
  if(!days.length&&!await askConfirm('لم تحدد أي يوم عمل لهذا الشخص. هل تريد الحفظ بدون أيام دوام؟',{ok:'حفظ',danger:false}))throw Error('تم الإلغاء');
  const all=await DB.all('employees');const nid=digits(fv('national_id'));
  if(nid&&all.some(y=>y.id!==e.id&&y.national_id&&norm(y.national_id)===norm(nid)))throw Error('الرقم الوطني مسجل لموظف آخر');
  await persist('employees',{...e,id:e.id||uid(),name,phone:digits(fv('phone')),job_title:fv('job_title'),department:fv('department'),national_id:nid,hire_date:fv('hire_date'),shift_start:fv('shift_start'),shift_end:fv('shift_end'),group_id:gid||null,work_days:days,custom_days:!!g&&!sameDays(days,g.days||[]),active:fv('active')!=='false',notes:fv('notes')},x?'تعديل موظف':'إضافة موظف');
 },{wide:true,onOpen:()=>{bindDayPresets();const gs=$('#f-group_id');gs.onchange=()=>{const g=groups.find(y=>y.id===gs.value);if(g)setDays(g.days||[]);};}});
}

/* -------------------------------- الصيانة -------------------------------- */
const MAINT_CATS=['كهرباء','سباكة','نجارة','تكييف وتبريد','نظافة','أبواب ونوافذ','أخرى'];
const MAINT_STATUS=['جديد','قيد المعالجة','مكتمل'];
const PRI_TONE={'طارئة':'bad','عاجلة':'warn','عادية':''};
const ST_TONE={'جديد':'warn','قيد المعالجة':'','مكتمل':'gray'};
async function pageMaintenance(v){
 requirePermission(S.user,'maintenance');
 const D=await load('maintenance','employees');
 const F=filt('maintenance');F.q??='';F.st??='';F.pr??='';
 const list=()=>D.maintenance.filter(x=>(!F.st||x.status===F.st)&&(!F.pr||x.priority===F.pr)&&matchQuery(F.q,[x.title,x.location,x.category,x.assignee,x.reporter,x.description])).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const open=D.maintenance.filter(x=>x.status!=='مكتمل');
 v.innerHTML=pageHead('الصيانة والبلاغات','تسجيل الأعطال وتعيين الأولوية ومتابعة الإنجاز',`<button class="btn btn-primary" data-act="add">＋ بلاغ جديد</button><button class="btn btn-secondary" data-act="print">🖨 طباعة</button><button class="btn btn-secondary" data-act="csv">⬇ Excel</button>`)
 +contactPanel('للتواصل بشأن الصيانة والدعم الفني والبرمجة','للبلاغات العاجلة أو الاستفسارات التقنية تواصل على أحد الأرقام:')
 +`<div class="stats">${stat('بلاغات مفتوحة',open.length,'جديد + قيد المعالجة','⚒',open.length?'warn':'')}${stat('طارئة',open.filter(x=>x.priority==='طارئة').length,'تحتاج تدخلاً فورياً','⚠',open.some(x=>x.priority==='طارئة')?'bad':'')}${stat('قيد المعالجة',D.maintenance.filter(x=>x.status==='قيد المعالجة').length,'جاري العمل عليها','⏳')}${stat('مكتملة',D.maintenance.filter(x=>x.status==='مكتمل').length,'تم إنجازها','✔','teal')}</div>`
 +`<datalist id="staff-names">${D.employees.filter(e=>e.active!==false).map(e=>`<option value="${esc(e.name)}">`).join('')}</datalist><div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالعنوان أو الموقع أو المسؤول" value="${esc(F.q)}"><select class="select-filter" id="fs"><option value="">كل الحالات</option>${MAINT_STATUS.map(s=>`<option ${F.st===s?'selected':''}>${s}</option>`).join('')}</select><select class="select-filter" id="fp"><option value="">كل الأولويات</option>${['عادية','عاجلة','طارئة'].map(s=>`<option ${F.pr===s?'selected':''}>${s}</option>`).join('')}</select></div><div id="list"></div>`;
 const draw=()=>{const xs=list();$('#list').innerHTML=countLine(xs.length,D.maintenance.length)+table(['البلاغ','الموقع','النوع','الأولوية','المسؤول','التاريخ','الحالة','إجراءات'],xs.map(x=>`<tr><td><b>${esc(x.title)}</b>${x.description?`<br><small class="muted">${esc(x.description)}</small>`:''}</td><td>${esc(x.location||'—')}</td><td>${esc(x.category||'—')}</td><td>${tag(x.priority||'عادية',PRI_TONE[x.priority])}</td><td>${esc(x.assignee||'—')}</td><td>${esc(x.date||'—')}</td><td>${tag(x.status,ST_TONE[x.status])}</td><td class="acts">${x.status==='جديد'?`<button class="btn btn-sm btn-primary" data-act="start" data-id="${x.id}">بدء المعالجة</button>`:''}${x.status==='قيد المعالجة'?`<button class="btn btn-sm btn-ok" data-act="done" data-id="${x.id}">تم الإنجاز</button>`:''}<button class="btn btn-sm btn-secondary" data-act="edit" data-id="${x.id}">تعديل</button><button class="btn btn-sm btn-secondary" data-act="one" data-id="${x.id}">طباعة</button><button class="btn btn-sm btn-danger" data-act="del" data-id="${x.id}">حذف</button></td></tr>`).join(''));};
 draw();$('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#fs').onchange=e=>{F.st=e.target.value;draw();};$('#fp').onchange=e=>{F.pr=e.target.value;draw();};
 v.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const id=b.dataset.id,x=id&&D.maintenance.find(m=>m.id===id);
  switch(b.dataset.act){
   case 'add':return maintenanceForm();
   case 'edit':return maintenanceForm(x);
   case 'start':await persist('maintenance',{...x,status:'قيد المعالجة'},'تحديث حالة');toast('بدأت المعالجة');return window.dispatchEvent(new Event('datachanged'));
   case 'done':await persist('maintenance',{...x,status:'مكتمل',completed_at:today()},'تحديث حالة');toast('تم إنجاز البلاغ');return window.dispatchEvent(new Event('datachanged'));
   case 'del':return confirmDelete('maintenance',id,'حذف البلاغ؟');
   case 'one':return printA4('أمر صيانة',`<div class="kv"><div><b>العنوان:</b> ${esc(x.title)}</div><div><b>الموقع:</b> ${esc(x.location||'—')}</div><div><b>النوع:</b> ${esc(x.category||'—')}</div><div><b>الأولوية:</b> ${esc(x.priority||'—')}</div><div><b>مقدم البلاغ:</b> ${esc(x.reporter||'—')}</div><div><b>المسؤول:</b> ${esc(x.assignee||'—')}</div><div><b>التاريخ:</b> ${esc(x.date||'—')}</div><div><b>الحالة:</b> ${esc(x.status)}</div><div style="grid-column:1/-1"><b>الوصف:</b> ${esc(x.description||'—')}</div></div>`,{signatures:true});
   case 'print':{const xs=list();return printA4('كشف بلاغات الصيانة',ptable(['#','البلاغ','الموقع','النوع','الأولوية','المسؤول','التاريخ','الحالة'],xs.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.title)}</td><td>${esc(x.location||'')}</td><td>${esc(x.category||'')}</td><td>${esc(x.priority||'')}</td><td>${esc(x.assignee||'')}</td><td>${esc(x.date||'')}</td><td>${esc(x.status)}</td></tr>`).join('')),{landscape:true,subtitle:`عدد البلاغات: ${xs.length}`});}
   case 'csv':return exportCSV('maintenance-'+today()+'.csv',['البلاغ','الموقع','النوع','الأولوية','الوصف','المسؤول','مقدم البلاغ','التاريخ','الحالة','تاريخ الإنجاز'],list().map(x=>[x.title,x.location||'',x.category||'',x.priority||'',x.description||'',x.assignee||'',x.reporter||'',x.date||'',x.status,x.completed_at||'']));
  }};
}
function maintenanceForm(x=null){
 x=x||{};
 openModal(x.id?'تعديل بلاغ صيانة':'بلاغ صيانة جديد',`<div class="form-grid">${field('عنوان البلاغ','title',{required:true,value:x.title})}${field('الموقع / الغرفة','location',{required:true,value:x.location})}${selectField('نوع العطل','category',MAINT_CATS,{value:x.category})}${selectField('الأولوية','priority',['عادية','عاجلة','طارئة'],{value:x.priority||'عادية'})}${field('المسؤول عن التنفيذ','assignee',{value:x.assignee,list:'staff-names',placeholder:'اختر من العاملين أو اكتب'})}${field('مقدم البلاغ','reporter',{value:x.reporter})}${selectField('الحالة','status',MAINT_STATUS,{value:x.status||'جديد'})}${field('التاريخ','date',{type:'date',value:x.date||today()})}</div>${textArea('وصف العطل / ملاحظات','description',{value:x.description})}`,
 async()=>{const st=fv('status');await persist('maintenance',{...x,id:x.id||uid(),title:fv('title'),location:fv('location'),category:fv('category'),priority:fv('priority'),assignee:fv('assignee'),reporter:fv('reporter'),status:st,date:fv('date')||today(),description:fv('description'),completed_at:st==='مكتمل'?(x.completed_at||today()):''},x.id?'تعديل':'إضافة');},{wide:true});
}

/* ----------------------------- طلبات المنتجات ----------------------------- */
const PROD_CATS=['أثاث','مفروشات','أجهزة كهربائية','أدوات نظافة','مطبخ','سباكة وكهرباء','قرطاسية','أخرى'];
const PROD_STATUS=['جديد','قيد المراجعة','تم التوفير','مرفوض'];
const PROD_TONE={'جديد':'warn','قيد المراجعة':'','تم التوفير':'gray','مرفوض':'bad'};
async function pageProducts(v){
 requirePermission(S.user,'product-requests');
 const D=await load('product_requests');
 const F=filt('products');F.q??='';F.st??='';
 const list=()=>D.product_requests.filter(x=>(!F.st||x.status===F.st)&&matchQuery(F.q,[x.product,x.category,x.requester,x.notes])).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 v.innerHTML=pageHead('طلبات المنتجات','تسجيل احتياجات السكن ومتابعة التوريد',`<button class="btn btn-primary" data-act="add">＋ طلب منتج</button><button class="btn btn-secondary" data-act="print">🖨 طباعة</button><button class="btn btn-secondary" data-act="csv">⬇ Excel</button>`)
 +contactPanel('للتواصل بشأن طلبات المنتجات والدعم الفني والبرمجة','لمتابعة التوريد أو الاستفسار عن أي طلب تواصل على أحد الأرقام:')
 +`<div class="stats">${PROD_STATUS.map(s=>stat(s,D.product_requests.filter(x=>x.status===s).length,'طلب','▤',s==='جديد'?'warn':s==='مرفوض'?'bad':'')).join('')}</div><div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالمنتج أو مقدم الطلب" value="${esc(F.q)}"><select class="select-filter" id="fs"><option value="">كل الحالات</option>${PROD_STATUS.map(s=>`<option ${F.st===s?'selected':''}>${s}</option>`).join('')}</select></div><div id="list"></div>`;
 const draw=()=>{const xs=list();$('#list').innerHTML=countLine(xs.length,D.product_requests.length)+table(['المنتج','التصنيف','الكمية','مقدم الطلب','الأولوية','التاريخ','الحالة','ملاحظات','إجراءات'],xs.map(x=>`<tr><td><b>${esc(x.product)}</b></td><td>${esc(x.category||'—')}</td><td>${esc(x.quantity)} ${esc(x.unit||'')}</td><td>${esc(x.requester||'—')}</td><td>${tag(x.priority||'عادية',PRI_TONE[x.priority])}</td><td>${esc(x.date||'—')}</td><td>${tag(x.status,PROD_TONE[x.status])}</td><td>${esc(x.notes||'—')}</td><td class="acts">${['جديد','قيد المراجعة'].includes(x.status)?`<button class="btn btn-sm btn-ok" data-act="ok" data-id="${x.id}">تم التوفير</button>`:''}<button class="btn btn-sm btn-secondary" data-act="edit" data-id="${x.id}">تعديل</button><button class="btn btn-sm btn-danger" data-act="del" data-id="${x.id}">حذف</button></td></tr>`).join(''));};
 draw();$('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#fs').onchange=e=>{F.st=e.target.value;draw();};
 v.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const id=b.dataset.id,x=id&&D.product_requests.find(m=>m.id===id);
  switch(b.dataset.act){
   case 'add':return productForm();
   case 'edit':return productForm(x);
   case 'ok':await persist('product_requests',{...x,status:'تم التوفير'},'تحديث حالة');toast('تم تحديث الحالة');return window.dispatchEvent(new Event('datachanged'));
   case 'del':return confirmDelete('product_requests',id,'حذف الطلب؟');
   case 'print':{const xs=list();return printA4('طلب توريد منتجات',ptable(['#','المنتج','التصنيف','الكمية','مقدم الطلب','الأولوية','التاريخ','الحالة'],xs.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.product)}</td><td>${esc(x.category||'')}</td><td>${esc(x.quantity)} ${esc(x.unit||'')}</td><td>${esc(x.requester||'')}</td><td>${esc(x.priority||'')}</td><td>${esc(x.date||'')}</td><td>${esc(x.status)}</td></tr>`).join('')),{signatures:true,subtitle:`عدد الطلبات: ${xs.length}`});}
   case 'csv':return exportCSV('product-requests-'+today()+'.csv',['المنتج','التصنيف','الكمية','الوحدة','مقدم الطلب','الأولوية','التاريخ','الحالة','ملاحظات'],list().map(x=>[x.product,x.category||'',x.quantity,x.unit||'',x.requester||'',x.priority||'',x.date||'',x.status,x.notes||'']));
  }};
}
function productForm(x=null){
 x=x||{};
 openModal(x.id?'تعديل طلب منتج':'طلب منتج جديد',`<div class="form-grid">${field('اسم المنتج','product',{required:true,value:x.product})}${selectField('التصنيف','category',PROD_CATS,{value:x.category})}${field('الكمية المطلوبة','quantity',{type:'number',required:true,value:x.quantity,attrs:'min="1" step="any"'})}${field('الوحدة','unit',{value:x.unit||'قطعة'})}${field('اسم مقدم الطلب','requester',{value:x.requester})}${selectField('الأولوية','priority',['عادية','عاجلة'],{value:x.priority||'عادية'})}${selectField('الحالة','status',PROD_STATUS,{value:x.status||'جديد'})}${field('التاريخ','date',{type:'date',value:x.date||today()})}</div>${textArea('ملاحظات','notes',{value:x.notes})}`,
 async()=>{const q=Number(fv('quantity'));if(!(q>0))throw Error('أدخل كمية صحيحة');await persist('product_requests',{...x,id:x.id||uid(),product:fv('product'),category:fv('category'),quantity:q,unit:fv('unit'),requester:fv('requester'),priority:fv('priority'),status:fv('status'),date:fv('date')||today(),notes:fv('notes'),created_by:x.created_by||S.user.id},x.id?'تعديل':'إضافة');},{wide:true});
}
