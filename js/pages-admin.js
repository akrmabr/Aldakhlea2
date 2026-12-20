'use strict';
/* =====================================================================
   المخالفات — الزيارات — المستخدمون — التقارير — الإعدادات
   ===================================================================== */
const VIOLATION_TYPES=['تأخر عن موعد الدخول','إزعاج / ضوضاء','إتلاف ممتلكات','دخول زوار بدون إذن','مخالفة نظافة','أخرى'];
const VIOL_STATUS=['مسجلة','إنذار','تمت المعالجة'];
async function pageViolations(v){
 requirePermission(S.user,'violations');
 const D=await load('violations','students');const stu=byId(D.students);
 const F=filt('violations');F.q??='';F.st??='';
 const list=()=>D.violations.filter(x=>(!F.st||x.status===F.st)&&matchQuery(F.q,[x.type,x.action,x.description,stu.get(x.student_id)?.name,stu.get(x.student_id)?.student_no,stu.get(x.student_id)?.national_id])).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 v.innerHTML=pageHead('المخالفات والإنذارات','تسجيل المخالفات والإجراءات المتخذة',`<button class="btn btn-primary" data-act="add">＋ تسجيل مخالفة</button>`)
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالطالب أو نوع المخالفة" value="${esc(F.q)}"><select class="select-filter" id="fs"><option value="">كل الحالات</option>${VIOL_STATUS.map(s=>`<option ${F.st===s?'selected':''}>${s}</option>`).join('')}</select></div><div id="list"></div>`;
 const draw=()=>{const xs=list();$('#list').innerHTML=countLine(xs.length,D.violations.length)+table(['الطالب','الرقم الجامعي','نوع المخالفة','التفاصيل','التاريخ','الإجراء','الحالة','إجراءات'],xs.map(x=>`<tr><td><b>${esc(stu.get(x.student_id)?.name||'—')}</b></td><td>${esc(stu.get(x.student_id)?.student_no||'—')}</td><td>${esc(x.type)}</td><td>${esc(x.description||'—')}</td><td>${esc(x.date)}</td><td>${esc(x.action||'—')}</td><td>${tag(x.status,x.status==='تمت المعالجة'?'gray':x.status==='إنذار'?'bad':'warn')}</td><td class="acts"><button class="btn btn-sm btn-secondary" data-act="edit" data-id="${x.id}">تعديل</button><button class="btn btn-sm btn-danger" data-act="del" data-id="${x.id}">حذف</button></td></tr>`).join(''));};
 draw();$('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#fs').onchange=e=>{F.st=e.target.value;draw();};
 v.onclick=e=>{const b=e.target.closest("[data-act]");if(!b)return;let x=D.violations.find(m=>m.id===b.dataset.id);
  if(b.dataset.act==='del')return confirmDelete('violations',x.id,'حذف سجل المخالفة؟');
  if(!D.students.length)return toast('سجل الطلاب أولاً','err');x=x||{};
  openModal(x.id?'تعديل مخالفة':'تسجيل مخالفة',`<datalist id="vtypes">${VIOLATION_TYPES.map(t=>`<option value="${t}">`).join('')}</datalist>${studentPicker()}<div class="form-grid">${field('نوع المخالفة','type',{required:true,value:x.type,list:'vtypes'})}${field('التاريخ','date',{type:'date',value:x.date||today()})}${field('الإجراء المتخذ','action',{value:x.action})}${selectField('الحالة','status',VIOL_STATUS,{value:x.status||'مسجلة'})}</div>${textArea('تفاصيل','description',{value:x.description})}`,
  async()=>{if(!fv('student_id'))throw Error('اختر الطالب');await persist('violations',{...x,id:x.id||uid(),student_id:fv('student_id'),type:fv('type'),action:fv('action'),status:fv('status'),description:fv('description'),date:fv('date')||today()},x.id?'تعديل':'إضافة');},{wide:true,onOpen:()=>bindStudentPicker(D.students,{selected:x.student_id||''})});};
}
async function pageVisitors(v){
 requirePermission(S.user,'visitors');
 const D=await load('visitors','students');const stu=byId(D.students);
 const F=filt('visitors');F.q??='';F.st??='';
 const list=()=>D.visitors.filter(x=>(!F.st||(F.st==='in'?!x.checkout:!!x.checkout))&&matchQuery(F.q,[x.visitor,x.visitor_id,x.phone,x.relation,x.purpose,stu.get(x.student_id)?.name,stu.get(x.student_id)?.student_no])).sort((a,b)=>String(b.checkin).localeCompare(String(a.checkin)));
 v.innerHTML=pageHead('سجل الزيارات','توثيق الزوار وأوقات الدخول والخروج',`<button class="btn btn-primary" data-act="add">＋ تسجيل زائر</button>`)
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالزائر أو الطالب" value="${esc(F.q)}"><select class="select-filter" id="fs"><option value="">الكل</option><option value="in" ${F.st==='in'?'selected':''}>بالداخل الآن</option><option value="out" ${F.st==='out'?'selected':''}>غادروا</option></select></div><div id="list"></div>`;
 const draw=()=>{const xs=list();$('#list').innerHTML=countLine(xs.length,D.visitors.length)+table(['الزائر','هوية / هاتف','الطالب المستضاف','صلة القرابة','الغرض','الدخول','الخروج','إجراءات'],xs.map(x=>`<tr><td><b>${esc(x.visitor)}</b></td><td dir="ltr" class="ltr">${esc([x.visitor_id,x.phone].filter(Boolean).join(' / ')||'—')}</td><td>${esc(stu.get(x.student_id)?.name||'—')}</td><td>${esc(x.relation||'—')}</td><td>${esc(x.purpose||'—')}</td><td>${dtStr(x.checkin)}</td><td>${x.checkout?dtStr(x.checkout):tag('بالداخل','warn')}</td><td class="acts">${x.checkout?'':`<button class="btn btn-sm btn-ok" data-act="out" data-id="${x.id}">تسجيل خروج</button>`}<button class="btn btn-sm btn-danger" data-act="del" data-id="${x.id}">حذف</button></td></tr>`).join(''));};
 draw();$('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#fs').onchange=e=>{F.st=e.target.value;draw();};
 v.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const x=D.visitors.find(m=>m.id===b.dataset.id);
  if(b.dataset.act==='del')return confirmDelete('visitors',x.id,'حذف سجل الزيارة؟');
  if(b.dataset.act==='out'){await persist('visitors',{...x,checkout:new Date().toISOString()},'تسجيل خروج زائر');toast('تم تسجيل الخروج');return window.dispatchEvent(new Event('datachanged'));}
  if(!D.students.length)return toast('سجل الطلاب أولاً','err');
  openModal('تسجيل زائر',`<div class="form-grid">${field('اسم الزائر','visitor',{required:true})}${field('رقم الهوية','visitor_id',{type:'tel'})}${field('هاتف الزائر','phone',{type:'tel'})}${field('صلة القرابة','relation')}</div>${studentPicker('الطالب المستضاف')}${field('الغرض من الزيارة','purpose')}`,
  async()=>{if(!fv('student_id'))throw Error('اختر الطالب المستضاف');await persist('visitors',{id:uid(),visitor:fv('visitor'),visitor_id:digits(fv('visitor_id')),phone:digits(fv('phone')),relation:fv('relation'),student_id:fv('student_id'),purpose:fv('purpose'),checkin:new Date().toISOString(),checkout:null});},{wide:true,onOpen:()=>bindStudentPicker(D.students)});};
}

