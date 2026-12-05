'use strict';
/* =====================================================================
   أدوات عامة: عناصر الواجهة، النوافذ، البحث العربي، التصدير
   (سكربتات عادية غير module حتى يعمل التطبيق بالنقر المزدوج على index.html دون إنترنت)
   ===================================================================== */
const SUPPORT_PHONES=['0121164581','0969696787'];
const waLink=n=>'https://wa.me/249'+String(n).replace(/^0/,'');
const APP_VERSION='2.0.0';

/* الحالة العامة للتطبيق */
const S={user:null,facility:'السكن الطلابي',page:'dashboard',settings:{currency:'جنيه',paper_width:'80mm',receipt_footer:''},filters:{}};

const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const fmt=n=>nf.format(Number(n)||0);
const pad2=n=>String(n).padStart(2,'0');
const dateStr=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const today=()=>dateStr(new Date());
const dtStr=iso=>{if(!iso)return '—';const d=new Date(iso);return isNaN(d)?String(iso):`${dateStr(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;};
const uid=()=>(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
const debounce=(fn,ms=120)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};
const byId=arr=>{const m=new Map();for(const x of arr)m.set(x.id,x);return m;};
const sum=(arr,f)=>arr.reduce((n,x)=>n+(Number(f(x))||0),0);

/* توحيد الأرقام والحروف العربية لتحسين البحث */
const digits=s=>String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const norm=s=>digits(s).toLowerCase().replace(/[ً-ٰٟـ]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ؤ/g,'و').replace(/ئ/g,'ي').trim();
function matchQuery(q,values){const t=norm(q).split(/\s+/).filter(Boolean);if(!t.length)return true;const hay=norm(values.filter(v=>v!=null&&v!=='').join(' '));return t.every(x=>hay.includes(x));}

let toastTimer;
function toast(msg,type='ok'){const t=$('#toast');t.textContent=msg;t.className='toast show '+type;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3400);}

/* ---------- مكونات HTML ---------- */
const pageHead=(title,sub,action='')=>`<div class="page-head"><div><h2>${title}</h2><p>${sub||''}</p></div><div class="head-actions">${action}</div></div>`;
const stat=(label,value,foot,icon,tone='')=>`<div class="stat ${tone}"><div class="stat-head"><span>${label}</span><span class="stat-icon">${icon}</span></div><div class="stat-num">${value}</div><div class="stat-foot">${foot||'&nbsp;'}</div></div>`;
const table=(head,rows,{id='',cls=''}={})=>`<div class="table-card ${cls}"><table class="data-table" ${id?`id="${id}"`:''}><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows||`<tr><td class="empty" colspan="${head.length}">لا توجد بيانات لعرضها</td></tr>`}</tbody></table></div>`;
const tag=(text,tone='')=>`<span class="tag ${tone}">${esc(text)}</span>`;
function field(label,name,o={}){const {type='text',required=false,value='',placeholder='',hint='',list='',attrs=''}=o;return `<div class="field"><label for="f-${name}">${label}${required?' <i class="req">*</i>':''}</label><input id="f-${name}" name="${name}" type="${type}" ${type==='tel'?'dir="ltr"':''} ${required?'required':''} ${list?`list="${list}"`:''} placeholder="${esc(placeholder)}" value="${esc(value)}" ${attrs}>${hint?`<small class="hint">${hint}</small>`:''}</div>`;}
function selectField(label,name,options,o={}){const {value='',required=false,attrs=''}=o;const opts=options.map(x=>typeof x==='string'?{value:x,label:x}:x);return `<div class="field"><label for="f-${name}">${label}${required?' <i class="req">*</i>':''}</label><select id="f-${name}" name="${name}" ${required?'required':''} ${attrs}>${opts.map(x=>`<option value="${esc(x.value)}" ${String(x.value)===String(value)?'selected':''}>${esc(x.label)}</option>`).join('')}</select></div>`;}
function textArea(label,name,o={}){const {value='',placeholder='',rows=2}=o;return `<div class="field"><label for="f-${name}">${label}</label><textarea id="f-${name}" name="${name}" rows="${rows}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></div>`;}
/* قراءة قيمة من نموذج النافذة المفتوحة */
const fv=n=>{const e=$('#modal-form').elements[n];return e?String(e.value??'').trim():'';};

/* ---------- النافذة المنبثقة ---------- */
function openModal(title,body,onSave,o={}){
 const d=$('#modal'),form=$('#modal-form');
 $('#modal-title').textContent=title;$('#modal-kicker').textContent=o.kicker||'إدارة السكن';
 $('#modal-body').innerHTML=body;d.classList.toggle('wide',!!o.wide);
 $('#modal-foot').innerHTML=(o.hideSave?'':`<button type="submit" class="btn btn-primary" id="save-modal">${o.saveText||'حفظ'}</button>`)+`<button type="button" class="btn btn-secondary" id="cancel-modal">${o.hideSave?'إغلاق':'إلغاء'}</button>`;
 $('#cancel-modal').onclick=()=>d.close();$('#modal-x').onclick=()=>d.close();
 form.onsubmit=async e=>{
  e.preventDefault();if(o.hideSave||!onSave)return;
  if(!form.checkValidity()){form.reportValidity();return;}
  const btn=$('#save-modal');btn.disabled=true;
  try{const r=await onSave();d.close();if(o.successMsg!==false)toast(o.successMsg||'تم الحفظ بنجاح');if(o.refresh!==false)window.dispatchEvent(new Event('datachanged'));if(o.after)o.after(r);}
  catch(err){toast(err.message||'حدث خطأ غير متوقع','err');btn.disabled=false;}
 };
 if(!d.open)d.showModal();
 $('.modal-scroll').scrollTop=0;
 if(o.onOpen)o.onOpen(form);
 $$('.lookup',form).forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault();}));
}
function closeModal(){const d=$('#modal');if(d.open)d.close();}

