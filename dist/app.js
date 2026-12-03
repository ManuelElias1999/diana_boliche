const $=(s,p=document)=>p.querySelector(s), $$=(s,p=document)=>[...p.querySelectorAll(s)];
const state={kind:'ticket',type:'Entrada VIP',price:150,quantity:1,table:null,date:'',tableDate:'',ticketDate:''};
const demoStore=window.DianaStore;
let customerDraft={};
let checkoutTrigger;
let tableDraft=null;
const escapePublic=(value="")=>String(value).replace(/[&<>"\']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","\'":"&#39;"}[c]));
const tableAvailability={
  '2026-11-28':['V2','G2','G5'],
  '2026-12-04':['V1','V4','G1','G4','G8'],
  '2026-12-12':['V3','G3','G6','G7']
};

const header=$('#siteHeader');
const nav=$('#mainNav');
const menuToggle=$('#menuToggle');
const emailField=$('#customerForm input[name="email"]')?.closest('label');
if(emailField){emailField.insertAdjacentHTML('afterend','<label><span>Código de relacionador <small>(opcional)</small></span><input type="text" name="promoter" id="promoterCode" placeholder="Ej. ANDRES24"></label>');const code=new URLSearchParams(location.search).get('relacionador');if(code)$('#promoterCode').value=code.toUpperCase()}
function publicDateParts(value){const date=new Date(`${value}T12:00:00`);return{day:String(date.getDate()).padStart(2,'0'),month:date.toLocaleDateString('es-BO',{month:'short'}).replace('.','').toUpperCase(),weekday:date.toLocaleDateString('es-BO',{weekday:'short'}).replace('.','').toUpperCase()}}
function syncPublicEvents(){
  const data=demoStore?.load();
  const today=new Date().toLocaleDateString('en-CA',{timeZone:'America/La_Paz'});
  const events=(data?.events||[]).filter(event=>event.status==='Publicado'&&event.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
  const first=events[0];
  const grid=$('.event-grid');
  if(grid)grid.innerHTML=events.length?events.map(event=>{
    const p=publicDateParts(event.date);
    return `<article class="event-row"><div class="event-date"><strong>${p.day}</strong><span>${p.month}<br>${p.weekday}</span></div><div class="event-title"><h3>${escapePublic(event.name)}</h3><p>${escapePublic(event.time)} · General y VIP · Mayores de 18 años</p></div><button class="button button-outline event-date-button" data-event-date="${escapePublic(event.date)}" data-scroll="#entradas">Elegir fecha</button></article>`;
  }).join(''):'<p class="demo-note">Pronto anunciaremos nuevas fechas. Sigue a Diana en Instagram.</p>';
  $('#nextEventName').textContent=first?.name||'Nuevas fechas pronto';
  $('#nextEventDate').textContent=first?formatEventDate(first.date):'Consulta nuestros canales oficiales.';
  const select=$('#eventDate');if(select)select.innerHTML='<option value="">Selecciona una fecha</option>'+events.map(event=>`<option value="${escapePublic(event.date)}">${escapePublic(formatEventDate(event.date))}</option>`).join('');
  const dateButtons=(prefix)=>events.map((event,index)=>{const p=publicDateParts(event.date);return `<button type="button" class="${prefix}-date ${index===0?'active':''}" data-${prefix}-date="${escapePublic(event.date)}" aria-pressed="${index===0}"><span>${p.weekday}</span><b>${p.day} ${p.month}</b></button>`}).join('');
  $('.table-date-picker').innerHTML=dateButtons('table');
  $('.ticket-date-picker').innerHTML=dateButtons('ticket');
  state.tableDate=first?.date||'';
  state.ticketDate=first?.date||'';
  state.date=state.ticketDate;
  $$('.choose-ticket').forEach(button=>{button.disabled=!first; if(!first)button.textContent='Sin fechas disponibles';});
}
syncPublicEvents();
addEventListener('scroll',()=>header?.classList.toggle('scrolled',scrollY>36),{passive:true});
menuToggle?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menuToggle.setAttribute('aria-expanded',String(open));menuToggle.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú')});
$$('#mainNav a').forEach(link=>link.addEventListener('click',()=>{nav.classList.remove('open');menuToggle?.setAttribute('aria-expanded','false');menuToggle?.setAttribute('aria-label','Abrir menú')}));

$$('[data-scroll]').forEach(btn=>btn.addEventListener('click',()=>$(btn.dataset.scroll)?.scrollIntoView({behavior:'smooth'})));
function selectTicketDate(date){
  state.ticketDate=date;
  state.date=date;
  $$('.ticket-date').forEach(button=>{const active=button.dataset.ticketDate===date;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  applyEventPricing(date,'ticket');
}
$$('.event-date-button').forEach(btn=>btn.addEventListener('click',()=>selectTicketDate(btn.dataset.eventDate||'')));
$$('.ticket-date').forEach(btn=>btn.addEventListener('click',()=>selectTicketDate(btn.dataset.ticketDate||'')));

const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.13});
$$('.reveal').forEach(el=>observer.observe(el));

const panel=$('#reservationPanel');
function clearTableSelection(){
  $$('.table').forEach(t=>t.classList.remove('is-selected'));
  state.table=null;
  tableDraft=null;
  $('.empty-selection',panel).hidden=true;
  panel.hidden=true;
  $('.active-selection',panel).hidden=true;
}
function renderTableAvailability(){
  const data=demoStore?.load();
  const event=demoStore?.eventByDate(state.tableDate,data);
  const stored=data&&event?data.tables.filter(t=>t.eventId===event.id&&t.status!=='Disponible').map(t=>t.code):null;
  const occupied=stored||tableAvailability[state.tableDate]||[];
  $$('.table').forEach(table=>{
    const unavailable=!event||occupied.includes(table.dataset.table);
    table.classList.toggle('occupied',unavailable);
    table.disabled=unavailable;
    table.setAttribute('aria-label',`${table.dataset.table} · ${unavailable?'No disponible':'Disponible'}`);
  });
  $('#mapDateLabel').textContent=state.tableDate?formatEventDate(state.tableDate).split(' · ')[0]:'SIN FECHAS DISPONIBLES';
}
function applyEventPricing(date,scope="both"){
  const data=demoStore?.load();
  const event=demoStore?.eventByDate(date,data);
  if(!event)return;
  if(scope!=='table') $$('.ticket-card').forEach(card=>{
    const vip=card.dataset.type.includes('VIP');
    const price=vip?event.vipPrice:event.generalPrice;
    card.dataset.price=String(price);
    const label=$('.ticket-bottom strong',card);if(label)label.textContent=formatBs(price);
  });
  if(scope==='ticket')return;
  $$('.table').forEach(table=>{
    const vip=table.dataset.zone==='VIP';
    table.dataset.price=String(vip?event.tableVipPrice:event.tableGeneralPrice);
    table.dataset.bands=String(vip?event.vipBands:event.generalBands);
  });
  const pricing=$$('.table-pricing>div');
  if(pricing[0]){pricing[0].querySelector('strong').textContent=formatBs(event.tableGeneralPrice);pricing[0].querySelector('small').textContent=`${event.generalBands} MANILLAS · CONSUMO INCLUIDO`}
  if(pricing[1]){pricing[1].querySelector('strong').textContent=formatBs(event.tableVipPrice);pricing[1].querySelector('small').textContent=`${event.vipBands} MANILLAS · CONSUMO INCLUIDO`}
}
$$('.table-date').forEach(btn=>btn.addEventListener('click',()=>{
  state.tableDate=btn.dataset.tableDate;
  state.date=state.tableDate;
  applyEventPricing(state.tableDate,'table');
  $$('.table-date').forEach(dateBtn=>{const active=dateBtn===btn;dateBtn.classList.toggle('active',active);dateBtn.setAttribute('aria-pressed',String(active));});
  clearTableSelection();
  renderTableAvailability();
}));
$$('.table').forEach(table=>table.addEventListener('click',()=>{
  if(table.disabled)return;
  $$('.table').forEach(t=>t.classList.remove('is-selected'));
  table.classList.add('is-selected');
  state.kind='table'; state.date=state.tableDate; state.table=table.dataset.table; state.type=`Mesa ${table.dataset.table} · ${table.dataset.zone}`; state.price=Number(table.dataset.price); state.quantity=1;
  tableDraft={kind:'table',type:state.type,table:state.table,price:state.price,quantity:1,date:state.date};
  $('#selectedTable').textContent=table.dataset.table;
  $('#selectedZone').textContent=table.dataset.zone.toUpperCase();
  $('#selectedPrice').textContent=`Bs ${Number(table.dataset.price).toLocaleString('es-BO')}`;
  $('#selectedBands').textContent=table.dataset.bands;
  $('#selectedDate').textContent=formatEventDate(state.tableDate).split(' · ')[0];
  panel.hidden=false; $('.empty-selection',panel).hidden=true; $('.active-selection',panel).hidden=false;
  if(innerWidth<900) panel.scrollIntoView({behavior:'smooth',block:'center'});
}));

$$('.choose-ticket').forEach(btn=>btn.addEventListener('click',()=>{
  const card=btn.closest('.ticket-card'); state.kind='ticket'; state.type=card.dataset.type; state.price=Number(card.dataset.price); state.quantity=1; state.table=null; state.date=state.ticketDate; openCheckout();
}));
$('#reserveButton').addEventListener('click',()=>{if(!tableDraft)return;Object.assign(state,tableDraft);openCheckout();});

const modal=$('#checkoutModal');
function openCheckout(){
  checkoutTrigger=document.activeElement;
  $('#orderType').textContent=state.type; $('#orderPrice').textContent=formatBs(state.price);
  $('#quantityRow').style.display=state.kind==='ticket'?'block':'none';
  $('#quantityRow select').value='1';
  $('#eventDate').value=state.date;
  $('#eventDate').disabled=state.kind==='table';
  $('.event-date-field').classList.toggle('date-locked',state.kind==='table');
  updateDateLabels(state.date);
  showStep(1); modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); document.body.style.overflow='hidden'; setTimeout(()=>$('input',modal)?.focus(),100);
}
function closeCheckout(){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.style.overflow='';$('#customerForm').reset();resetUpload();checkoutTrigger?.focus()}
$$('[data-close]').forEach(el=>el.addEventListener('click',closeCheckout));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))closeCheckout()});
function showStep(num){
  $$('.checkout-step').forEach(s=>s.classList.toggle('active',Number(s.dataset.step)===num));
  $$('.checkout-progress span').forEach((s,i)=>s.classList.toggle('active',i<num));
  $('.modal-dialog').scrollTop=0;
  const title=$(`.checkout-step[data-step="${num}"] h2`);
  if(title){title.id=num===1?'modalTitle':`checkoutTitle${num}`;title.tabIndex=-1;modal.setAttribute('aria-labelledby',title.id);if(modal.classList.contains('open'))title.focus();}
}
function formatBs(value){return `Bs ${Number(value).toLocaleString('es-BO')}`}
function formatEventDate(value){
  const event=demoStore?.eventByDate(value,demoStore?.load());
  if(event){const date=new Date(`${value}T12:00:00`);const label=date.toLocaleDateString('es-BO',{weekday:'long',day:'numeric',month:'long'});return`${label.charAt(0).toUpperCase()+label.slice(1)} · ${event.time}`}
  const labels={'2026-11-28':'Sábado 28 de noviembre · 22:00','2026-12-04':'Viernes 4 de diciembre · 22:00','2026-12-12':'Sábado 12 de diciembre · 22:00'};
  return labels[value]||'Selecciona una fecha';
}
function updateDateLabels(value){
  const label=formatEventDate(value);
  $('#orderDate').textContent=label;
  $('#paymentDate').textContent=label.toUpperCase();
  $('#confirmationDate').textContent=label.toUpperCase();
}
function updateCheckoutQuote(){
  if(state.kind==='ticket'){
    state.date=$('#eventDate').value;
    const event=demoStore?.eventByDate(state.date,demoStore?.load());
    if(event){state.price=state.type.includes('VIP')?event.vipPrice:event.generalPrice;selectTicketDate(state.date);}
    state.quantity=Number($('#quantityRow select').value)||1;
  }
  $('#orderPrice').textContent=formatBs(state.price*state.quantity);
  updateDateLabels(state.date);
}
$('#eventDate').addEventListener('change',updateCheckoutQuote);
$('#quantityRow select').addEventListener('change',updateCheckoutQuote);
$('#customerForm').addEventListener('submit',e=>{
  e.preventDefault(); const data=new FormData(e.target); if(state.kind==='ticket')state.date=String(data.get('eventDate')||''); state.quantity=state.kind==='ticket'?Number(data.get('quantity')):1; if(state.kind==='ticket'){selectTicketDate(state.date);const card=$$('.ticket-card').find(c=>c.dataset.type===state.type);if(card)state.price=Number(card.dataset.price)} const total=state.price*state.quantity;
  customerDraft={name:String(data.get('name')||''),phone:String(data.get('phone')||''),email:String(data.get('email')||''),promoter:String(data.get('promoter')||'').trim().toUpperCase()};
  updateDateLabels(state.date); $('#paymentTotal').textContent=formatBs(total); createFakeQr(`${state.type}-${state.date}-${total}`); showStep(2);
});
$('#paidButton').addEventListener('click',()=>showStep(3));
$$('[data-prev]').forEach(btn=>btn.addEventListener('click',()=>showStep(Number(btn.dataset.prev))));
const upload=$('#receiptUpload');
upload.addEventListener('change',()=>{
  const file=upload.files[0]; if(!file)return resetUpload();
  if(file.size>10*1024*1024){alert('El archivo supera los 10 MB.');upload.value='';return resetUpload()}
  $('#uploadTitle').textContent=file.name; $('#uploadHint').textContent=`${(file.size/1024/1024).toFixed(2)} MB · Listo para enviar`; $('.upload-box').classList.add('has-file'); $('#confirmButton').disabled=false;
});
function resetUpload(){upload.value='';$('#uploadTitle').textContent='Seleccionar comprobante';$('#uploadHint').textContent='JPG, PNG o PDF · Máx. 10 MB';$('.upload-box').classList.remove('has-file');$('#confirmButton').disabled=true}
$('#confirmButton').addEventListener('click',()=>{
  const file=upload.files[0];
  const total=state.price*state.quantity;
  const requestId=`DF-${String(Date.now()).slice(-5)}`;
  if(demoStore){
    demoStore.update(data=>{
      const event=demoStore.eventByDate(state.date,data);
      const type=state.kind==='table'?(String(state.type).includes('VIP')?'Mesa VIP':'Mesa General'):(String(state.type).includes('VIP')?'VIP':'General');
      data.orders.unshift({id:requestId,eventId:event?.id||data.selectedEventId,customer:customerDraft.name,phone:customerDraft.phone,email:customerDraft.email,kind:state.kind,type,table:state.table||'',quantity:state.quantity,amount:total,status:'Pendiente',promoter:customerDraft.promoter,receipt:file?.name||'comprobante-demo.jpg',createdAt:new Date().toLocaleTimeString('es-BO',{hour:'2-digit',minute:'2-digit',hour12:false}),bandsDelivered:0});
      if(state.kind==='table'&&state.table&&event){
        const table=data.tables.find(t=>t.eventId===event.id&&t.code===state.table);
        if(table){table.status='Pendiente';table.customer=customerDraft.name;table.initialBalance=total;table.balance=total}
      }
    });
  }
  $('.confirmation-code strong').textContent=`#${requestId}`;
  renderTableAvailability();
  if(state.kind==='table')clearTableSelection();
  showStep(4);
});