/* ----------------------------- المستخدمون ----------------------------- */
async function pageUsers(v){
 requirePermission(S.user,'users');
 const D=await load('users');
 v.innerHTML=pageHead('المستخدمون والصلاحيات','إنشاء حسابات الموظفين وتحديد دور كل مستخدم',`<button class="btn btn-primary" data-act="add">＋ مستخدم جديد</button>`)
 +`<div class="notice">الأدوار: <b>مدير النظام</b> (كل الصلاحيات) — <b>موظف التسجيل</b> (الطلاب والمباني والتسكين) — <b>محاسب</b> (الحسابات) — <b>مشرف السكن</b> (العاملون والصيانة والمنتجات والمخالفات والزيارات) — <b>مشاهدة فقط</b>.</div>`
 +table(['الاسم','اسم المستخدم','الدور','الحالة','إجراءات'],D.users.map(x=>`<tr><td><b>${esc(x.name)}</b>${x.id===S.user.id?' <span class="muted">(أنت)</span>':''}</td><td dir="ltr" class="ltr">${esc(x.username)}</td><td>${esc(ROLE_LABELS[x.role]||x.role)}</td><td>${tag(x.enabled?'فعال':'معطل',x.enabled?'':'bad')}</td><td class="acts"><button class="btn btn-sm btn-secondary" data-act="edit" data-id="${x.id}">تعديل</button><button class="btn btn-sm btn-secondary" data-act="toggle" data-id="${x.id}">${x.enabled?'تعطيل':'تفعيل'}</button><button class="btn btn-sm btn-secondary" data-act="pw" data-id="${x.id}">كلمة المرور</button><button class="btn btn-sm btn-danger" data-act="del" data-id="${x.id}">حذف</button></td></tr>`).join(''));
 const otherAdmins=id=>D.users.filter(u=>u.id!==id&&u.role==='admin'&&u.enabled).length;
 v.onclick=async e=>{const b=e.target.closest('[data-act]');if(!b)return;const x=D.users.find(u=>u.id===b.dataset.id);
  switch(b.dataset.act){
   case 'add':return userForm(null,D.users);
   case 'edit':return userForm(x,D.users,otherAdmins(x.id)>0);
   case 'toggle':if(x.id===S.user.id)return toast('لا يمكن تعطيل حسابك الحالي','err');if(x.role==='admin'&&x.enabled&&!otherAdmins(x.id))return toast('لا يمكن تعطيل آخر مدير للنظام','err');await persist('users',{...x,enabled:!x.enabled},'تغيير حالة مستخدم');toast('تم التحديث');return window.dispatchEvent(new Event('datachanged'));
   case 'pw':return passwordForm(x);
   case 'del':if(x.id===S.user.id)return toast('لا يمكن حذف حسابك الحالي','err');if(x.role==='admin'&&!otherAdmins(x.id))return toast('لا يمكن حذف آخر مدير للنظام','err');return confirmDelete('users',x.id,`حذف المستخدم «${x.name}»؟`);
  }};
}
function userForm(x,users,canChangeAdmin=true){
 x=x||{};const roles=Object.entries(ROLE_LABELS).map(([value,label])=>({value,label}));
 openModal(x.id?'تعديل مستخدم':'إضافة مستخدم',`<div class="form-grid">${field('الاسم','name',{required:true,value:x.name})}${field('اسم المستخدم','username',{required:true,value:x.username,attrs:'dir="ltr" autocomplete="off"'})}${x.id?'':field('كلمة المرور (8 أحرف على الأقل)','password',{type:'password',required:true,attrs:'autocomplete="new-password"'})}${selectField('الدور','role',roles,{value:x.role||'registrar'})}</div>`,
 async()=>{const username=fv('username'),role=fv('role');if(users.some(u=>u.id!==x.id&&u.username.toLowerCase()===username.toLowerCase()))throw Error('اسم المستخدم مستخدم مسبقاً');
  if(x.id){if(x.role==='admin'&&role!=='admin'&&!canChangeAdmin)throw Error('لا يمكن تغيير دور آخر مدير للنظام');await persist('users',{...x,name:fv('name'),username,role},'تعديل مستخدم');if(x.id===S.user.id){S.user={...S.user,name:fv('name'),username,role};applyUserUI();}return;}
  const pw=$('#modal-form').elements.password.value;if(pw.length<8)throw Error('كلمة المرور يجب أن تكون 8 أحرف على الأقل');const h=await hashPassword(pw);
  await persist('users',{id:uid(),name:fv('name'),username,role,enabled:true,salt:h.salt,password_hash:h.hash,created_at:new Date().toISOString()},'إضافة مستخدم');});
}
function passwordForm(x,{ownAccount=false}={}){
 openModal('تغيير كلمة المرور — '+x.name,`${ownAccount?field('كلمة المرور الحالية','old',{type:'password',required:true,attrs:'autocomplete="current-password"'}):''}${field('كلمة المرور الجديدة (8 أحرف على الأقل)','password',{type:'password',required:true,attrs:'autocomplete="new-password"'})}${field('تأكيد كلمة المرور الجديدة','password2',{type:'password',required:true,attrs:'autocomplete="new-password"'})}`,
 async()=>{const f=$('#modal-form').elements,pw=f.password.value;if(ownAccount&&!await verifyPassword(f.old.value,x))throw Error('كلمة المرور الحالية غير صحيحة');if(pw.length<8)throw Error('كلمة المرور يجب أن تكون 8 أحرف على الأقل');if(pw!==f.password2.value)throw Error('تأكيد كلمة المرور غير مطابق');const h=await hashPassword(pw);const n={...x,salt:h.salt,password_hash:h.hash};await persist('users',n,'تغيير كلمة مرور');if(x.id===S.user.id)S.user=n;},{refresh:false,successMsg:'تم تغيير كلمة المرور'});
}

