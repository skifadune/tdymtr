import {validDate} from './features.js';
import {record,validateWealth,validateMoney,factor} from './wealth.js';
import {encodeMonthly,monthlyCurrency} from './money-units.js';
import {simpleMoneyEnabled,simpleOpening,aumEnabled} from './money-options.js';
import {captureSavedPosition} from './aum-snapshot.js';
import {detailFlows} from './wealth-mix.js';

export function assetChange(d,{kind,holdingId,date,amount,quantity,proceeds,account,received,currency,note='',reason='Other',toId},id,asOf){
 if(!aumEnabled(d))throw Error('Turn on AUM first.');
 const h=d.wealth.holdings.find(h=>h.id===holdingId),next=structuredClone(d);
 if(!h||!validDate(date)||!validDate(asOf)||date>asOf||date<(d.wealth.events.at(-1)?.date??date))throw Error('Choose an existing asset and a date from the latest AUM entry through today.');
 if(typeof id!=='string'||!/^[\w-]{1,80}$/.test(id)||d.wealth.events.some(e=>e.id===id)||d.transactions.some(t=>t.id==='aum-'+id))throw Error('This change was already saved.');
 if(typeof note!=='string'||note.length>500)throw Error('Keep the note under 500 characters.');
 const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
 const meta={date,id,kind,note};
 if(kind==='add money'){
  if(h.unit!=='currency'||!positive(amount)||!['Salary','Savings','Gift','Other'].includes(reason))throw Error('Choose a cash holding, amount and source for added money.');
  next.wealth=record(d.wealth,{...meta,kind:'contribution',note:reason+' · '+amount+' '+h.currency+' at '+h.location+(note?' · '+note:'')},p=>p.holdings.find(r=>r.id===h.id).quantity+=amount,'difference');
 }else if(kind==='use'){
  if(!d.moneyLedger||date<(simpleMoneyEnabled(d)?simpleOpening(d)?.startDate:d.moneyLedger.startDate))throw Error('Set up Monthly first and use a date on or after its opening balance.');
  if(!Number.isInteger(account)||account<0||account>=d.settings.accounts.length||!['CNY','IDR'].includes(currency)||!positive(received))throw Error('Choose the Monthly destination, currency and actual received amount.');
  const cash=h.unit==='currency',units=cash?amount:quantity,total=cash?amount:proceeds;
  if(!positive(units)||!positive(total)||units>h.quantity)throw Error('Enter available units and the actual amount received from the sale.');
  const encoded=encodeMonthly(d,received,currency);if(encoded.amount<=0||encoded.idrAmount===0)throw Error('Received amount is too small.');
  const value=total*d.wealth.fx[h.currency],flows={[h.category]:-value},df=detailFlows(d.wealth,[[h,-value]]);
  const summary=(cash?'Use ':'Sell & use ')+units+' '+h.unit+' '+h.name+' at '+h.location+' · '+total+' '+h.currency+' → '+received+' '+currency+' in '+d.settings.accounts[account]+(note?' · '+note:'');
  next.wealth=record(d.wealth,{...meta,kind:cash?'withdrawal':'sell & use',note:summary,detailFlow:df},p=>p.holdings.find(r=>r.id===h.id).quantity=Math.max(0,h.quantity-units),flows);
  next.transactions.push({id:'aum-'+id,date,type:'income',...encoded,currency,account,category:'AUM transfer',note:summary,source:h.name,aumFlow:id,assetUse:true});
 }else if(kind==='move'){
  const to=d.wealth.holdings.find(r=>r.id===toId);if(!to||to.id===h.id||!positive(amount)||!positive(received)||h.quantity<amount)throw Error('Choose a different destination and available amounts.');
  if(!(h.unit==='currency'&&to.unit==='currency')&&!(h.assetId===to.assetId&&h.unit===to.unit&&h.currency===to.currency&&h.category===to.category&&amount===received))throw Error('Move the same investment units between locations. Use Buy / Sell to change instruments.');
  const value=amount*factor(h)*h.price*d.wealth.fx[h.currency],flows={[h.category]:-value};flows[to.category]=(flows[to.category]??0)+value;
  next.wealth=record(d.wealth,{...meta,kind:'transfer',note:h.name+' at '+h.location+' → '+to.name+' at '+to.location+' · '+amount+' / '+received+(note?' · '+note:''),detailFlow:detailFlows(d.wealth,[[h,-value],[to,value]])},p=>{p.holdings.find(r=>r.id===h.id).quantity-=amount;p.holdings.find(r=>r.id===to.id).quantity+=received;},flows);
 }else throw Error('Unknown asset change.');
 next.wealth=captureSavedPosition(d.wealth,next.wealth);validateWealth(next.wealth);validateMoney(next);return next;
}
