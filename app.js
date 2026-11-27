const KEY='albadr_offline_v1';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const num=v=>Number(v||0);
const fmt=v=>num(v).toLocaleString('fr-MA',{maximumFractionDigits:2});
const today=()=>new Date().toISOString().slice(0,10);
let db=load();
function load(){try{return JSON.parse(localStorage.getItem(KEY))||{customers:[],lots:[],ops:[],settings:{millName:'وحدة إنتاج زيت الزيتون البدر',season:'2026-2027',currency:'درهم مغربي'}}}catch(e){return {customers:[],lots:[],ops:[],settings:{}}}}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render()}
function id(){return 'BDR-'+Date.now().toString().slice(-8)+'-'+Math.floor(Math.random()*90+10)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function customerName(cid){return db.customers.find(c=>c.id===cid)?.name||'—'}
function calcLot(lot){let o=db.ops.filter(x=>x.lotId===lot.id);return {
 received:o.filter(x=>x.type==='receive').reduce((a,x)=>a+num(x.kg),0),
 milled:o.filter(x=>x.type==='mill').reduce((a,x)=>a+num(x.kg),0),
 produced:o.filter(x=>x.type==='extract').reduce((a,x)=>a+num(x.liters),0),
 delivered:o.filter(x=>x.type==='deliver').reduce((a,x)=>a+num(x.liters),0)
}}
function balances(l){let c=calcLot(l);return {...c,olive: c.received-c.milled, pending:c.milled-(db.ops.filter(x=>x.lotId===l.id&&x.type==='extract').reduce((a,x)=>a+num(x.kg),0)),oil:c.produced-c.delivered}}
function millOilBalance(){return db.ops.filter(o=>o.type==='mill_stock_in').reduce((a,o)=>a+num(o.liters),0)-db.ops.filter(o=>o.type==='mill_sale').reduce((a,o)=>a+num(o.liters),0)}
function allTotals(){let t={oliveLots:0,milledLots:0,oilLots:0,deliveredLots:0,oil:0,delivered:0,millOil:millOilBalance(),millSales:0};db.lots.forEach(l=>{let b=balances(l);if(b.olive>0.0001)t.oliveLots++;if(b.pending>0.0001)t.milledLots++;if(b.oil>0.0001)t.oilLots++;if(b.delivered>0.0001)t.deliveredLots++;t.oil+=b.oil;t.delivered+=b.delivered});t.millSales=db.ops.filter(o=>o.type==='mill_sale').length;return t}
function toast(t){let e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2400)}
function go(p){$$('.page').forEach(x=>x.classList.toggle('active',x.id===p));$$('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===p));if(p==='reports')runReport()}
$('#nav').addEventListener('click',e=>{let b=e.target.closest('[data-page]');if(b)go(b.dataset.page)});
document.addEventListener('click',e=>{let b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
function table(headers,rows){if(!rows.length)return '<div class="empty">لا توجد بيانات مسجلة</div>';return `<table><thead><tr>${headers.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`}
function render(){
 let t=allTotals();$('#sOlives').textContent=t.oliveLots;$('#sMilled').textContent=t.milledLots;$('#sOil').textContent=t.oilLots;$('#sDelivered').textContent=t.deliveredLots;$('#sMillOil').textContent=fmt(t.millOil);$('#sMillSales').textContent=t.millSales;
 $('#todayLabel').textContent=new Date().toLocaleDateString('ar-MA',{dateStyle:'full'});
 let recent=[...db.ops].sort((a,b)=>(b.date+b.created).localeCompare(a.date+a.created)).slice(0,7);
 $('#recentOps').innerHTML=table(['التاريخ','العملية','الحصة','الكمية'],recent.map(o=>`<tr><td>${esc(o.date)}</td><td>${typeName(o.type)}</td><td>${esc(lotName(o.lotId))}</td><td>${quantity(o)}</td></tr>`));
 let alerts=[];if(t.oliveLots>0)alerts.push(`<div class="alert good">عدد الحصص التي ما زالت تحتوي على زيتون غير مطحون: ${t.oliveLots}</div>`);if(t.milledLots>0)alerts.push(`<div class="alert">عدد الحصص المطحونة بانتظار الاستخراج: ${t.milledLots}</div>`);if(t.oilLots>0)alerts.push(`<div class="alert good">عدد حصص زيت الزبائن المتبقي بالمخزون: ${t.oilLots}</div>`);if(t.millOil>0)alerts.push(`<div class="alert good">رصيد زيت المعصرة المتوفر للبيع: ${fmt(t.millOil)} لتر</div>`);if(!t.oliveLots&&!t.milledLots&&!t.oilLots&&!t.millOil)alerts.push('<div class="alert good">لا توجد أرصدة حالية أو لم يتم تسجيل عمليات بعد</div>');
 $('#alerts').innerHTML=alerts.join('');
 $('#dashboardLots').innerHTML=lotsTable(db.lots.slice(-8).reverse());
 $('#lotsTable').innerHTML=lotsTable(filteredLots());
 $('#operationsTable').innerHTML=opsTable();
 $('#customersTable').innerHTML=customersTable();
 $('#statementCustomer').innerHTML='<option value="">اختر صاحب الحصة</option>'+db.customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
 $('#millName').value=db.settings.millName||'وحدة إنتاج زيت الزيتون البدر';$('#season').value=db.settings.season||'2026-2027';$('#currency').value=db.settings.currency||'درهم مغربي';
}
function lotName(lid){let l=db.lots.find(x=>x.id===lid);return l?l.code:'—'}
function typeName(t){return ({receive:'استقبال زيتون',mill:'طحن زيتون',extract:'استخراج زيت الزبائن',deliver:'تسليم زيت الزبائن',mill_stock_in:'إضافة زيت المعصرة للمخزون',mill_sale:'بيع زيت المعصرة'})[t]||t}
function quantity(o){return o.type==='mill'||o.type==='receive'?fmt(o.kg)+' كغ':o.type==='extract'?fmt(o.kg)+' كغ معالجة / '+fmt(o.liters)+' لتر زيت':fmt(o.liters)+' لتر'}
function lotsTable(lots){return table(['رقم الحصة','صاحب الحصة','تاريخ الاستقبال','الوارد كغ','غير مطحون كغ','مطحون بانتظار الاستخراج كغ','زيت متبقٍ لتر','الحالة','إجراءات'],lots.map(l=>{let b=balances(l);let state=b.delivered>0&&b.oil>0?'تسليم جزئي / رصيد متبقٍ':b.delivered>0?'تم التسليم':b.olive>0?'زيتون بالمخزون':b.pending>0?'بانتظار الاستخراج':b.oil>0?'زيت جاهز للتسليم':'مكتملة';return `<tr><td><b>${esc(l.code)}</b></td><td>${esc(customerName(l.customerId))}</td><td>${esc(l.date)}</td><td>${fmt(b.received)}</td><td>${fmt(b.olive)}</td><td>${fmt(Math.max(0,b.pending))}</td><td>${fmt(b.oil)}</td><td>${fmt(b.delivered)}</td><td><span class="badge ${b.pending>0?'warn':b.oil===0&&b.olive===0?'':' '}">${state}</span></td><td><div class="actions"><button class="mini" data-lot-edit="${l.id}">تعديل</button><button class="mini" data-lot-delete="${l.id}">حذف</button></div></td></tr>`}))}
function filteredLots(){let q=($('#lotSearch')?.value||'').toLowerCase(),f=$('#lotFilter')?.value||'all';return db.lots.filter(l=>{let b=balances(l),txt=(l.code+' '+customerName(l.customerId)).toLowerCase();return (!q||txt.includes(q))&&(f==='all'||f==='olive'&&b.olive>0||f==='milled'&&b.pending>0||f==='oil'&&b.oil>0||f==='delivered'&&b.delivered>0||f==='done'&&b.olive<=0&&b.pending<=0&&b.oil<=0)}).slice().reverse()}
function opsTable(){return table(['التاريخ','النوع','رقم الحصة','صاحب الحصة','الكمية','الخزان / ملاحظة','إجراءات'],[...db.ops].sort((a,b)=>(b.date+b.created).localeCompare(a.date+a.created)).map(o=>`<tr><td>${esc(o.date)}</td><td>${typeName(o.type)}</td><td>${esc(lotName(o.lotId))}</td><td>${esc(customerName(db.lots.find(l=>l.id===o.lotId)?.customerId))}</td><td>${quantity(o)}</td><td>${esc(o.tank||o.note||'—')}</td><td><div class="actions"><button class="mini" data-op-edit="${o.id}">تعديل</button><button class="mini" data-op-delete="${o.id}">حذف</button></div></td></tr>`))}
function customersTable(){return table(['الاسم','الهاتف','عدد الحصص','زيت متبقٍ لتر','إجراءات'],db.customers.map(c=>{let lots=db.lots.filter(l=>l.customerId===c.id),oil=lots.reduce((a,l)=>a+balances(l).oil,0);return `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.phone||'—')}</td><td>${lots.length}</td><td>${fmt(oil)}</td><td><div class="actions"><button class="mini" data-customer-edit="${c.id}">تعديل</button><button class="mini" data-customer-delete="${c.id}">حذف</button></div></td></tr>`}))}
function filteredOps(from,to){return db.ops.filter(o=>(!from||o.date>=from)&&(!to||o.date<=to))}
function openModal(title,html,onSave){$('#modalTitle').textContent=title;$('#modalBody').innerHTML=html;let dlg=$('#modal');dlg.showModal();$('#modalSave').onclick=e=>{e.preventDefault();if(onSave()!==false)dlg.close()}}
function customerOptions(selected=''){return '<option value="">اختر صاحب الحصة</option>'+db.customers.map(c=>`<option value="${c.id}" ${c.id===selected?'selected':''}>${esc(c.name)}</option>`).join('')}
function lotOptions(selected='',type=''){return '<option value="">اختر الحصة</option>'+db.lots.filter(l=>!type|| (type==='mill'?balances(l).olive>0:type==='extract'?balances(l).pending>0:balances(l).oil>0)).map(l=>`<option value="${l.id}" ${l.id===selected?'selected':''}>${esc(l.code)} — ${esc(customerName(l.customerId))}</option>`).join('')}
function openCustomer(c){openModal(c?'تعديل صاحب الحصة':'إضافة صاحب حصة',`<div class="form-grid"><label class="full">الاسم الكامل<input id="fName" required value="${esc(c?.name||'')}"></label><label>رقم الهاتف<input id="fPhone" value="${esc(c?.phone||'')}"></label><label>ملاحظات<input id="fNote" value="${esc(c?.note||'')}"></label></div>`,()=>{let name=$('#fName').value.trim();if(!name){toast('يرجى إدخال الاسم');return false}if(c){Object.assign(c,{name,phone:$('#fPhone').value,note:$('#fNote').value})}else db.customers.push({id:id(),name,phone:$('#fPhone').value,note:$('#fNote').value});save();toast('تم حفظ بيانات صاحب الحصة')})}
function openLot(l){if(!db.customers.length){toast('أضف صاحب الحصة أولاً');return}let html=`<div class="form-grid"><label>صاحب الحصة<select id="fCustomer">${customerOptions(l?.customerId||'')}</select></label><label>تاريخ الاستقبال<input type="date" id="fDate" value="${l?.date||today()}"></label><label>رقم الحصة<input id="fCode" value="${esc(l?.code||id())}"></label><label>الوزن المستلم (كغ)<input type="number" min="0.01" step="0.01" id="fKg" value="${l?calcLot(l).received:''}" ${l?'disabled':''}></label><label class="full">ملاحظات<input id="fNote" value="${esc(l?.note||'')}"></label></div>${l?'<small class="muted">تعديل بيانات الحصة لا يغير عمليات الوزن المسجلة. لتصحيح الوزن عدّل عملية الاستقبال من سجل العمليات.</small>':''}`;
 openModal(l?'تعديل بيانات الحصة':'استقبال حصة زيتون',html,()=>{let cid=$('#fCustomer').value,kg=num($('#fKg').value);if(!cid){toast('اختر صاحب الحصة');return false}if(!l&&kg<=0){toast('أدخل وزناً صحيحاً');return false}if(l){Object.assign(l,{customerId:cid,date:$('#fDate').value,code:$('#fCode').value.trim(),note:$('#fNote').value})}else{let lot={id:id(),customerId:cid,date:$('#fDate').value,code:$('#fCode').value.trim(),note:$('#fNote').value};db.lots.push(lot);db.ops.push({id:id(),type:'receive',lotId:lot.id,date:lot.date,kg,created:Date.now(),note:'استقبال أولي'})}save();toast('تم حفظ الحصة')})}
function openOperation(type,o){if(type==='mill_stock_in'||type==='mill_sale'){openMillOilOperation(type,o);return}if(type==='receive'){if(o){let l=db.lots.find(x=>x.id===o.lotId);openModal('تعديل عملية استقبال الزيتون',`<div class="form-grid"><label>الحصة<input value="${esc(l?.code||'')}" disabled></label><label>صاحب الحصة<input value="${esc(customerName(l?.customerId))}" disabled></label><label>التاريخ<input type="date" id="fDate" value="${o.date}"></label><label>الوزن المستلم (كغ)<input type="number" min="0.01" step="0.01" id="fQty" value="${o.kg}"></label><label class="full">ملاحظات<input id="fNote" value="${esc(o.note||'')}"></label></div>`,()=>{let old=o.kg;o.kg=num($('#fQty').value);o.date=$('#fDate').value;o.note=$('#fNote').value;if(o.kg<=0||balances(l).olive < -0.0001){o.kg=old;toast('لا يمكن أن يكون الوزن أقل من الكمية التي تم طحنها');return false}save();toast('تم تعديل عملية الاستقبال')})}else openLot();return}let lot=o?db.lots.find(l=>l.id===o.lotId):null;let opts=lotOptions(o?.lotId||'',type);let qtyLabel=type==='mill'?'الوزن المراد طحنه (كغ)':type==='extract'?'الوزن المطحون المعالج (كغ)':'الكمية المسلمة (لتر)';
 let html=`<div class="form-grid"><label class="full">الحصة<select id="fLot">${o?lotOptions(o.lotId):opts}</select></label><label>التاريخ<input type="date" id="fDate" value="${o?.date||today()}"></label><label>${qtyLabel}<input type="number" id="fQty" min="0.01" step="0.01" value="${o?(type==='deliver'?o.liters:type==='extract'?o.kg:o.kg):''}"></label>${type==='extract'?'<label>كمية الزيت المستخرج (لتر)<input type="number" id="fLiters" min="0.01" step="0.01" value="'+(o?.liters||'')+'"></label><label>الخزان / موقع التخزين<input id="fTank" value="'+esc(o?.tank||'')+'" placeholder="مثال: الخزان 1"></label>':''}${type==='deliver'?'<label>رقم وصل التسليم<input id="fVoucher" value="'+esc(o?.voucher||'')+'"></label>':''}<label class="full">ملاحظات<input id="fNote" value="${esc(o?.note||'')}"></label></div><p class="muted" id="balanceHint">يتم التحقق من الرصيد قبل الحفظ.</p>`;
 openModal(o?'تعديل عملية '+typeName(type):typeName(type),html,()=>{let lid=$('#fLot').value,date=$('#fDate').value,q=num($('#fQty').value);if(!lid||q<=0){toast('يرجى اختيار الحصة وإدخال كمية صحيحة');return false}let existing=o?o:null;let oldIndex=existing?db.ops.indexOf(existing):-1;if(existing)db.ops.splice(oldIndex,1);
 let candidate={id:existing?.id||id(),type,lotId:lid,date,created:existing?.created||Date.now(),note:$('#fNote').value};
 if(type==='mill')candidate.kg=q;
 if(type==='extract'){candidate.kg=q;candidate.liters=num($('#fLiters').value);candidate.tank=$('#fTank').value;if(candidate.liters<=0){if(existing)db.ops.splice(oldIndex,0,existing);toast('أدخل كمية الزيت المستخرج');return false}}
 if(type==='deliver'){candidate.liters=q;candidate.voucher=$('#fVoucher').value}
 db.ops.push(candidate);
 let b=balances(db.lots.find(l=>l.id===lid));
 let valid=true,msg='';
 if(b.olive < -0.0001){valid=false;msg='الوزن المطلوب طحنه يفوق الزيتون المتبقي'}
 if(b.pending < -0.0001){valid=false;msg='الوزن المعالج يفوق الزيتون المطحون غير المستخرج'}
 if(b.oil < -0.0001){valid=false;msg='الكمية المسلمة تفوق رصيد الزيت المتوفر'}
 if(!valid){db.ops.pop();if(existing)db.ops.splice(oldIndex,0,existing);toast(msg);return false}
 save();toast('تم تسجيل العملية بنجاح')
 })}
function openMillOilOperation(type,o){
 let stock=millOilBalance()-(o?.type==='mill_stock_in'?num(o.liters):o?.type==='mill_sale'?-num(o.liters):0);
 let title=type==='mill_stock_in'?'إضافة زيت المعصرة إلى المخزون':'بيع زيت المعصرة';
 let html=`<div class="form-grid"><label>التاريخ<input type="date" id="fDate" value="${o?.date||today()}"></label><label>${type==='mill_stock_in'?'الكمية المضافة (لتر)':'الكمية المباعة (لتر)'}<input type="number" id="fQty" min="0.01" step="0.01" value="${o?.liters||''}"></label><label>الخزان / مصدر الزيت<input id="fTank" value="${esc(o?.tank||'')}" placeholder="مثال: خزان زيت المعصرة"></label><label>رقم الوصل / المشتري<input id="fVoucher" value="${esc(o?.voucher||'')}"></label><label class="full">ملاحظات<input id="fNote" value="${esc(o?.note||'')}"></label></div><p class="muted">الرصيد الحالي المتاح: ${fmt(stock)} لتر. البيع الجزئي مسموح ما دام الرصيد كافياً.</p>`;
 openModal(o?`تعديل ${title}`:title,html,()=>{let liters=num($('#fQty').value);if(liters<=0){toast('أدخل كمية صحيحة');return false}let oldIndex=o?db.ops.indexOf(o):-1;if(o)db.ops.splice(oldIndex,1);let item={id:o?.id||id(),type,date:$('#fDate').value,liters,tank:$('#fTank').value,voucher:$('#fVoucher').value,note:$('#fNote').value,created:o?.created||Date.now()};db.ops.push(item);let bal=millOilBalance();if(bal < -0.0001){db.ops.pop();if(o)db.ops.splice(oldIndex,0,o);toast('الكمية المباعة تفوق مخزون زيت المعصرة');return false}save();toast(type==='mill_sale'?'تم تسجيل بيع زيت المعصرة':'تمت إضافة الزيت إلى المخزون')})
}
function deleteOp(oid){let o=db.ops.find(x=>x.id===oid);if(!o)return;if(!confirm('هل تريد حذف هذه العملية؟ ستُعاد أرصدتها تلقائياً.'))return;db.ops=db.ops.filter(x=>x.id!==oid);save();toast('تم حذف العملية وتحديث الأرصدة')}
function deleteLot(lid){if(db.ops.some(o=>o.lotId===lid)){toast('لا يمكن حذف حصة لها عمليات. احذف عملياتها أولاً');return}if(confirm('حذف هذه الحصة؟')){db.lots=db.lots.filter(l=>l.id!==lid);save()}}
function deleteCustomer(cid){if(db.lots.some(l=>l.customerId===cid)){toast('لا يمكن حذف صاحب حصة مرتبط بحصص مسجلة');return}if(confirm('حذف صاحب الحصة؟')){db.customers=db.customers.filter(c=>c.id!==cid);save()}}
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-lot-edit]');if(b)openLot(db.lots.find(x=>x.id===b.dataset.lotEdit));
 b=e.target.closest('[data-lot-delete]');if(b)deleteLot(b.dataset.lotDelete);
 b=e.target.closest('[data-op-edit]');if(b){let o=db.ops.find(x=>x.id===b.dataset.opEdit);openOperation(o.type,o)}
 b=e.target.closest('[data-op-delete]');if(b)deleteOp(b.dataset.opDelete);
 b=e.target.closest('[data-customer-edit]');if(b)openCustomer(db.customers.find(x=>x.id===b.dataset.customerEdit));
 b=e.target.closest('[data-customer-delete]');if(b)deleteCustomer(b.dataset.customerDelete);
 b=e.target.closest('[data-op]');if(b)openOperation(b.dataset.op);
});
$('#newLotBtn').onclick=()=>openLot();$('#newCustomerBtn').onclick=()=>openCustomer();
$('#lotSearch').oninput=()=>$('#lotsTable').innerHTML=lotsTable(filteredLots());$('#lotFilter').onchange=()=>$('#lotsTable').innerHTML=lotsTable(filteredLots());
$('#customerSearch').oninput=()=>{let q=$('#customerSearch').value.toLowerCase();$('#customersTable').innerHTML=customersTable();$$('#customersTable tbody tr').forEach(tr=>{if(!tr.textContent.toLowerCase().includes(q))tr.style.display='none'})};
function runReport(){let from=$('#fromDate').value,to=$('#toDate').value,ops=filteredOps(from,to);let sum={receive:0,mill:0,extract:0,deliver:0,millIn:0,millSale:0};ops.forEach(o=>{if(o.type==='receive')sum.receive+=num(o.kg);if(o.type==='mill')sum.mill+=num(o.kg);if(o.type==='extract')sum.extract+=num(o.liters);if(o.type==='deliver')sum.deliver+=num(o.liters);if(o.type==='mill_stock_in')sum.millIn+=num(o.liters);if(o.type==='mill_sale')sum.millSale+=num(o.liters)});
 $('#reportSummary').innerHTML=[['الزيتون المستلم',fmt(sum.receive)+' كغ'],['الزيتون المطحون',fmt(sum.mill)+' كغ'],['الزيت المستخرج',fmt(sum.extract)+' لتر'],['زيت الزبائن المسلم',fmt(sum.deliver)+' لتر'],['زيت المعصرة المضاف',fmt(sum.millIn)+' لتر'],['زيت المعصرة المباع',fmt(sum.millSale)+' لتر']].map(x=>`<div class="stat"><span>${x[0]}</span><b>${x[1]}</b></div>`).join('');
 $('#reportTable').innerHTML=opsTableFor(ops)}
function opsTableFor(ops){return table(['التاريخ','العملية','الحصة','صاحب الحصة','الكمية','الخزان / ملاحظة'],ops.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(o=>`<tr><td>${esc(o.date)}</td><td>${typeName(o.type)}</td><td>${esc(lotName(o.lotId))}</td><td>${esc(customerName(db.lots.find(l=>l.id===o.lotId)?.customerId))}</td><td>${quantity(o)}</td><td>${esc(o.tank||o.note||'—')}</td></tr>`))}
$('#runReport').onclick=runReport;$('#fromDate').value=today().slice(0,4)+'-09-01';$('#toDate').value=today();
$('#printReportBtn').onclick=()=>{runReport();window.print()};
$('#customerStatementBtn').onclick=()=>{let cid=$('#statementCustomer').value;if(!cid){toast('اختر صاحب الحصة');return}let lots=db.lots.filter(l=>l.customerId===cid);let rows=[];lots.forEach(l=>db.ops.filter(o=>o.lotId===l.id).forEach(o=>rows.push(o)));$('#customerStatement').innerHTML=`<h3>${esc(customerName(cid))}</h3>`+opsTableFor(rows)+`<p><b>الرصيد الحالي من الزيت: ${fmt(lots.reduce((a,l)=>a+balances(l).oil,0))} لتر</b></p>`};
$('#saveSettings').onclick=()=>{db.settings={millName:$('#millName').value,season:$('#season').value,currency:$('#currency').value};save();toast('تم حفظ الإعدادات')};
function download(name,content,type){let blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();URL.revokeObjectURL(url)}
function exportBackup(){download('albadr-backup-'+today()+'.json',JSON.stringify(db,null,2),'application/json')}
$('#exportBtn').onclick=exportBackup;$('#backupBtn').onclick=exportBackup;
$('#importFile').onchange=e=>{let f=e.target.files[0];if(!f)return;let r=new FileReader();r.onload=()=>{try{let d=JSON.parse(r.result);if(!d.customers||!d.lots||!d.ops)throw Error();if(confirm('سيتم استبدال البيانات الحالية بمحتوى النسخة الاحتياطية. هل تريد المتابعة؟')){db=d;save();toast('تم استرجاع النسخة الاحتياطية')}}catch(err){toast('ملف النسخة الاحتياطية غير صالح')}e.target.value=''};r.readAsText(f)};
$('#csvBtn').onclick=()=>{let rows=[['رقم الحصة','صاحب الحصة','التاريخ','المستلم كغ','غير مطحون كغ','مطحون غير مستخرج كغ','الزيت المنتج لتر','الزيت المسلم لتر','رصيد الزيت لتر']];db.lots.forEach(l=>{let b=balances(l);rows.push([l.code,customerName(l.customerId),l.date,b.received,b.olive,b.pending,b.produced,b.delivered,b.oil])});let csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replace(/"/g,'""')+'"').join(';')).join('\n');download('albadr-lots-'+today()+'.csv',csv,'text/csv;charset=utf-8')};
$('#clearBtn').onclick=()=>{if(prompt('للتأكيد اكتب: مسح')==='مسح'){db={customers:[],lots:[],ops:[],settings:db.settings};save();toast('تم مسح البيانات')}};
$('#appStatus').textContent='التطبيق جاهز. البيانات محفوظة على هذا الجهاز باستخدام التخزين المحلي.';
render();
if('serviceWorker' in navigator && location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
if(!navigator.onLine)$('#connection').textContent='● دون اتصال بالإنترنت';window.addEventListener('online',()=>$('#connection').textContent='● يعمل محلياً');window.addEventListener('offline',()=>$('#connection').textContent='● دون اتصال بالإنترنت');