/* ------------------------------- التقارير ------------------------------- */
async function pageReports(v){
 requirePermission(S.user,'reports');
 const D=await load('students','rooms','buildings','beds','allocations','payments','expenses','invoices','maintenance','violations','visitors','employees');
 const F=filt('reports');F.from??='';F.to??='';
 const inR=d=>(!F.from||String(d||'')>=F.from)&&(!F.to||String(d||'')<=F.to);
 const pays=D.payments.filter(p=>inR(p.date)),exps=D.expenses.filter(p=>inR(p.date));
 const cap=D.beds.length,act=activeAllocs(D.allocations),occ=act.length,inc=sum(pays,p=>p.amount),out=sum(exps,p=>p.amount),cur=S.settings.currency||'';
 const showFin=hasPerm('finance');
 const perBuilding=D.buildings.map(b=>{const rs=D.rooms.filter(r=>r.building_id===b.id),c=D.beds.filter(x=>rs.some(r=>r.id===x.room_id)).length,u=act.filter(a=>rs.some(r=>r.id===a.room_id)).length;return {name:b.name,rooms:rs.length,cap:c,used:u};});
 const months=[];for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);const k=`${d.getFullYear()}-${pad2(d.getMonth()+1)}`;months.push({k,v:sum(D.payments.filter(p=>String(p.date||'').startsWith(k)),p=>p.amount)});}
 const maxM=Math.max(1,...months.map(m=>m.v));
 const debts=D.students.map(s=>({s,rest:sum(D.invoices.filter(i=>i.student_id===s.id),i=>invoiceInfo(i,D.payments).rest)})).filter(x=>x.rest>0).sort((a,b)=>b.rest-a.rest);
 const byTitle={};D.employees.filter(e=>e.active!==false).forEach(e=>{const t=e.job_title||'غير محدد';byTitle[t]=(byTitle[t]||0)+1;});
 v.innerHTML=pageHead('التقارير والإحصائيات','مؤشرات الإشغال والمالية والخدمات',`<button class="btn btn-primary" data-act="print">🖨 طباعة تقرير شامل</button>`)
 +(showFin?`<div class="toolbar"><label class="inline-label">من تاريخ <input type="date" id="rf" value="${F.from}"></label><label class="inline-label">إلى تاريخ <input type="date" id="rt" value="${F.to}"></label><button class="btn btn-secondary" data-act="clear-range">كل الفترات</button></div>`:'')
 +`<div class="stats">${stat('عدد الطلاب',D.students.length,`${act.length} مقيم`,'♙')}${stat('نسبة الإشغال',cap?Math.round(occ/cap*100)+'%':'0%',`${occ} من ${cap} سريراً`,'⌂','teal')}${showFin?stat('الإيرادات',fmt(inc),esc(cur)+(F.from||F.to?' — في الفترة':''),'↙')+stat('صافي الحركة',fmt(inc-out),`المصروفات ${fmt(out)}`,'◈'):stat('العاملون',D.employees.length,'مسجل','♧')+stat('بلاغات الصيانة',D.maintenance.length,'إجمالي','⚒')}</div>`
 +`<div class="grid-2"><div class="panel"><h3>الإشغال حسب المبنى</h3>${table(['المبنى','الغرف','الأسرة','المشغول','النسبة'],perBuilding.map(b=>`<tr><td>${esc(b.name)}</td><td>${b.rooms}</td><td>${b.cap}</td><td>${b.used}</td><td>${b.cap?Math.round(b.used/b.cap*100):0}%</td></tr>`).join(''))}</div>${showFin?`<div class="panel"><h3>التحصيل في آخر 6 أشهر</h3><div class="mbars">${months.map(m=>`<div class="mbar"><span class="mv">${fmt(m.v)}</span><div class="col"><i style="height:${Math.round(m.v/maxM*100)}%"></i></div><span class="ml">${m.k}</span></div>`).join('')}</div></div>`:`<div class="panel"><h3>العاملون حسب الوظيفة</h3>${table(['الوظيفة','العدد'],Object.entries(byTitle).map(([t,n])=>`<tr><td>${esc(t)}</td><td>${n}</td></tr>`).join(''))}</div>`}</div>`
 +(showFin?`<div class="panel"><h3>الطلاب المتأخرون في السداد</h3>${table(['الطالب','الرقم الجامعي','المبلغ المتبقي'],debts.slice(0,15).map(d=>`<tr><td>${esc(d.s.name)}</td><td>${esc(d.s.student_no)}</td><td>${fmt(d.rest)} ${esc(cur)}</td></tr>`).join(''))}${debts.length>15?`<p class="muted">يعرض أعلى 15 من أصل ${debts.length}</p>`:''}<button class="btn btn-secondary" data-act="debts-csv">⬇ تصدير القائمة كاملة</button></div>`:'')
 +`<div class="grid-2" style="margin-top:14px"><div class="panel"><h3>ملخص المنشأة</h3><p>المباني: <b>${D.buildings.length}</b> — الغرف: <b>${D.rooms.length}</b> — الأسرة: <b>${cap}</b></p><p>التسكين النشط: <b>${occ}</b> — الأسرة الشاغرة: <b>${Math.max(0,cap-occ)}</b></p><p>العاملون النشطون: <b>${D.employees.filter(e=>e.active!==false).length}</b></p></div><div class="panel"><h3>ملخص الخدمات</h3><p>بلاغات صيانة مفتوحة: <b>${D.maintenance.filter(m=>m.status!=='مكتمل').length}</b> من ${D.maintenance.length}</p><p>المخالفات: <b>${D.violations.length}</b> — الزيارات: <b>${D.visitors.length}</b></p></div></div>`;
 if(showFin){$('#rf').onchange=e=>{F.from=e.target.value;render();};$('#rt').onchange=e=>{F.to=e.target.value;render();};}
 v.onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;
  switch(b.dataset.act){
   case 'clear-range':F.from=F.to='';return render();
   case 'debts-csv':return exportCSV('debts-'+today()+'.csv',['الطالب','الرقم الجامعي','الرقم الوطني','المتبقي'],debts.map(d=>[d.s.name,csvText(d.s.student_no),csvText(d.s.national_id),d.rest]));
   case 'print':return printA4('التقرير الإداري الشامل',`<h3>الإشغال والسكن</h3>${ptable(['المبنى','الغرف','الأسرة','المشغول','النسبة'],perBuilding.map(b=>`<tr><td>${esc(b.name)}</td><td>${b.rooms}</td><td>${b.cap}</td><td>${b.used}</td><td>${b.cap?Math.round(b.used/b.cap*100):0}%</td></tr>`).join(''))}<p>الطلاب: ${D.students.length} — المقيمون: ${occ} من ${cap} سريراً — العاملون النشطون: ${D.employees.filter(e=>e.active!==false).length}</p>${showFin?`<h3>الحسابات${F.from||F.to?` (من ${F.from||'—'} إلى ${F.to||'—'})`:''}</h3><table><tr class="tot"><td>الإيرادات: ${fmt(inc)} ${esc(cur)}</td><td>المصروفات: ${fmt(out)} ${esc(cur)}</td><td>الصافي: ${fmt(inc-out)} ${esc(cur)}</td></tr></table><p>إجمالي المستحقات غير المسددة: <b>${fmt(sum(D.invoices,i=>invoiceInfo(i,D.payments).rest))} ${esc(cur)}</b></p>`:''}<h3>الخدمات</h3><p>بلاغات الصيانة: ${D.maintenance.length} (مفتوحة ${D.maintenance.filter(m=>m.status!=='مكتمل').length}) — المخالفات: ${D.violations.length} — الزيارات: ${D.visitors.length}</p>`,{signatures:true});
  }};
}

