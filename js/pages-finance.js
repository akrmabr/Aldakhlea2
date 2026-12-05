'use strict';
/* =====================================================================
   الحسابات والمدفوعات: الفواتير — المدفوعات والإيصالات — المصروفات — كشف حساب الطالب
   ===================================================================== */
const PAY_METHODS=['نقداً','تحويل بنكي','إيداع','بنكك / تطبيق','أخرى'];
const EXP_CATS=['صيانة','كهرباء ومياه','نظافة','مرتبات وأجور','مشتريات','أخرى'];
async function pageFinance(v){
 requirePermission(S.user,'finance');
 const D=await load('payments','students','invoices','expenses');
 const F=filt('finance');F.tab??='invoices';F.q??='';F.inv??='';
 const stu=byId(D.students),inv=byId(D.invoices),cur=S.settings.currency||'';
 const totalIn=sum(D.payments,p=>p.amount),totalOut=sum(D.expenses,p=>p.amount),due=sum(D.invoices,i=>invoiceInfo(i,D.payments).rest);
 v.innerHTML=pageHead('الحسابات والمدفوعات','الفواتير والتحصيل والمصروفات والإيصالات',`<button class="btn btn-primary" data-act="pay">＋ تسجيل دفعة</button><button class="btn btn-secondary" data-act="invoice">＋ فاتورة</button><button class="btn btn-secondary" data-act="expense">＋ مصروف</button>`)
 +`<div class="stats">${stat('إجمالي التحصيل',fmt(totalIn),esc(cur)+' — كل المدفوعات','↙','teal')}${stat('المصروفات',fmt(totalOut),esc(cur),'↗')}${stat('صافي الحركة',fmt(totalIn-totalOut),'التحصيل ناقص المصروف','◈')}${stat('مستحقات غير مسددة',fmt(due),`${D.invoices.filter(i=>invoiceInfo(i,D.payments).status!=='paid').length} فاتورة مفتوحة`,'▤',due>0?'warn':'')}</div>`
 +`<div class="tabs">${[['invoices','الفواتير',D.invoices.length],['payments','المدفوعات والإيصالات',D.payments.length],['expenses','المصروفات',D.expenses.length]].map(([k,l,n])=>`<button class="tab ${F.tab===k?'active':''}" data-tab="${k}">${l} <span>${n}</span></button>`).join('')}</div>`
 +`<div class="toolbar"><input class="search" id="q" type="search" placeholder="🔍 بحث بالاسم أو الرقم الجامعي أو الرقم الوطني أو رقم الفاتورة/الإيصال" value="${esc(F.q)}"><select class="select-filter" id="invf" ${F.tab==='invoices'?'':'hidden'}><option value="">كل الحالات</option>${Object.entries(INV_LABEL).map(([k,l])=>`<option value="${k}" ${F.inv===k?'selected':''}>${l}</option>`).join('')}</select><button class="btn btn-secondary" data-act="csv">⬇ تصدير Excel</button></div><div id="list"></div>`;
 const sv=id=>stu.get(id),sk=id=>[sv(id)?.name,sv(id)?.student_no,sv(id)?.national_id];
 const invRows=()=>D.invoices.filter(i=>(!F.inv||invoiceInfo(i,D.payments).status===F.inv)&&matchQuery(F.q,[i.invoice_no,i.description,...sk(i.student_id)])).sort((a,b)=>String(b.invoice_no).localeCompare(String(a.invoice_no)));
 const payRows=()=>D.payments.filter(p=>matchQuery(F.q,[p.receipt_no,p.description,p.method,inv.get(p.invoice_id)?.invoice_no,...sk(p.student_id)])).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.receipt_no).localeCompare(String(a.receipt_no)));
 const expRows=()=>D.expenses.filter(p=>matchQuery(F.q,[p.description,p.payee,p.category])).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const draw=()=>{
  let h='';
  if(F.tab==='invoices'){const xs=invRows();h=countLine(xs.length,D.invoices.length)+table(['رقم الفاتورة','الطالب','الرقم الجامعي','البيان','المبلغ','المدفوع','المتبقي','الاستحقاق','الحالة','إجراءات'],xs.map(i=>{const f=invoiceInfo(i,D.payments);return `<tr><td>${esc(i.invoice_no)}</td><td><b>${esc(sv(i.student_id)?.name||'—')}</b></td><td>${esc(sv(i.student_id)?.student_no||'—')}</td><td>${esc(i.description||'—')}</td><td>${fmt(i.amount)}</td><td>${fmt(f.paid)}</td><td>${fmt(f.rest)}</td><td>${esc(i.due_date||'—')}</td><td>${tag(INV_LABEL[f.status],INV_TONE[f.status])}</td><td class="acts">${f.status!=='paid'?`<button class="btn btn-sm btn-primary" data-act="pay-inv" data-id="${i.id}">تسجيل دفعة</button>`:''}<button class="btn btn-sm btn-secondary" data-act="inv-print" data-id="${i.id}">طباعة</button><button class="btn btn-sm btn-danger" data-act="inv-del" data-id="${i.id}">حذف</button></td></tr>`;}).join(''));}
  else if(F.tab==='payments'){const xs=payRows();h=countLine(xs.length,D.payments.length)+table(['رقم الإيصال','الطالب','الرقم الجامعي','البيان','الفاتورة','المبلغ','التاريخ','طريقة الدفع','إجراءات'],xs.map(p=>`<tr><td>${esc(p.receipt_no)}</td><td><b>${esc(sv(p.student_id)?.name||'—')}</b></td><td>${esc(sv(p.student_id)?.student_no||'—')}</td><td>${esc(p.description||'—')}</td><td>${esc(inv.get(p.invoice_id)?.invoice_no||'—')}</td><td>${fmt(p.amount)} ${esc(p.currency||'')}</td><td>${esc(p.date)}</td><td>${esc(p.method||'—')}</td><td class="acts"><button class="btn btn-sm btn-secondary" data-act="rc-print" data-id="${p.id}">إيصال</button><button class="btn btn-sm btn-danger" data-act="pay-del" data-id="${p.id}">حذف</button></td></tr>`).join(''));}
  else{const xs=expRows();h=countLine(xs.length,D.expenses.length)+table(['التاريخ','التصنيف','البيان','الجهة / المستفيد','المبلغ','إجراءات'],xs.map(p=>`<tr><td>${esc(p.date)}</td><td>${esc(p.category||'—')}</td><td>${esc(p.description)}</td><td>${esc(p.payee||'—')}</td><td>${fmt(p.amount)}</td><td class="acts"><button class="btn btn-sm btn-danger" data-act="exp-del" data-id="${p.id}">حذف</button></td></tr>`).join(''));}
  $('#list').innerHTML=h;};
 draw();
 $('#q').oninput=debounce(e=>{F.q=e.target.value;draw();},80);$('#invf').onchange=e=>{F.inv=e.target.value;draw();};
 v.onclick=async e=>{
  const t=e.target.closest('[data-tab]');if(t){F.tab=t.dataset.tab;F.q='';return render();}
  const b=e.target.closest('[data-act]');if(!b)return;const id=b.dataset.id;
  switch(b.dataset.act){
   case 'pay':return paymentForm(D);
   case 'pay-inv':return paymentForm(D,{invoice:inv.get(id)});
   case 'invoice':return invoiceForm(D);
   case 'expense':return expenseForm();
   case 'inv-print':return printInvoice(inv.get(id),D);
   case 'rc-print':return reprintReceipt(D.payments.find(p=>p.id===id),D);
   case 'inv-del':{if(D.payments.some(p=>p.invoice_id===id))return toast('لا يمكن حذف فاتورة عليها مدفوعات — احذف المدفوعات المرتبطة أولاً','err');return confirmDelete('invoices',id,'حذف الفاتورة نهائياً؟');}
   case 'pay-del':return confirmDelete('payments',id,'حذف هذه الدفعة؟ سيتغير رصيد الطالب وحالة الفاتورة المرتبطة.');
   case 'exp-del':return confirmDelete('expenses',id,'حذف هذا المصروف؟');
   case 'csv':{
    if(F.tab==='invoices')return exportCSV('invoices-'+today()+'.csv',['رقم الفاتورة','الطالب','الرقم الجامعي','الرقم الوطني','البيان','المبلغ','المدفوع','المتبقي','الاستحقاق','الحالة'],invRows().map(i=>{const f=invoiceInfo(i,D.payments),s=sv(i.student_id);return [i.invoice_no,s?.name||'',csvText(s?.student_no),csvText(s?.national_id),i.description||'',i.amount,f.paid,f.rest,i.due_date||'',INV_LABEL[f.status]];}));
    if(F.tab==='payments')return exportCSV('payments-'+today()+'.csv',['رقم الإيصال','الطالب','الرقم الجامعي','البيان','الفاتورة','المبلغ','العملة','التاريخ','الطريقة','المستلم'],payRows().map(p=>{const s=sv(p.student_id);return [p.receipt_no,s?.name||'',csvText(s?.student_no),p.description||'',inv.get(p.invoice_id)?.invoice_no||'',p.amount,p.currency||'',p.date,p.method||'',p.received_by||''];}));
    return exportCSV('expenses-'+today()+'.csv',['التاريخ','التصنيف','البيان','الجهة','المبلغ'],expRows().map(p=>[p.date,p.category||'',p.description,p.payee||'',p.amount]));}
  }};
}
function invoiceForm(D){
 if(!D.students.length)return toast('سجل الطلاب أولاً','err');
 openModal('إنشاء فاتورة',`${studentPicker()}<div class="form-grid">${field('البيان','description',{required:true,placeholder:'مثال: رسوم السكن — الفصل الأول'})}${field('المبلغ المستحق','amount',{type:'number',required:true,attrs:'min="0.01" step="any"'})}${field('تاريخ الاستحقاق','due_date',{type:'date'})}</div>`,
 async()=>{const a=Number(fv('amount'));if(!fv('student_id'))throw Error('اختر الطالب أولاً');if(!(a>0))throw Error('أدخل مبلغاً صحيحاً');
  const no=await DB.nextNumber('inv-'+new Date().getFullYear(),`IN-${new Date().getFullYear()}-`);
  await persist('invoices',{id:uid(),invoice_no:no,student_id:fv('student_id'),description:fv('description'),amount:a,due_date:fv('due_date'),status:'unpaid',date:today(),created_by:S.user.id});},{wide:true,onOpen:()=>bindStudentPicker(D.students)});
}
function paymentForm(D,{invoice=null}={}){
 if(!D.students.length)return toast('سجل الطلاب أولاً','err');
 const openOf=sid=>D.invoices.filter(i=>i.student_id===sid&&invoiceInfo(i,D.payments).status!=='paid');
 openModal('تسجيل دفعة وإصدار إيصال',`${studentPicker()}${selectField('ربط بفاتورة (اختياري)','invoice_id',[{value:'',label:'دفعة عامة — بدون فاتورة'}])}<div class="form-grid">${field('المبلغ','amount',{type:'number',required:true,attrs:'min="0.01" step="any"'})}${field('العملة','currency',{value:S.settings.currency||''})}${field('البيان','description',{required:true,value:'رسوم سكن'})}${selectField('طريقة الدفع','method',PAY_METHODS)}${field('التاريخ','date',{type:'date',value:today(),required:true})}</div>`,
 async()=>{
  const amount=Number(fv('amount')),sid=fv('student_id'),iid=fv('invoice_id');
  if(!sid)throw Error('اختر الطالب أولاً');if(!(amount>0))throw Error('أدخل مبلغاً صحيحاً');
  let invoice=null;if(iid){invoice=await DB.get('invoices',iid);const pays=await DB.all('payments');const info=invoiceInfo(invoice,pays);if(amount>info.rest+0.0001)throw Error(`المبلغ أكبر من المتبقي على الفاتورة (${fmt(info.rest)})`);}
  const no=await DB.nextNumber('rc-'+new Date().getFullYear(),`RC-${new Date().getFullYear()}-`);
  const p={id:uid(),receipt_no:no,student_id:sid,invoice_id:iid||null,amount,currency:fv('currency'),description:fv('description'),method:fv('method'),date:fv('date')||today(),received_by:S.user.name,created_by:S.user.id};
  await persist('payments',p,'تحصيل مالي');return {p,invoice};
 },{saveText:'حفظ وطباعة الإيصال',wide:true,after:async({p,invoice})=>{const pays=await DB.all('payments');printReceipt(p,D.students.find(s=>s.id===p.student_id),{invoice,balance:invoice?invoiceInfo(invoice,pays).rest:null});},
 onOpen:()=>{
  const sel=$('#f-invoice_id');
  const refill=sid=>{const xs=openOf(sid);sel.innerHTML='<option value="">دفعة عامة — بدون فاتورة</option>'+xs.map(i=>`<option value="${i.id}">${esc(i.invoice_no)} — ${esc(i.description||'')} — متبقي ${fmt(invoiceInfo(i,D.payments).rest)}</option>`).join('');};
  sel.onchange=()=>{const i=D.invoices.find(x=>x.id===sel.value);if(i){$('#f-amount').value=invoiceInfo(i,D.payments).rest;$('#f-description').value=i.description||'رسوم سكن';}};
  bindStudentPicker(D.students,{selected:invoice?.student_id||'',onChange:sid=>{refill(sid);if(invoice&&sid===invoice.student_id){sel.value=invoice.id;sel.onchange();invoice=null;}}});
 }});
}
function expenseForm(){
 openModal('تسجيل مصروف',`<div class="form-grid">${selectField('التصنيف','category',EXP_CATS)}${field('البيان','description',{required:true})}${field('المبلغ','amount',{type:'number',required:true,attrs:'min="0.01" step="any"'})}${field('التاريخ','date',{type:'date',value:today(),required:true})}${field('الجهة / المستفيد','payee')}</div>`,
 async()=>{const a=Number(fv('amount'));if(!(a>0))throw Error('المبلغ غير صحيح');await persist('expenses',{id:uid(),category:fv('category'),description:fv('description'),amount:a,date:fv('date')||today(),payee:fv('payee'),created_by:S.user.id});});
}
function reprintReceipt(p,D){const inv=D.invoices.find(i=>i.id===p.invoice_id)||null;printReceipt(p,D.students.find(s=>s.id===p.student_id),{invoice:inv,balance:inv?invoiceInfo(inv,D.payments).rest:null});}
function printInvoice(i,D){
 const s=D.students.find(x=>x.id===i.student_id),f=invoiceInfo(i,D.payments),pays=D.payments.filter(p=>p.invoice_id===i.id),cur=S.settings.currency||'';
 printA4('فاتورة '+i.invoice_no,`<div class="kv"><div><b>رقم الفاتورة:</b> ${esc(i.invoice_no)}</div><div><b>التاريخ:</b> ${esc(i.date||'—')}</div><div><b>اسم الطالب:</b> ${esc(s?.name||'—')}</div><div><b>الرقم الجامعي:</b> ${esc(s?.student_no||'—')}</div><div><b>الرقم الوطني:</b> ${esc(s?.national_id||'—')}</div><div><b>تاريخ الاستحقاق:</b> ${esc(i.due_date||'—')}</div><div style="grid-column:1/-1"><b>البيان:</b> ${esc(i.description||'—')}</div></div>${ptable(['الإيصال','التاريخ','طريقة الدفع','المبلغ'],pays.map(p=>`<tr><td>${esc(p.receipt_no)}</td><td>${esc(p.date)}</td><td>${esc(p.method||'')}</td><td>${fmt(p.amount)}</td></tr>`).join(''))}<table><tr class="tot"><td>المبلغ المستحق</td><td>${fmt(i.amount)} ${esc(cur)}</td><td>المدفوع</td><td>${fmt(f.paid)} ${esc(cur)}</td><td>المتبقي</td><td class="${f.rest>0?'bad':'ok'}">${fmt(f.rest)} ${esc(cur)}</td></tr></table>`,{signatures:true});
}
async function studentStatement(s){
 const D=await load('invoices','payments');const invs=D.invoices.filter(i=>i.student_id===s.id),pays=D.payments.filter(p=>p.student_id===s.id),cur=S.settings.currency||'';
 const totalInv=sum(invs,i=>i.amount),totalPaid=sum(pays,p=>p.amount),rest=sum(invs,i=>invoiceInfo(i,D.payments).rest);
 printA4('كشف حساب طالب',`<div class="kv"><div><b>الاسم:</b> ${esc(s.name)}</div><div><b>الرقم الجامعي:</b> ${esc(s.student_no)}</div><div><b>الرقم الوطني:</b> ${esc(s.national_id||'—')}</div><div><b>الهاتف:</b> ${esc(s.phone||'—')}</div></div><h3>الفواتير</h3>${ptable(['الرقم','البيان','المبلغ','المدفوع','المتبقي','الحالة'],invs.map(i=>{const f=invoiceInfo(i,D.payments);return `<tr><td>${esc(i.invoice_no)}</td><td>${esc(i.description||'')}</td><td>${fmt(i.amount)}</td><td>${fmt(f.paid)}</td><td>${fmt(f.rest)}</td><td>${INV_LABEL[f.status]}</td></tr>`;}).join(''))}<h3>المدفوعات</h3>${ptable(['الإيصال','التاريخ','البيان','طريقة الدفع','المبلغ'],pays.map(p=>`<tr><td>${esc(p.receipt_no)}</td><td>${esc(p.date)}</td><td>${esc(p.description||'')}</td><td>${esc(p.method||'')}</td><td>${fmt(p.amount)}</td></tr>`).join(''))}<table><tr class="tot"><td>إجمالي الفواتير: ${fmt(totalInv)} ${esc(cur)}</td><td>إجمالي المدفوع: ${fmt(totalPaid)} ${esc(cur)}</td><td class="${rest>0?'bad':'ok'}">المتبقي: ${fmt(rest)} ${esc(cur)}</td></tr></table>`,{signatures:true});
}