function askConfirm(msg,{ok='تأكيد',danger=true,title='تأكيد العملية'}={}){
 return new Promise(res=>{const d=$('#confirm');$('#confirm-title').textContent=title;$('#confirm-msg').textContent=msg;const b=$('#confirm-ok');b.textContent=ok;b.className='btn '+(danger?'btn-danger-solid':'btn-primary');
  let settled=false;const done=v=>{if(settled)return;settled=true;if(d.open)d.close();res(v);};
  b.onclick=()=>done(true);$('#confirm-cancel').onclick=()=>done(false);d.oncancel=()=>done(false);d.onclose=()=>done(false);d.showModal();});
}

/* معاينة الطباعة داخل التطبيق (لا تعتمد على النوافذ المنبثقة) */
function previewPrint(title,html){
 const d=$('#preview'),fr=$('#preview-frame');$('#preview-title').textContent=title;fr.srcdoc=html;
 $('#preview-print').onclick=()=>{try{fr.contentWindow.focus();fr.contentWindow.print();}catch(e){toast('تعذر بدء الطباعة من هذا المتصفح','err');}};
 $('#preview-close').onclick=()=>d.close();if(!d.open)d.showModal();
}

/* ---------- تنزيل وتصدير ---------- */
function download(name,data,type='application/json'){const blob=new Blob([data],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);}
/* التصدير بصيغة CSV يفتح مباشرة في Excel؛ الأعمدة النصية (هاتف/رقم) تحفظ الصفر الأول */
const csvText=v=>v?`="${String(v).replace(/"/g,'')}"`:'';
function exportCSV(name,headers,rows){const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;download(name,'﻿'+[headers,...rows].map(r=>r.map(q).join(',')).join('\r\n'),'text/csv;charset=utf-8');toast('تم تصدير الملف');}

/* ---------- منتقي الطالب (بحث بالاسم / الرقم الجامعي / الرقم الوطني) ---------- */
function studentPicker(label='الطالب'){
 return `<div class="field picker"><label>${label} <i class="req">*</i> <span class="hint-inline">— ابحث بالاسم أو الرقم الجامعي أو الرقم الوطني</span></label><input type="search" class="lookup" id="student-lookup" autocomplete="off" placeholder="🔍 اكتب للبحث عن الطالب..."><select name="student_id" id="student-choice" required></select><small class="hint" id="student-match-count"></small></div>`;
}
function bindStudentPicker(students,{selected='',onChange}={}){
 const input=$('#student-lookup'),sel=$('#student-choice'),cnt=$('#student-match-count');if(!input||!sel)return;
 const lab=s=>`${s.name} — جامعي: ${s.student_no||'—'} — وطني: ${s.national_id||'—'}`;
 let current=selected;
 const draw=()=>{
  const q=input.value,m=students.filter(s=>matchQuery(q,[s.name,s.student_no,s.national_id,s.phone]));
  const keep=m.some(s=>s.id===sel.value)?sel.value:(m.some(s=>s.id===current)?current:'');
  const ph=(m.length!==1)?`<option value="">${m.length?'— اختر الطالب من القائمة —':'لا توجد نتائج مطابقة'}</option>`:'';
  sel.innerHTML=ph+m.map(s=>`<option value="${esc(s.id)}">${esc(lab(s))}</option>`).join('');
  sel.value=keep||(m.length===1?m[0].id:'');
  sel.size=(q&&m.length>1)?Math.min(m.length+1,6):1;
  cnt.textContent=students.length?(q?`${m.length} نتيجة من أصل ${students.length} طالب`:`${students.length} طالب مسجل`):'لا يوجد طلاب مسجلون';
  current=sel.value;if(onChange)onChange(sel.value);
 };
 input.addEventListener('input',draw);
 sel.addEventListener('change',()=>{current=sel.value;if(onChange)onChange(sel.value);});
 draw();
}

/* أيام الأسبوع (يبدأ بالسبت) */
const WEEK_DAYS=[['sat','السبت'],['sun','الأحد'],['mon','الإثنين'],['tue','الثلاثاء'],['wed','الأربعاء'],['thu','الخميس'],['fri','الجمعة']];
const DAY_LABEL=Object.fromEntries(WEEK_DAYS);
const todayKey=()=>['sun','mon','tue','wed','thu','fri','sat'][new Date().getDay()];
const daysText=ds=>(ds&&ds.length)?WEEK_DAYS.filter(([k])=>ds.includes(k)).map(([,l])=>l).join('، '):'—';

/* بطاقة أرقام الدعم الفني والبرمجة والتواصل */
const contactPanel=(heading,desc)=>`<div class="panel contact-panel"><div><h3>${heading}</h3><p>${desc}</p></div><div class="contact-numbers">${SUPPORT_PHONES.map(n=>`<span class="contact-item"><a class="call" href="tel:${n}" dir="ltr">📞 ${n}</a><a class="wa" href="${waLink(n)}" target="_blank" rel="noopener" title="مراسلة عبر واتساب">واتساب</a></span>`).join('')}</div></div>`;