/* ------------------------------- الإعدادات ------------------------------- */
async function pageSettings(v){
 requirePermission(S.user,'settings');
 const st=S.settings,est=await DB.estimate(),meta=await DB.get('settings','meta');
 const brand=await DB.get('settings','branding')||{id:'branding',logo:''};
 const usage=est?.usage?`${(est.usage/1048576).toFixed(1)} ميجابايت مستخدمة`:'مساحة التخزين المحلية';
 v.innerHTML=pageHead('الإعدادات والنسخ الاحتياطي','بيانات المؤسسة وهوية المستندات والطباعة وحماية البيانات')
 +`<div class="grid-2"><div class="panel"><h3>هوية المؤسسة</h3>${field('اسم المؤسسة / السكن','facility',{value:S.facility,placeholder:'اكتب اسم المؤسسة أو الداخلية'})}
 <div class="field"><label>شعار المؤسسة</label><input type="file" id="brand-logo-file" accept="image/png,image/jpeg,image/webp"><small class="muted">PNG أو JPG أو WEBP — بحد أقصى 1.2 ميجابايت.</small></div>
 <div style="display:flex;align-items:center;gap:14px;padding:12px;border:1px solid var(--line,#ddd);border-radius:12px;margin:12px 0"><img id="brand-logo-preview" src="${LOGO_DATA}" alt="معاينة الشعار" style="width:76px;height:76px;object-fit:contain"><b id="brand-name-preview">${esc(S.facility)}</b></div>
 <button class="btn btn-primary" id="save-brand">حفظ هوية المؤسسة</button><p class="muted">اسم التطبيق ثابت: إدارة السكن. الاسم والشعار هنا خاصان بالمؤسسة ويظهران في الواجهة والمطبوعات.</p></div>
 <div class="panel"><h3>إعدادات الطباعة</h3><div class="form-grid">${field('العملة الافتراضية','currency',{value:st.currency})}${selectField('عرض ورق الإيصال','paper_width',['58mm','80mm'],{value:st.paper_width})}</div>${field('نص أسفل الإيصال','receipt_footer',{value:st.receipt_footer,placeholder:'شكراً لكم'})}<button class="btn btn-primary" id="save-set">حفظ إعدادات الطباعة</button></div>
 <div class="panel" style="grid-column:1/-1"><h3>☁ المزامنة السحابية (Supabase)</h3>${cloudPanelHTML()}</div>
 <div class="panel"><h3>النسخ الاحتياطي</h3><p class="muted">بياناتك محفوظة على هذا الجهاز فقط. نزّل نسخة احتياطية أسبوعياً على الأقل، وانقلها إلى فلاش أو بريدك. ${meta?.last_backup?`<br>آخر نسخة: <b>${dtStr(meta.last_backup)}</b>`:'<br><b style="color:#c94d4a">لم تؤخذ أي نسخة بعد</b>'}</p><div class="head-actions"><button class="btn btn-primary" id="backup">⬇ تنزيل نسخة احتياطية</button><label class="btn btn-secondary">⬆ استعادة نسخة<input type="file" id="restore" accept="application/json,.json" hidden></label></div></div>
 <div class="panel"><h3>التخزين على هذا الجهاز</h3><p>قاعدة البيانات: <b>IndexedDB</b> — ${usage}</p><p class="muted" id="storage-result">لا تحذف بيانات المتصفح أو التطبيق حتى لا تفقد السجلات.</p><button class="btn btn-secondary" id="persist-storage">طلب حماية البيانات من الإزالة التلقائية</button></div>
 <div class="panel"><h3>سجل العمليات</h3><p class="muted">آخر العمليات التي نُفذت على النظام واسم المستخدم.</p><button class="btn btn-secondary" id="audit-btn">عرض سجل العمليات</button></div></div>`
 +`<div class="panel about"><img src="${LOGO_DATA}" alt="شعار المؤسسة"><div><h3>إدارة السكن — الإصدار ${APP_VERSION}</h3><p class="muted">${esc(S.facility)} — يعمل دون اتصال بالإنترنت وتُحفظ البيانات محلياً.</p><p>للدعم الفني والبرمجة والتواصل:</p><div class="contact-numbers">${SUPPORT_PHONES.map(n=>`<span class="contact-item"><a class="call" href="tel:${n}" dir="ltr">📞 ${n}</a><a class="wa" href="${waLink(n)}" target="_blank" rel="noopener">واتساب</a></span>`).join('')}</div></div></div>
 <div class="panel danger-zone"><h3>منطقة الخطر</h3><p class="muted">مسح جميع بيانات التشغيل مع الإبقاء على المستخدمين والإعدادات. خذ نسخة احتياطية أولاً.</p><button class="btn btn-danger" id="wipe">مسح بيانات التشغيل</button></div>`;
 bindCloudPanel(v);
 $('#brand-logo-file').onchange=e=>{const file=e.target.files?.[0];if(!file)return;if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>1258291){toast('اختر صورة PNG أو JPG أو WEBP بحجم لا يتجاوز 1.2 ميجابايت','err');e.target.value='';return;}const r=new FileReader();r.onload=()=>$('#brand-logo-preview').src=r.result;r.readAsDataURL(file);};
 $('#save-brand').onclick=async()=>{const name=fv2('facility');if(!name)return toast('اكتب اسم المؤسسة أولاً','err');let logo=brand.logo||'';const file=$('#brand-logo-file').files?.[0];if(file)logo=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('تعذرت قراءة الشعار'));r.readAsDataURL(file);});S.facility=name;S.branding={logo};setBrandLogo(logo||DEFAULT_LOGO_DATA);await DB.batch([['put','settings',{id:'facility',name}],['put','settings',{id:'branding',logo}]]);applyUserUI();$('#brand-logo-preview').src=LOGO_DATA;$('#brand-name-preview').textContent=name;toast('تم حفظ هوية المؤسسة');};
 $('#save-set').onclick=async()=>{S.settings={...S.settings,currency:fv2('currency'),paper_width:fv2('paper_width'),receipt_footer:fv2('receipt_footer')};await DB.save('settings',{id:'printing',...S.settings});toast('تم حفظ إعدادات الطباعة');};
 $('#backup').onclick=async()=>{const data=await DB.exportAll();download('housing-backup-'+today()+'.json',JSON.stringify(data));await DB.save('settings',{id:'meta',last_backup:new Date().toISOString()});toast('تم تنزيل النسخة الاحتياطية');pageSettings(v);};
 $('#restore').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const d=JSON.parse(await file.text());if(d?.app!=='student-housing-manager')throw Error('ملف النسخة غير صالح');if(!await askConfirm('سيتم دمج بيانات النسخة مع السجلات الحالية (السجلات المتطابقة تُستبدل). هل تتابع؟',{ok:'متابعة',danger:false}))return;const n=await DB.importAll(d);await loadSettings();toast(`اكتملت الاستعادة (${n} سجل)`);render();}catch(err){toast(err.message||'ملف النسخة غير صالح','err');}finally{e.target.value='';}};
 $('#persist-storage').onclick=async()=>{const ok=await DB.persistStorage();$('#storage-result').textContent=ok?'تم منح التطبيق تخزيناً دائماً.':'لم يمنح المتصفح التخزين الدائم؛ حافظ على نسخة احتياطية دورية.';};
 $('#audit-btn').onclick=async()=>{const a=(await DB.all('audit')).sort((x,y)=>String(y.at).localeCompare(String(x.at))).slice(0,200);openModal('سجل العمليات (آخر 200)',table(['الوقت','المستخدم','العملية','الجدول'],a.map(x=>`<tr><td>${dtStr(x.at)}</td><td>${esc(x.user_name)}</td><td>${esc(x.action)}</td><td>${esc(x.table)}</td></tr>`).join('')),null,{hideSave:true,wide:true,refresh:false});};
 $('#wipe').onclick=async()=>{if(!await askConfirm('سيتم حذف كل بيانات التشغيل نهائياً. هل أنت متأكد؟',{ok:'متابعة'}))return;openModal('تأكيد المسح النهائي',`<p>للتأكيد اكتب كلمة <b>مسح</b> في الحقل:</p>${field('كلمة التأكيد','confirm_word',{required:true})}`,async()=>{if(fv('confirm_word')!=='مسح')throw Error('كلمة التأكيد غير صحيحة');await DB.clearOperational();await audit('مسح بيانات التشغيل','all',{id:null});},{saveText:'مسح نهائي',successMsg:'تم مسح بيانات التشغيل'});};
}
const fv2=id=>String(document.getElementById('f-'+id)?.value??'').trim();

