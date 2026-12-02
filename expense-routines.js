import { encodeMonthly } from './money-units.js';
import { validateMoney } from './wealth.js';
import { validDate } from './features.js';
export function validateRoutines(routines=[],accountCount=100) {
 if(!Array.isArray(routines)||routines.length>20||new Set(routines.map(r=>r?.id)).size!==routines.length)throw Error('Invalid expense templates.');
 for(const r of routines){if(typeof r.id!=='string'||!/^[\w-]{1,80}$/.test(r.id)||typeof r.name!=='string'||!r.name.trim()||r.name.length>80||!Array.isArray(r.items)||!r.items.length||r.items.length>20)throw Error('Use a name and 1–20 expense rows.');
 for(const i of r.items)if(!Number.isSafeInteger(i.amount)||i.amount<=0||!['IDR','CNY'].includes(i.currency)||!Number.isInteger(i.account)||i.account<0||i.account>=accountCount||typeof i.category!=='string'||!i.category||typeof i.note!=='string'||i.note.length>1000)throw Error('Check each template amount, category and account.');}
}
export function saveRoutine(d,r) {const n=structuredClone(d);n.expenseRoutines=(n.expenseRoutines??[]).filter(x=>x.id!==r.id);n.expenseRoutines.push(structuredClone(r));validateRoutines(n.expenseRoutines,n.settings.accounts.length);return n;}
export function applyRoutine(d,id,date,uid,allowDuplicate=false) {
 const r=d.expenseRoutines?.find(r=>r.id===id);if(!r||!validDate(date))throw Error('Choose a saved template and valid date.');
 if(!allowDuplicate&&d.transactions.some(t=>t.routineId===id&&t.date===date))throw Error('This template has already been logged for this date.');
 const n=structuredClone(d);for(const item of r.items)n.transactions.push({id:uid(),date,type:'expense',...encodeMonthly(d,item.amount/100,item.currency),currency:item.currency,category:item.category,account:item.account,note:item.note,routineId:id});
 validateMoney(n);return n;
}