function createFakeQr(seed){
  const qr=$('#fakeQr'); qr.innerHTML=''; let hash=[...seed].reduce((a,c)=>a+c.charCodeAt(0),0);
  const uploaded=demoStore?.load()?.qr?.image;
  if(uploaded){qr.innerHTML=`<img src="${uploaded}" alt="QR de pago de Diana">`;return}
  for(let r=0;r<13;r++)for(let c=0;c<13;c++){
    const cell=document.createElement('i'); const finder=(r<4&&c<4)||(r<4&&c>8)||(r>8&&c<4); const dark=finder?((r+c)%3!==1):((r*7+c*11+hash)%5<2); if(dark)cell.className='dark'; qr.appendChild(cell);
  }
}
createFakeQr('diana');
applyEventPricing(state.tableDate);
renderTableAvailability();

const legalCopy={
  privacy:{title:'Política de privacidad',body:'<p>Para gestionar compras y reservas podemos solicitar nombre, correo, WhatsApp y el comprobante de pago. Estos datos se utilizan únicamente para validar el pago, confirmar el acceso y atender consultas relacionadas con la reserva.</p><p>No vendemos información personal. Los datos se conservan solo durante el tiempo necesario para administrar la operación y cumplir obligaciones aplicables. Puedes solicitar acceso, corrección o eliminación mediante los canales oficiales de Diana.</p>'},
  terms:{title:'Términos y condiciones',body:'<p>El acceso está permitido únicamente a mayores de 18 años con documento de identidad vigente. Diana se reserva el derecho de admisión conforme a la normativa aplicable y sus reglas de convivencia.</p><p>La programación, los horarios y las áreas habilitadas pueden cambiar por razones operativas o de fuerza mayor. La compra implica aceptar las reglas del evento y mantener una conducta respetuosa dentro del establecimiento.</p>'},
  purchases:{title:'Compras y reservas',body:'<p>Una entrada o mesa queda confirmada solamente después de que Diana valide el comprobante de pago. La disponibilidad mostrada debe verificarse al momento de la confirmación.</p><p>Las mesas incluyen consumo por el valor indicado y la cantidad de manillas informada. Cambios de fecha, cancelaciones o devoluciones se revisan según las condiciones comunicadas para cada evento. No compartas tu confirmación con terceros.</p>'},
  cookies:{title:'Política de cookies',body:'<p>Esta versión demostrativa no utiliza cookies publicitarias ni herramientas de seguimiento. En una versión comercial, cualquier tecnología necesaria para seguridad, preferencias o medición se informará y gestionará conforme a la normativa aplicable.</p>'}
};
const legalModal=$('#legalModal');
let legalTrigger;
$$('.legal-link').forEach(btn=>btn.addEventListener('click',()=>{const copy=legalCopy[btn.dataset.legal];if(!copy)return;legalTrigger=document.activeElement;$('#legalTitle').textContent=copy.title;$('#legalContent').innerHTML=copy.body;legalModal.classList.add('open');legalModal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';$('.modal-close',legalModal).focus()}));
$$('[data-legal-close]').forEach(el=>el.addEventListener('click',()=>{legalModal.classList.remove('open');legalModal.setAttribute('aria-hidden','true');document.body.style.overflow='';legalTrigger?.focus()}));

// Keep keyboard navigation within the open purchase or legal dialog.
document.addEventListener('keydown',event=>{
  const activeModal=$('.modal.open');
  if(!activeModal)return;
  if(event.key==='Escape'&&activeModal===legalModal){
    activeModal.classList.remove('open');activeModal.setAttribute('aria-hidden','true');document.body.style.overflow='';legalTrigger?.focus();
  }
  if(event.key!=='Tab')return;
  const controls=$$('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]',activeModal).filter(element=>element.getClientRects().length);
  const first=controls[0],last=controls[controls.length-1];
  if(!first)return;
  if(event.shiftKey&&(document.activeElement===first||!controls.includes(document.activeElement))){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&(document.activeElement===last||!controls.includes(document.activeElement))){event.preventDefault();first.focus();}
});
