import {monthlyMinor,openingMinor} from './money-units.js';
export function balanceReport(d,asOf){
 const b=d.moneyLedger;if(!b)return null;
 const included=d.transactions.filter(t=>t.date>=b.startDate&&t.date<=asOf),excluded=d.transactions.filter(t=>t.date<b.startDate&&t.date<=asOf);
 const rows=d.settings.accounts.map((name,index)=>{let incoming=0,outgoing=0;for(const t of included){const value=monthlyMinor(d,t);if(t.type==='transfer'){if(t.account===index)outgoing+=value;if(t.to===index)incoming+=monthlyMinor(d,t.received??t);}else if(t.account===index){if(t.type==='income')incoming+=value;else outgoing+=value;}}const opening=openingMinor(d,index);return{name,opening,incoming,outgoing,balance:opening+incoming-outgoing};});
 return{start:b.startDate,asOf,rows,opening:rows.reduce((s,r)=>s+r.opening,0),incoming:rows.reduce((s,r)=>s+r.incoming,0),outgoing:rows.reduce((s,r)=>s+r.outgoing,0),balance:rows.reduce((s,r)=>s+r.balance,0),excludedCount:excluded.length,excludedExpense:excluded.filter(t=>t.type==='expense'&&!t.aumFlow).reduce((s,t)=>s+monthlyMinor(d,t),0)};
}
