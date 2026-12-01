const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function fixture() {
  const persisted = new Map();
  const sandbox = { window: {}, localStorage: { getItem: (k) => persisted.get(k), setItem: (k,v) => persisted.set(k,v) }, CustomEvent: function() {}, Date, Math, Number, console };
  sandbox.window.dispatchEvent = () => {};
  const context=vm.createContext(sandbox);
  for(const file of ['business-model.js','mock-store.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist',file),'utf8'),context);
  return {model:sandbox.window.DianaBusiness,store:sandbox.window.DianaStore,persisted,context};
}
test('migration preserves old orders and is idempotent; data survives a reload',() => {
  const {model,store,persisted}=fixture();
  const d=store.load(),orders=d.orders.length,products=d.products.length;
  model.initialize(d);model.initialize(d);
  assert.equal(d.orders.length,orders);assert.equal(d.products.length,products);
  model.saveEmployee(d,{name:'Nueva persona',position:'Puerta',payType:'Por noche',salary:120},'Admin');
  store.save(d);
  assert.equal(store.load().business.employees.at(-1).name,'Nueva persona');
  assert.ok(persisted.get('diana-demo-v4'));
});
test('budgets and payroll remain independent for each event',() => {
  const {model,store}=fixture();const d=store.load();const [first,second]=d.events;
  model.saveBudget(d,second.id,{Personal:500,Otros:50},'Admin');
  assert.equal(model.summary(d,second.id).planned,550);
  assert.notEqual(model.summary(d,first.id).planned,550);
  model.assignShift(d,{employeeId:'emp-3',eventId:second.id,amount:150},'Admin');
  assert.equal(model.summary(d,second.id).committed,150);
  assert.throws(()=>model.assignShift(d,{employeeId:'emp-3',eventId:second.id,amount:150},'Admin'),/ya tiene/);
  const salary=d.business.ledger.find(r=>r.employeeId==='emp-3');
  model.pay(d,{id:salary.id,amount:50,payment:'QR'},'Admin');
  assert.equal(model.summary(d,second.id).pending,100);
  assert.equal(model.summary(d,second.id).committed,150);
  assert.throws(()=>model.pay(d,{id:salary.id,amount:101,payment:'QR'},'Admin'),/supera/);
  model.pay(d,{id:salary.id,amount:100,payment:'Efectivo'},'Admin');
  assert.equal(model.status(salary),'Pagado');
  assert.equal(d.business.ledger.filter(r=>r.employeeId==='emp-3').length,1);
});
test('a purchase updates average cost, stock and a single payable; paying never replenishes twice',() => {
  const {model,store}=fixture();const d=store.load(),p=d.products[0],qty=p.stock,cost=p.cost;
  model.purchase(d,{productId:p.id,quantity:5,unitCost:100,eventId:d.selectedEventId,date:'2026-12-04',supplier:'Proveedor',paid:false},'Admin');
  assert.equal(p.stock,qty+5);assert.equal(p.cost,Math.round((qty*cost+500)/(qty+5)*10000)/10000);
  const record=d.business.ledger[0];assert.equal(record.amount,500);assert.equal(record.paidAmount,0);
  model.pay(d,{id:record.id,amount:500,payment:'QR'},'Admin');assert.equal(p.stock,qty+5);
  assert.equal(d.business.movements[0].delta,5);
});
test('invalid stock and overpayments are rejected without persisting partial changes',() => {
  const {model,store}=fixture();store.save(store.load());const before=JSON.stringify(store.load());
  assert.throws(()=>store.update(d=>model.addExpense(d,{concept:'Prueba',category:'Otros',amount:20,date:'2026-12-04',paidAmount:30},'Admin')),/superar/);
  assert.equal(JSON.stringify(store.load()),before);
  assert.throws(()=>store.update(d=>model.adjustStock(d,{productId:d.products[0].id,quantity:999,type:'Pérdida',reason:'Prueba'},'Admin')),/existencias/);
  assert.equal(JSON.stringify(store.load()),before);
});
test('table consumption updates stock but not cash revenue; only excess increases revenue',() => {
  const {model,store}=fixture();const d=store.load(),table=d.tables.find(t=>t.code==='V1'),p=d.products.find(p=>p.id==='p1');
  table.balance=100;const before=model.summary(d,d.selectedEventId).revenue,stock=p.stock;
  const sale=model.checkoutBar(d,[{id:p.id,quantity:1}],{payment:'Consumo de mesa',table:'V1',differencePayment:'QR'},'Barra');
  assert.equal(sale.cashAmount,p.price-100);assert.equal(table.balance,0);assert.equal(p.stock,stock-1);
  assert.equal(model.summary(d,d.selectedEventId).revenue,model.round(before+p.price-100));
  assert.equal(sale.items[0].unitCost,p.cost);
  const internal=d.products.find(p=>p.sellAtBar===false);
  assert.throws(()=>model.checkoutBar(d,[{id:internal.id,quantity:1}],{payment:'QR'},'Barra'),/stock/);
});
test('all new management screens render with seeded data and an empty event',() => {
  const f=fixture();
  f.context.document={addEventListener(){}};
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/business-panel.js'),'utf8'),f.context);
  f.context.window.DianaBusinessPanel.configure({store:f.store,role:'administrador'});
  for(const view of ['empresa','presupuesto','empleados','gastos','inventario']){
    const html=f.context.window.DianaBusinessPanel.render(view);assert.match(html,/<table/);assert.doesNotMatch(html,/NaN|undefined/);
  }
  f.store.update(d=>{d.selectedEventId=d.events[1].id;});
  assert.match(f.context.window.DianaBusinessPanel.render('presupuesto'),/no hay un presupuesto/);
});
test('monthly salaries are unique per employee and period and never repeated in event budgets',() => {
  const {model,store}=fixture(),d=store.load();const before=model.summary(d,d.selectedEventId).committed;
  model.assignMonthlySalary(d,{employeeId:'emp-1',period:'2026-12',amount:3500},'Admin');
  assert.equal(d.business.ledger[0].eventId,'');
  assert.equal(model.summary(d,d.selectedEventId).committed,before);
  assert.throws(()=>model.assignMonthlySalary(d,{employeeId:'emp-1',period:'2026-12',amount:3500},'Admin'),/Ya se registró/);
});
test('partial payments retain each proof without replacing the original invoice',() => {
  const {model,store}=fixture(),d=store.load();
  const record=model.addExpense(d,{concept:'Producción',category:'Producción',amount:100,date:'2026-12-04',receipt:{name:'factura.pdf'}},'Admin');
  model.pay(d,{id:record.id,amount:40,payment:'QR',receipt:{name:'anticipo.pdf'}},'Admin');
  model.pay(d,{id:record.id,amount:60,payment:'QR',receipt:{name:'saldo.pdf'}},'Admin');
  store.save(d);
  const saved=store.load().business.ledger.find(r=>r.id===record.id);
  assert.equal(saved.receipt.name,'factura.pdf');
  assert.equal(saved.payments.length,2);assert.equal(saved.payments[0].receipt.name,'anticipo.pdf');
});
