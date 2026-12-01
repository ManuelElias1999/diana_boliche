(function (root) {
  'use strict';
  const categories = ['Personal', 'Artistas y DJ', 'Producción', 'Seguridad', 'Publicidad', 'Compras de stock', 'Servicios', 'Otros'];
  const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
  const id = (prefix) => `${prefix}-${root.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  const amount = (value, positive = false) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || (positive && n === 0)) throw new Error('Ingresa un monto válido.');
    return round(n);
  };
  const required = (value, label) => {
    const text = String(value || '').trim();
    if (!text) throw new Error(`Completa ${label}.`);
    return text;
  };
  const audit = (data, action, detail, operator) => {
    data.business.audit.unshift({ id: id('log'), action, detail, operator, at: new Date().toISOString() });
  };
  function initialize(data) {
    if (!data.business) {
      const firstEvent = data.events[0]?.id;
      data.business = {
        employees: [
          { id: 'emp-1', name: 'Valeria Rojas', position: 'Administración', phone: '', payType: 'Mensual', salary: 3500, active: true },
          { id: 'emp-2', name: 'Daniel Castro', position: 'Barra', phone: '', payType: 'Por noche', salary: 180, active: true },
          { id: 'emp-3', name: 'Marco Aguilar', position: 'Puerta', phone: '', payType: 'Por noche', salary: 150, active: true },
          { id: 'emp-4', name: 'Lucía Torres', position: 'Seguridad', phone: '', payType: 'Por noche', salary: 200, active: true }
        ],
        budgets: firstEvent ? [{ eventId: firstEvent, allocations: { Personal: 700, 'Artistas y DJ': 1000, Producción: 500, Seguridad: 500, Publicidad: 300, 'Compras de stock': 1200, Servicios: 200, Otros: 100 }, notes: 'Montos de ejemplo para planificar esta noche.' }] : [],
        ledger: firstEvent ? [
          { id: 'expense-demo-1', eventId: firstEvent, kind: 'expense', category: 'Artistas y DJ', concept: 'DJ residente', amount: 800, paidAmount: 400, supplier: 'Producción Diana', date: data.events[0].date, payment: 'QR', receipt: null, operator: 'Valeria R.' },
          { id: 'salary-demo-1', eventId: firstEvent, kind: 'salary', employeeId: 'emp-2', category: 'Personal', concept: 'Turno de Daniel Castro', amount: 180, paidAmount: 0, date: data.events[0].date, payment: 'Efectivo', receipt: null, operator: 'Valeria R.' }
        ] : [],
        movements: [], audit: []
      };
      const costs = { p1: 155, p2: 240, p3: 135, p4: 14, p5: 12, p6: 10, p7: 12, p8: 5, p9: 22 };
      data.products.forEach((p) => { p.cost = p.cost ?? costs[p.id] ?? 0; });
      const extras = [
        { id: 'supply-bands', name: 'Manillas General', category: 'Insumos', price: 0, cost: 0.8, stock: 380, minStock: 150, unit: 'unidad', location: 'Depósito', sellAtBar: false, active: true },
        { id: 'supply-cups', name: 'Vasos descartables', category: 'Insumos', price: 0, cost: 0.4, stock: 85, minStock: 100, unit: 'unidad', location: 'Depósito', sellAtBar: false, active: true },
        { id: 'supply-clean', name: 'Desinfectante 5 L', category: 'Limpieza', price: 0, cost: 45, stock: 2, minStock: 3, unit: 'bidón', location: 'Limpieza', sellAtBar: false, active: true }
      ];
      extras.forEach((p) => { if (!data.products.some((old) => old.id === p.id)) data.products.push(p); });
    }
    for (const p of data.products) {
      p.cost ??= 0; p.unit ??= 'unidad'; p.location ??= 'Barra'; p.sellAtBar ??= true;
    }
    return data;
  }
  const status = (record) => record.paidAmount >= record.amount ? 'Pagado' : record.paidAmount > 0 ? 'Parcial' : 'Pendiente';
  function saveEmployee(data, fields, operator) {
    initialize(data);
    const employee = { name: required(fields.name, 'el nombre'), position: required(fields.position, 'el cargo'), phone: String(fields.phone || '').trim(), payType: fields.payType, salary: amount(fields.salary), active: fields.active !== false };
    if (!['Mensual', 'Por noche'].includes(employee.payType)) throw new Error('Selecciona una modalidad de pago.');
    if (fields.id) {
      const existing = data.business.employees.find((p) => p.id === fields.id);
      if (!existing) throw new Error('No se encontró al empleado.');
      Object.assign(existing, employee);
    } else data.business.employees.push({ ...employee, id: id('emp') });
    audit(data, 'Empleado guardado', employee.name, operator);
  }
  function addExpense(data, fields, operator) {
    const total = amount(fields.amount, true), paidAmount = amount(fields.paidAmount || 0);
    if (paidAmount > total) throw new Error('El pago no puede superar el total.');
    if (!categories.includes(fields.category)) throw new Error('Selecciona una categoría válida.');
    if (fields.eventId && !data.events.some((e) => e.id === fields.eventId)) throw new Error('Evento no válido.');
    const record = { id: id('expense'), kind: 'expense', eventId: fields.eventId || '', category: fields.category, concept: required(fields.concept, 'el concepto'), supplier: String(fields.supplier || '').trim(), date: required(fields.date, 'la fecha'), amount: total, paidAmount, payment: fields.payment || 'Efectivo', receipt: fields.receipt || null, operator };
    data.business.ledger.unshift(record);
    audit(data, 'Gasto registrado', `${record.concept}: ${total}`, operator);
    return record;
  }
  function assignShift(data, fields, operator) {
    const employee = data.business.employees.find((p) => p.id === fields.employeeId && p.active);
    const event = data.events.find((e) => e.id === fields.eventId);
    if (!employee || !event) throw new Error('Selecciona empleado y evento válidos.');
    if (data.business.ledger.some((r) => r.kind === 'salary' && r.employeeId === employee.id && r.eventId === event.id)) throw new Error('Este empleado ya tiene un turno asignado a esta noche.');
    const record = { id: id('salary'), kind: 'salary', employeeId: employee.id, eventId: event.id, category: 'Personal', concept: `Turno de ${employee.name}`, date: event.date, amount: amount(fields.amount, true), paidAmount: 0, payment: 'Efectivo', receipt: null, operator };
    data.business.ledger.unshift(record);
    audit(data, 'Turno asignado', `${employee.name} · ${event.name}`, operator);
  }
  function pay(data, fields, operator) {
    const record = data.business.ledger.find((r) => r.id === fields.id);
    if (!record) throw new Error('El movimiento no existe.');
    const value = amount(fields.amount, true);
    if (value > round(record.amount - record.paidAmount)) throw new Error('El pago supera el saldo pendiente.');
    record.paidAmount = round(record.paidAmount + value);
    record.payment = fields.payment;
    record.payments ??= [];
    record.payments.push({ amount:value, payment:fields.payment, receipt:fields.receipt || null, operator, at:new Date().toISOString() });
    audit(data, 'Pago registrado', `${record.concept}: ${value}`, operator);
  }
  function assignMonthlySalary(data, fields, operator) {
    const employee = data.business.employees.find((e) => e.id === fields.employeeId && e.active && e.payType === 'Mensual');
    if (!employee || !/^\d{4}-(0[1-9]|1[0-2])$/.test(fields.period || '')) throw new Error('Selecciona empleado mensual y período válidos.');
    if (data.business.ledger.some((r) => r.kind === 'salary' && r.employeeId === employee.id && r.period === fields.period)) throw new Error('Ya se registró el sueldo de este empleado para ese mes.');
    data.business.ledger.unshift({ id:id('salary'),kind:'salary',eventId:'',employeeId:employee.id,period:fields.period,category:'Personal',concept:`Sueldo ${fields.period} · ${employee.name}`,date:`${fields.period}-01`,amount:amount(fields.amount,true),paidAmount:0,payment:'Transferencia',receipt:null,operator });
    audit(data,'Sueldo mensual registrado',`${employee.name} · ${fields.period}`,operator);
  }
  function saveBudget(data, eventId, fields, operator) {
    if (!data.events.some((e) => e.id === eventId)) throw new Error('Evento no válido.');
    const allocations = Object.fromEntries(categories.map((key) => [key, amount(fields[key] || 0)]));
    const record = { eventId, allocations, notes: String(fields.notes || '').trim() };
    const old = data.business.budgets.find((b) => b.eventId === eventId);
    if (old) Object.assign(old, record); else data.business.budgets.push(record);
    audit(data, 'Presupuesto actualizado', eventId, operator);
  }
  function saveProduct(data, fields, operator) {
    const existing = fields.id && data.products.find((p) => p.id === fields.id);
    if (fields.id && !existing) throw new Error('Producto no encontrado.');
    const product = { id: existing?.id || id('product'), name: required(fields.name, 'el nombre'), category: required(fields.category, 'la categoría'), price: amount(fields.price || 0), cost: amount(fields.cost), stock: existing?.stock ?? amount(fields.stock || 0), minStock: amount(fields.minStock || 0), location: required(fields.location, 'la ubicación'), unit: required(fields.unit, 'la unidad'), sellAtBar: fields.sellAtBar === true, active: existing?.active ?? true };
    if (existing) Object.assign(existing, product); else data.products.push(product);
    audit(data, 'Artículo guardado', product.name, operator);
  }
  function purchase(data, fields, operator) {
    const product = data.products.find((p) => p.id === fields.productId);
    if (!product) throw new Error('Selecciona un artículo.');
    const quantity = amount(fields.quantity, true), unitCost = amount(fields.unitCost, true);
    const total = round(quantity * unitCost);
    const record = addExpense(data, { ...fields, category: 'Compras de stock', concept: `Compra: ${product.name} (${quantity} ${product.unit})`, amount: total, paidAmount: fields.paid === true ? total : 0 }, operator);
    record.kind = 'purchase'; record.productId = product.id; record.quantity = quantity; record.unitCost = unitCost;
    product.cost = Math.round((product.stock * product.cost + quantity * unitCost) / (product.stock + quantity) * 10000) / 10000;
    product.stock = round(product.stock + quantity);
    data.business.movements.unshift({ id: id('stock'), eventId: fields.eventId || '', productId: product.id, delta: quantity, reason: `Compra a ${record.supplier || 'proveedor'}`, date: fields.date, operator, cost: unitCost });
  }
  function adjustStock(data, fields, operator) {
    const product = data.products.find((p) => p.id === fields.productId);
    if (!product) throw new Error('Artículo no válido.');
    const quantity = amount(fields.quantity, true);
    if (!['Entrada', 'Consumo interno', 'Pérdida', 'Ajuste de salida'].includes(fields.type)) throw new Error('Tipo de movimiento no válido.');
    const delta = fields.type === 'Entrada' ? quantity : -quantity;
    if (product.stock + delta < 0) throw new Error('No hay existencias suficientes.');
    const reason = required(fields.reason, 'el motivo');
    product.stock = round(product.stock + delta);
    data.business.movements.unshift({ id: id('stock'), productId: product.id, eventId: fields.eventId || '', delta, reason: `${fields.type}: ${reason}`, date: fields.date, operator, cost: product.cost });
    audit(data, 'Movimiento de inventario', `${product.name}: ${delta}`, operator);
  }
  function cashAmount(sale) {
    if (Number.isFinite(sale.cashAmount)) return sale.cashAmount;
    return sale.payment === 'Consumo de mesa' ? 0 : sale.amount;
  }
  function checkoutBar(data, cart, fields, operator) {
    if (!cart.length) throw new Error('Agrega al menos un producto.');
    const items = cart.map((item) => {
      const product = data.products.find((p) => p.id === item.id && p.active && p.sellAtBar !== false);
      const quantity = amount(item.quantity, true);
      if (!product || product.stock < quantity) throw new Error('El stock cambió. Revisa las cantidades de la venta.');
      return { productId: product.id, name: product.name, quantity, price: product.price, unitCost: product.cost };
    });
    const total = round(items.reduce((s,i) => s+i.price*i.quantity,0));
    let covered = 0, payment = fields.payment;
    let table;
    if (fields.payment === 'Consumo de mesa') {
      table = data.tables.find((t) => t.eventId === data.selectedEventId && t.code === fields.table && ['Reservada','Ocupada'].includes(t.status));
      if (!table) throw new Error('Selecciona una mesa con reserva activa.');
      covered = Math.min(table.balance,total);
      if (covered < total) payment = `Mesa + ${fields.differencePayment}`;
    }
    if (table) table.balance = round(table.balance-covered);
    const event = data.events.find((e) => e.id === data.selectedEventId);
    for (const i of items) {
      const p=data.products.find((p) => p.id===i.productId);
      p.stock=round(p.stock-i.quantity);
      data.business.movements.unshift({id:id('stock'),productId:p.id,eventId:data.selectedEventId,delta:-i.quantity,reason:'Venta de barra',date:event.date,operator,cost:p.cost});
    }
    const sale={id:id('VB'),eventId:data.selectedEventId,channel:'Barra',detail:items.map((i) => `${i.quantity} ${i.name}`).join(' + '),amount:total,cashAmount:round(total-covered),balanceUsed:covered,payment,table:table?.code||'',items,operator,promoter:'',time:new Date().toLocaleTimeString('es-BO',{hour:'2-digit',minute:'2-digit',hour12:false})};
    data.sales.unshift(sale);
    audit(data,'Venta de barra',sale.detail,operator);
    return sale;
  }
  function summary(data, eventId) {
    const rows = data.business.ledger.filter((r) => r.eventId === eventId);
    const online = data.orders.filter((o) => o.eventId === eventId && ['Aprobado', 'Entregado'].includes(o.status)).reduce((s, o) => s + o.amount, 0);
    const sales = data.sales.filter((s) => s.eventId === eventId);
    const revenue = round(online + sales.reduce((s, sale) => s + cashAmount(sale), 0));
    const budget = data.business.budgets.find((b) => b.eventId === eventId);
    const planned = round(Object.values(budget?.allocations || {}).reduce((a, b) => a + b, 0));
    const committed = round(rows.reduce((s, r) => s + r.amount, 0));
    const paid = round(rows.reduce((s, r) => s + r.paidAmount, 0));
    return { revenue, planned, committed, paid, pending: round(committed - paid), available: round(planned - committed), cashBalance: round(revenue - paid), rows, budget };
  }
  root.DianaBusiness = { initialize, categories, round, id, amount, status, audit, saveEmployee, addExpense, assignShift, assignMonthlySalary, pay, saveBudget, saveProduct, purchase, adjustStock, checkoutBar, cashAmount, summary };
})(typeof window === 'undefined' ? globalThis : window);