function cloudPanelHTML(){
 const s=Cloud.status();
 if(!Cloud.enabled())return `<p class="muted" style="line-height:1.9">الجهاز غير مرتبط بالسحابة، لذلك تُحفظ البيانات على هذا الجهاز فقط. اربطه بحساب السحابة لتظهر نفس البيانات على أي هاتف آخر ولحفظ نسخة آمنة خارج الجهاز.</p><div class="head-actions"><button class="btn btn-primary" id="cloud-link">☁ ربط بحساب السحابة</button></div>`;
 const tone={ok:'',syncing:'warn',offline:'warn',idle:'warn',error:'bad'}[s.state]||'gray';
 const lab={ok:'متزامن',syncing:'جاري المزامنة',offline:'غير متصل',idle:'جاهز',error:'خطأ'}[s.state]||s.state;
 return `<div class="cloud-state">${tag(lab,tone)}<span class="muted">الحساب: <b dir="ltr">${esc(Cloud.email()||'—')}</b></span><span class="muted">آخر مزامنة: <b>${s.last?dtStr(s.last):'—'}</b></span><span class="muted">تغييرات بانتظار الرفع: <b>${s.pending||0}</b></span></div>${s.msg&&s.state!=='ok'?`<div class="notice">${esc(s.msg)}</div>`:''}<div class="head-actions"><button class="btn btn-primary" id="cloud-sync">⟳ مزامنة الآن</button><button class="btn btn-danger" id="cloud-unlink">فصل هذا الجهاز عن السحابة</button></div><p class="muted" style="margin-top:10px">الفصل لا يحذف أي بيانات من السحابة أو من هذا الجهاز.</p>`;
}
function bindCloudPanel(v){
 const l=$('#cloud-link');if(l)l.onclick=()=>cloudLinkModal();
 const sy=$('#cloud-sync');if(sy)sy.onclick=async()=>{sy.disabled=true;await Cloud.sync({manual:true});if(S.page==='settings')pageSettings(v);};
 const un=$('#cloud-unlink');if(un)un.onclick=async()=>{if(!await askConfirm('فصل هذا الجهاز عن السحابة؟ ستبقى البيانات الحالية على الجهاز لكن لن تتزامن مع الأجهزة الأخرى، وأي تغييرات لم تُرفع بعد ستضيع من قائمة الرفع.',{ok:'نعم، افصل'}))return;await Cloud.unlink();toast('تم فصل الجهاز عن السحابة');pageSettings(v);};
}
