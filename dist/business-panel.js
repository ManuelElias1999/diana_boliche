(function () {
  'use strict';
  const model = window.DianaBusiness;
  let ctx, inventoryFilter = '', expenseScope = 'evento';
  const esc = (v = '') => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => `Bs ${Number(n || 0).toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const date = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/La_Paz' });
  const labelDate = (s) => s ? new Date(`${s.slice(0,10)}T12:00:00`).toLocaleDateString('es-BO') : '—';
  const db = () => ctx.store.load();
  const event = () => ctx.store.selectedEvent(db());
  const employeeName = (d, id) => d.business.employees.find((e) => e.id === id)?.name || 'Empleado';
  const productName = (d, id) => d.products.find((p) => p.id === id)?.name || 'Artículo';
  const button = (action, text, id = '', secondary = false) => `<button type="button" class="${secondary ? 'btn secondary' : 'btn'}" data-business="${action}" data-id="${esc(id)}">${text}</button>`;
  const stats = (items) => `<section class="kpis business-kpis">${items.map(([label,value,note]) => `<article class="kpi"><span class="label">${label}</span><strong>${value}</strong><span class="muted">${note}</span></article>`).join('')}</section>`;
  const header = (kicker, title, description, actions = '') => `<div class="view-header"><div><span>${kicker}</span><h2>${title}</h2><p>${esc(description)}</p></div><div class="business-actions">${actions}</div></div>`;
  const table = (heads, rows, empty = 'No hay registros todavía.') => `<div class="table-wrap"><table class="data-table"><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${heads.length}" class="business-empty">${empty}</td></tr>`}</tbody></table></div>`;
  const badge = (text, good = false) => `<span class="badge ${good ? 'ok' : 'pending'}">${esc(text)}</span>`;
  const status = (r) => badge(model.status(r), model.status(r) === 'Pagado');
  const hasReceipt = (r) => !!r.receipt || r.payments?.some((p) => p.receipt);
  const options = (list, selected) => list.map((v) => `<option ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const input = (label, name, value = '', type = 'text', extra = '', wide = false) => `<label class="${wide ? 'span-2' : ''}">${label}<input type="${type}" name="${name}" value="${esc(value)}" ${extra}></label>`;
  const select = (label, name, list, selected, wide = false) => `<label class="${wide ? 'span-2' : ''}">${label}<select name="${name}">${options(list, selected)}</select></label>`;
  const scopeField = (d, selected = event().id) => `<label>Asignar gasto a<select name="eventId"><option value="" ${!selected ? 'selected' : ''}>Empresa · gasto general</option>${d.events.map((e) => `<option value="${esc(e.id)}" ${e.id === selected ? 'selected' : ''}>${esc(e.name)} · ${labelDate(e.date)}</option>`).join('')}</select></label>`;
  const receiptField = () => '<label class="span-2">Comprobante opcional<input type="file" name="receiptFile" accept="image/png,image/jpeg,image/webp,application/pdf"><small>PNG, JPG, WebP o PDF. Máximo 1 MB; guardado local en esta demo.</small></label>';
  const form = (type, contents, submit = 'Guardar') => `<form data-business-form="${type}" class="form-grid">${contents}<p class="form-error span-2" role="alert" hidden></p><button class="btn span-2" type="submit">${submit}</button></form>`;
  function ledgerTable(d, rows) {
    return table(['Fecha / concepto','Categoría / proveedor','Total','Pagado','Pendiente','Estado','Acciones'], rows.map((r) => [
      `<b>${esc(r.concept)}</b><small>${labelDate(r.date)} · ${r.eventId ? esc(d.events.find((e) => e.id === r.eventId)?.name || 'Evento') : 'Empresa'}</small>`,
      `${esc(r.category)}<small>${esc(r.supplier || (r.employeeId ? employeeName(d,r.employeeId) : '—'))}</small>`, money(r.amount), money(r.paidAmount), money(model.round(r.amount-r.paidAmount)), status(r),
      `<div class="row-actions">${r.paidAmount < r.amount ? button('pay','Registrar pago',r.id,true) : ''}${hasReceipt(r) ? button('receipt','Comprobantes',r.id,true) : '<span class="muted">Sin comprobante</span>'}</div>`
    ]));
  }
  function company(d) {
    const all = d.business.ledger;
    const totals = d.events.map((e) => ({ ...model.summary(d,e.id), event:e }));
    const expenses = all.reduce((s,r) => s+r.amount,0), paid = all.reduce((s,r) => s+r.paidAmount,0);
    const revenue = totals.reduce((s,r) => s+r.revenue,0);
    return `${header('ADMINISTRACIÓN CENTRAL','Gestión de la empresa','Una vista de todas las fechas, el personal, los compromisos y la caja. Los montos corresponden a los registros de esta demostración.',button('expense','Registrar gasto'))}
      ${stats([['Ingresos registrados',money(revenue),'Todas las fechas · sin duplicar consumo de mesas'],['Gastos comprometidos',money(expenses),'Incluye compras y obligaciones de personal'],['Pendiente de pago',money(expenses-paid),'Saldos por pagar a personal y proveedores'],['Equipo activo',d.business.employees.filter((e) => e.active).length,'Empleados, independientes de los usuarios de acceso']])}
      <article class="card"><div class="card-head"><div><h2>Una cuenta por cada noche</h2><p>El presupuesto y los movimientos son independientes para cada evento.</p></div></div>${table(['Evento','Presupuesto','Comprometido','Pagado','Ingresos','Saldo de caja',''],totals.map((s) => [`<b>${esc(s.event.name)}</b><small>${labelDate(s.event.date)}</small>`,money(s.planned),money(s.committed),money(s.paid),money(s.revenue),`<b class="${s.cashBalance < 0 ? 'danger-text' : ''}">${money(s.cashBalance)}</b>`,button('open-night','Ver noche',s.event.id,true)]))}</article>
      <section class="business-two"><article class="card"><div class="card-head"><div><h2>Gastos generales</h2><p>Salarios mensuales, alquiler y otros gastos sin evento asignado.</p></div></div>${ledgerTable(d,all.filter((r) => !r.eventId))}</article><article class="card"><div class="card-head"><div><h2>Últimos movimientos</h2><p>Responsable y fecha de cada operación administrativa.</p></div></div>${d.business.audit.length ? `<ul class="business-timeline">${d.business.audit.slice(0,6).map((a) => `<li><b>${esc(a.action)}</b><span>${esc(a.detail)}</span><small>${esc(a.operator)} · ${new Date(a.at).toLocaleString('es-BO')}</small></li>`).join('')}</ul>` : '<p class="muted">Aquí aparecerán los cambios que registres.</p>'}</article></section>
      <p class="business-note">El saldo de caja es ingresos registrados menos pagos registrados. No equivale a utilidad contable ni incluye impuestos calculados automáticamente.</p>`;
  }
  function budget(d) {
    const s = model.summary(d,event().id);
    return `${header('PLANIFICACIÓN POR FECHA','Presupuesto de la noche',`${event().name} · ${labelDate(event().date)}. Planifica antes de abrir y compara con lo que realmente se contrató o compró.`,button('budget','Editar presupuesto'))}
      ${stats([['Presupuesto',money(s.planned),'Suma de las categorías planificadas'],['Comprometido',money(s.committed),'Gastos registrados, pagados o pendientes'],['Por comprometer',money(s.available),s.available < 0 ? 'Se superó el presupuesto' : 'Presupuesto menos comprometido'],['Pendiente de pago',money(s.pending),'Compromisos todavía no pagados']])}
      <section class="business-two"><article class="card"><div class="card-head"><div><h2>Planificado frente a comprometido</h2><p>Incluye personal asignado y compras de stock de esta fecha.</p></div></div>${table(['Categoría','Presupuesto','Real / comprometido','Diferencia'],model.categories.map((category) => {
        const planned=s.budget?.allocations[category] || 0, actual=s.rows.filter((r) => r.category===category).reduce((a,r) => a+r.amount,0);
        return [esc(category),money(planned),money(actual),`<span class="${actual > planned ? 'danger-text' : ''}">${money(planned-actual)}</span>`];
      }))}</article><article class="card"><div class="card-head"><div><h2>Caja del evento</h2><p>Ingresos confirmados y pagos efectivamente registrados.</p></div></div><div class="business-balance"><span>Saldo de caja registrado</span><strong>${money(s.cashBalance)}</strong><p>${money(s.revenue)} de ingresos menos ${money(s.paid)} pagados.</p></div><div class="notice">${esc(s.budget?.notes || 'Aún no hay un presupuesto definido para esta fecha. Puedes crearlo sin afectar otras noches.')}</div>${button('expense','Registrar gasto')}${button('assign','Asignar personal','',true)}</article></section>
      <article class="card"><div class="card-head"><div><h2>Movimientos de esta noche</h2><p>Cada pago reduce su obligación original, sin duplicar el gasto.</p></div></div>${ledgerTable(d,s.rows)}</article>`;
  }
  function staff(d) {
    const shifts = d.business.ledger.filter((r) => r.kind==='salary' && r.eventId===event().id);
    return `${header('PERSONAL Y REMUNERACIONES','Empleados y salarios','Registra cargos y remuneraciones. Asigna turnos a cada noche y registra anticipos o pagos parciales con respaldo.',button('employee','Agregar empleado')+button('assign','Asignar turno','',true)+button('monthly','Sueldo mensual','',true))}
      ${stats([['Empleados activos',d.business.employees.filter((e) => e.active).length,'Plantilla de la empresa'],['Personal esta noche',shifts.length,'Turnos del evento seleccionado'],['Costo de personal',money(shifts.reduce((s,r) => s+r.amount,0)),'Comprometido para esta noche'],['Pendiente esta noche',money(shifts.reduce((s,r) => s+r.amount-r.paidAmount,0)),'Saldo luego de anticipos y pagos']])}
      <article class="card"><div class="card-head"><div><h2>Equipo de Diana</h2><p>La ficha laboral no crea automáticamente un usuario con acceso al sistema.</p></div></div>${table(['Empleado','Cargo','Modalidad','Salario de referencia','Estado','Acciones'],d.business.employees.map((e) => [`<b>${esc(e.name)}</b><small>${esc(e.phone || 'Sin teléfono')}</small>`,esc(e.position),esc(e.payType),money(e.salary),badge(e.active?'Activo':'Inactivo',e.active),`<div class="row-actions">${button('employee','Editar',e.id,true)}${button('toggle-employee',e.active?'Desactivar':'Activar',e.id,true)}</div>`]))}</article>
      <article class="card"><div class="card-head"><div><h2>Turnos y pagos de ${esc(event().name)}</h2><p>Un solo compromiso por empleado y noche. Los pagos parciales actualizan su saldo.</p></div></div>${ledgerTable(d,shifts)}</article>
      <article class="card"><div class="card-head"><div><h2>Sueldos mensuales</h2><p>Un registro por empleado y mes, como gasto general de la empresa.</p></div></div>${ledgerTable(d,d.business.ledger.filter((r) => r.kind==='salary' && !r.eventId))}</article>
      <p class="business-note">El sueldo mensual se registra una sola vez como gasto general; no se carga completo en cada noche. Si asignas una parte a un evento, evita registrarla nuevamente como sueldo mensual. Esta demo no liquida beneficios sociales automáticamente.</p>`;
  }
  function expenses(d) {
    const rows=d.business.ledger.filter((r) => expenseScope==='empresa' ? !r.eventId : r.eventId===event().id);
    return `${header('GASTOS Y PROVEEDORES','Compras y gastos','Conserva concepto, responsable, fecha, importe, saldo y comprobante. Las compras de inventario también actualizan existencias.',button('expense','Nuevo gasto')+button('purchase','Comprar stock','',true))}
      <div class="business-scope">${button('scope-event',`Evento · ${esc(event().name)}`,'',expenseScope!=='evento')}${button('scope-company','Gastos generales','',expenseScope!=='empresa')}${button('export','Exportar CSV','',true)}</div>
      ${stats([['Total comprometido',money(rows.reduce((s,r) => s+r.amount,0)),'Pagado más pendiente'],['Pagado',money(rows.reduce((s,r) => s+r.paidAmount,0)),'Pagos y anticipos registrados'],['Pendiente',money(rows.reduce((s,r) => s+r.amount-r.paidAmount,0)),'Obligaciones abiertas'],['Con comprobante',rows.filter(hasReceipt).length,`de ${rows.length} movimientos`]])}
      <article class="card">${ledgerTable(d,rows)}</article>`;
  }
  function inventory(d) {
    const products=d.products.filter((p) => `${p.name} ${p.category} ${p.location}`.toLowerCase().includes(inventoryFilter));
    const low=d.products.filter((p) => p.active && p.stock<=p.minStock);
    return `${header('EXISTENCIAS Y COSTOS','Inventario de la empresa','Bebidas, manillas, insumos, limpieza y equipamiento. Las compras registran su costo y las salidas conservan su motivo.',button('product','Agregar artículo')+button('purchase','Registrar compra','',true))}
      ${stats([['Valor del stock',money(d.products.reduce((s,p) => s+p.stock*p.cost,0)),'Costo promedio registrado · no precio de venta'],['Artículos activos',d.products.filter((p) => p.active).length,'Todas las categorías y ubicaciones'],['Por reponer',low.length,'Existencias iguales o menores al mínimo'],['Compras registradas',d.business.ledger.filter((r) => r.kind==='purchase').length,'Con proveedor y respaldo opcional']])}
      <article class="card"><div class="toolbar"><label class="business-search">Buscar artículo, categoría o ubicación<input id="businessInventorySearch" value="${esc(inventoryFilter)}" placeholder="Ej. manillas, cerveza, depósito"></label>${button('movement','Registrar entrada / salida','',true)}</div><div id="businessInventoryRows">${inventoryRows(products)}</div></article>
      <section class="business-two"><article class="card"><div class="card-head"><div><h2>Lista de reposición</h2><p>Reposición sugerida hasta el mínimo más una unidad.</p></div></div>${table(['Artículo','Stock / mínimo','Reponer'],low.map((p) => [esc(p.name),`${p.stock} / ${p.minStock}`,`${model.round(p.minStock+1-p.stock)} ${esc(p.unit)}`]),'Todo el inventario está por encima del mínimo.')}</article>
      <article class="card"><div class="card-head"><div><h2>Últimos movimientos de stock</h2><p>Compras, ventas, consumo interno y pérdidas.</p></div></div>${table(['Artículo / motivo','Cantidad','Responsable'],d.business.movements.slice(0,12).map((m) => [`<b>${esc(productName(d,m.productId))}</b><small>${esc(m.reason)} · ${labelDate(m.date)}</small>`,`${m.delta>0?'+':''}${m.delta}`,esc(m.operator)]))}</article></section>`;
  }
  function inventoryRows(products) {
    return table(['Artículo / ubicación','Costo unitario','Precio de venta','Stock / mínimo','Estado','Acciones'],products.map((p) => [
      `<b>${esc(p.name)}</b><small>${esc(p.category)} · ${esc(p.location)} · ${esc(p.unit)}</small>`,money(p.cost),p.sellAtBar?money(p.price):'Uso interno',`<b class="${p.stock<=p.minStock?'danger-text':''}">${p.stock}</b> / ${p.minStock}`,badge(!p.active?'Inactivo':p.stock<=p.minStock?'Reponer':'Disponible',p.active&&p.stock>p.minStock),`<div class="row-actions">${button('product','Editar',p.id,true)}${button('movement','Movimiento',p.id,true)}</div>`
    ]));
  }
  function open(action, id) {
    const d=db(), current=event();
    if(action==='employee') {
      const e=d.business.employees.find((r) => r.id===id)||{id:'',name:'',position:'',phone:'',payType:'Por noche',salary:0};
      ctx.modal(e.id?'Editar empleado':'Agregar empleado',form('employee',`<input type="hidden" name="id" value="${esc(e.id)}">${input('Nombre completo','name',e.name,'text','required maxlength="100"',true)}${input('Cargo','position',e.position,'text','required')}${input('Teléfono','phone',e.phone)}${select('Modalidad','payType',['Por noche','Mensual'],e.payType)}${input('Salario de referencia (Bs)','salary',e.salary,'number','min="0" step="0.01" required')}`));
    }
    if(action==='assign') {
      const employees=d.business.employees.filter((e) => e.active);
      ctx.modal('Asignar turno a la noche',employees.length ? form('assign',`<label class="span-2">Empleado<select name="employeeId" id="businessShiftEmployee">${employees.map((e) => `<option value="${esc(e.id)}">${esc(e.name)} · ${esc(e.position)}</option>`).join('')}</select></label>${input('Fecha','eventDisplay',`${current.name} · ${labelDate(current.date)}`,'text','disabled',true)}${input('Importe de este turno (Bs)','amount',employees[0].payType==='Por noche'?employees[0].salary:'','number','min="0.01" step="0.01" required',true)}<p class="business-note span-2">Para personal mensual, escribe solo la parte que corresponde a esta noche.</p>`,'Asignar turno') : '<p>Primero registra un empleado activo.</p>');
    }
    if(action==='budget') {
      const s=model.summary(d,current.id);
      ctx.modal('Presupuesto de la noche',form('budget',model.categories.map((c) => input(`${esc(c)} (Bs)`,c,s.budget?.allocations[c]||0,'number','min="0" step="0.01" required')).join('')+`<label class="span-2">Notas<textarea name="notes" rows="3" maxlength="500">${esc(s.budget?.notes||'')}</textarea></label>`),true);
    }
    if(action==='monthly') {
      const employees=d.business.employees.filter((e) => e.active && e.payType==='Mensual');
      ctx.modal('Registrar sueldo mensual',employees.length ? form('monthly',`<label class="span-2">Empleado mensual<select name="employeeId" id="businessMonthlyEmployee">${employees.map((e) => `<option value="${esc(e.id)}">${esc(e.name)} · ${esc(e.position)}</option>`).join('')}</select></label>`+input('Período','period',date().slice(0,7),'month','required')+input('Sueldo del mes (Bs)','amount',employees[0].salary,'number','min="0.01" step="0.01" required')+'<p class="business-note span-2">Crea una obligación pendiente. Puedes pagarla completa o registrar anticipos desde la tabla de sueldos.</p>','Registrar sueldo') : '<p>No hay empleados activos con modalidad Mensual.</p>');
    }
    if(action==='expense') ctx.modal('Registrar gasto',form('expense',input('Concepto','concept','','text','required maxlength="160"',true)+select('Categoría','category',model.categories.filter((c) => c!=='Compras de stock'),'Artistas y DJ')+scopeField(d,expenseScope==='empresa'?'':current.id)+input('Total comprometido (Bs)','amount','','number','min="0.01" step="0.01" required')+input('Pago inicial / anticipo (Bs)','paidAmount',0,'number','min="0" step="0.01" required')+input('Proveedor o beneficiario','supplier','','text','maxlength="120"')+input('Fecha','date',current.date,'date','required')+select('Método de pago','payment',['Efectivo','QR','Tarjeta','Transferencia'],'QR')+receiptField()),true);
    if(action==='pay') {
      const r=d.business.ledger.find((r) => r.id===id); if(!r)return;
      ctx.modal('Registrar pago / anticipo',form('pay',`<input type="hidden" name="id" value="${esc(id)}"><p class="span-2">${esc(r.concept)} · Pendiente: <b>${money(r.amount-r.paidAmount)}</b></p>`+input('Importe a pagar (Bs)','amount',model.round(r.amount-r.paidAmount),'number',`min="0.01" max="${model.round(r.amount-r.paidAmount)}" step="0.01" required`)+select('Método','payment',['Efectivo','QR','Tarjeta','Transferencia'],'QR')+receiptField()),true);
    }
    if(action==='product') {
      const p=d.products.find((p) => p.id===id)||{id:'',name:'',category:'Insumos',cost:0,price:0,stock:0,minStock:0,unit:'unidad',location:'Depósito',sellAtBar:false};
      ctx.modal(p.id?'Editar artículo':'Agregar artículo',form('product',`<input type="hidden" name="id" value="${esc(p.id)}">`+input('Nombre del artículo','name',p.name,'text','required maxlength="100"',true)+select('Categoría','category',['Botellas','Cervezas','Shots','Otros','Insumos','Limpieza','Equipamiento'],p.category)+input('Ubicación','location',p.location,'text','required')+input('Unidad (botella, caja, unidad…)','unit',p.unit,'text','required')+input('Costo unitario (Bs)','cost',p.cost,'number','min="0" step="0.01" required')+input('Precio de venta (Bs)','price',p.price,'number','min="0" step="0.01" required')+input('Stock mínimo','minStock',p.minStock,'number','min="0" step="0.01" required')+(!p.id?input('Stock inicial','stock',0,'number','min="0" step="0.01" required'):'')+`<label class="business-checkbox span-2"><input type="checkbox" name="sellAtBar" ${p.sellAtBar?'checked':''}> Vender este artículo en Barra</label>`),true);
    }
    if(action==='purchase') {
      const products=d.products.filter((p) => p.active);
      ctx.modal('Registrar compra de inventario',products.length?form('purchase',`<label class="span-2">Artículo<select name="productId">${products.map((p) => `<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.unit)}</option>`).join('')}</select></label>`+input('Cantidad recibida','quantity','','number','min="0.01" step="0.01" required')+input('Costo por unidad (Bs)','unitCost','','number','min="0.01" step="0.01" required')+input('Proveedor','supplier','','text','required maxlength="120"')+scopeField(d)+input('Fecha de compra','date',current.date,'date','required')+select('Método','payment',['Efectivo','QR','Tarjeta','Transferencia'],'QR')+`<label class="business-checkbox span-2"><input type="checkbox" name="paid" checked> Compra pagada completamente</label><p class="business-note span-2">El total es cantidad × costo unitario. Aumenta el stock y recalcula el costo promedio. Si queda pendiente, se crea una cuenta por pagar.</p>`+receiptField(),'Guardar compra y actualizar stock'):'<p>Primero agrega un artículo activo al inventario.</p>',true);
    }
    if(action==='movement') ctx.modal('Movimiento de inventario',form('movement',`<label class="span-2">Artículo<select name="productId">${d.products.map((p) => `<option value="${esc(p.id)}" ${p.id===id?'selected':''}>${esc(p.name)} · Stock ${p.stock}</option>`).join('')}</select></label>`+select('Tipo','type',['Entrada','Consumo interno','Pérdida','Ajuste de salida'],'Consumo interno')+input('Cantidad','quantity','','number','min="0.01" step="0.01" required')+input('Motivo','reason','','text','required maxlength="200"',true)+scopeField(d)+input('Fecha','date',current.date,'date','required')));
    if(action==='receipt') {
      const r=d.business.ledger.find((r) => r.id===id); if(!r)return;
      const files=[r.receipt,...(r.payments || []).map((p) => p.receipt)].filter(Boolean);
      ctx.modal('Comprobantes del movimiento',files.map((file) => {
        const safe=/^data:(image\/(png|jpeg|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(file.data||'');
        return `<p>${esc(file.name)}</p>${safe ? `${file.type.startsWith('image/')?`<img class="business-receipt" src="${file.data}" alt="Comprobante de gasto">`:''}<a class="btn secondary" download="${esc(file.name)}" href="${file.data}">Descargar comprobante</a>`:'<p>Archivo no disponible.</p>'}`;
      }).join(''));
    }
  }
  async function attachment(formElement) {
    const file=formElement.elements.receiptFile?.files?.[0];
    if(!file)return null;
    if(!['image/png','image/jpeg','image/webp','application/pdf'].includes(file.type))throw new Error('Solo se admiten imágenes PNG, JPG, WebP o PDF.');
    if(file.size>1024*1024)throw new Error('El comprobante no puede superar 1 MB.');
    return {name:file.name,type:file.type,data:await new Promise((resolve,reject) => {const reader=new FileReader();reader.onload=() => resolve(reader.result);reader.onerror=() => reject(new Error('No se pudo leer el comprobante.'));reader.readAsDataURL(file);})};
  }
  function runMutation(fn,message) { try {ctx.store.update((d) => fn(d));ctx.close();ctx.refresh();ctx.toast(message);}catch(error){ctx.toast(error.message);} }
  document.addEventListener('click',(e) => {
    const b=e.target.closest('[data-business]');if(!b||!ctx||ctx.role!=='administrador')return;
    e.preventDefault();e.stopImmediatePropagation();
    const action=b.dataset.business,id=b.dataset.id;
    if(action==='open-night'){ctx.store.update((d) => {d.selectedEventId=id;});ctx.navigate('presupuesto');return;}
    if(action==='scope-event'||action==='scope-company'){expenseScope=action==='scope-event'?'evento':'empresa';ctx.refresh();return;}
    if(action==='toggle-employee'){runMutation((d) => {const employee=d.business.employees.find((p) => p.id===id);if(employee){employee.active=!employee.active;model.audit(d,'Estado de empleado',employee.name,ctx.operator);}},'Estado del empleado actualizado');return;}
    if(action==='export') {
      const d=db(), rows=d.business.ledger.filter((r) => expenseScope==='empresa'?!r.eventId:r.eventId===event().id);
      ctx.csv('gastos-diana.csv',[['Fecha','Concepto','Categoría','Evento','Total','Pagado','Pendiente','Responsable'],...rows.map((r) => [r.date,r.concept,r.category,r.eventId,r.amount,r.paidAmount,model.round(r.amount-r.paidAmount),r.operator])]);return;
    }
    open(action,id);
  },true);
  document.addEventListener('change',(e) => {
    if(!['businessShiftEmployee','businessMonthlyEmployee'].includes(e.target.id)||!ctx)return;
    const employee=db().business.employees.find((p) => p.id===e.target.value);
    e.target.form.elements.amount.value=e.target.id==='businessMonthlyEmployee'||employee?.payType==='Por noche'?employee.salary:'';
  });
  document.addEventListener('input',(e) => {
    if(e.target.id!=='businessInventorySearch'||!ctx)return;
    inventoryFilter=e.target.value.toLowerCase();
    document.querySelector('#businessInventoryRows').innerHTML=inventoryRows(db().products.filter((p) => `${p.name} ${p.category} ${p.location}`.toLowerCase().includes(inventoryFilter)));
  });
  document.addEventListener('submit',async(e) => {
    const f=e.target;if(!f.matches('[data-business-form]')||!ctx)return;
    e.preventDefault();e.stopImmediatePropagation();if(ctx.role!=='administrador')return;
    if(f.dataset.saving==='true')return;
    f.dataset.saving='true'; const submit=f.querySelector('[type="submit"]');submit.disabled=true;
    const errorNode=f.querySelector('.form-error');errorNode.hidden=true;
    const fields=Object.fromEntries(new FormData(f).entries());
    try {
      fields.receipt=await attachment(f);fields.sellAtBar=f.elements.sellAtBar?.checked===true;fields.paid=f.elements.paid?.checked===true;
      const type=f.dataset.businessForm, selectedEvent=event().id;
      ctx.store.update((d) => {
        if(type==='employee')model.saveEmployee(d,{...fields,active:d.business.employees.find((p) => p.id===fields.id)?.active??true},ctx.operator);
        else if(type==='budget')model.saveBudget(d,selectedEvent,fields,ctx.operator);
        else if(type==='expense')model.addExpense(d,fields,ctx.operator);
        else if(type==='assign')model.assignShift(d,{...fields,eventId:selectedEvent},ctx.operator);
        else if(type==='monthly')model.assignMonthlySalary(d,fields,ctx.operator);
        else if(type==='pay')model.pay(d,fields,ctx.operator);
        else if(type==='product')model.saveProduct(d,fields,ctx.operator);
        else if(type==='purchase')model.purchase(d,fields,ctx.operator);
        else if(type==='movement')model.adjustStock(d,fields,ctx.operator);
      });
      ctx.close();ctx.refresh();ctx.toast('Registro guardado correctamente');
    }catch(error){errorNode.textContent=error.message;errorNode.hidden=false;}
    finally{f.dataset.saving='false';submit.disabled=false;}
  },true);
  window.DianaBusinessPanel={configure(value){ctx=value;},render(view){const d=db();return ({empresa:company,presupuesto:budget,empleados:staff,gastos:expenses,inventario:inventory}[view]||company)(d);}};
})();
