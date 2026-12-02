import {validDate} from './features.js';
import {record,validateWealth,validateMoney} from './wealth.js';
import {monthlyCurrency,encodeMonthly} from './money-units.js';
import {aumEnabled,simpleMoneyEnabled,simpleOpening} from './money-options.js';
import {captureSavedPosition} from './aum-snapshot.js';

export const bankLinks=d=>d.settings.aumBanks??[];
export function validateBankLinks(links){
 if(!Array.isArray(links)||links.length>2||new Set(links.map(b=>b?.holdingId)).size!==links.length||links.some(b=>!b||typeof b.holdingId!=='string'||!/^[\w-]{1,80}$/.test(b.holdingId)||typeof b.label!=='string'||!b.label.trim()||b.label.length>40))throw Error('Choose up to two different AUM bank holdings with short names.');
}
export function setBankLinks(d,links){
 validateBankLinks(links);
 for(const link of links){const h=d.wealth.holdings.find(h=>h.id===link.holdingId);if(!h||h.unit!=='currency')throw Error('Link each bank to an existing cash holding in AUM.');}
 const next=structuredClone(d);next.settings.aumBanks=links.map(b=>({holdingId:b.holdingId,label:b.label.trim()}));return next;
}
export function prepareBankTransfer(d,{holdingId,direction,bankAmount,monthlyAmount,account,date,note=''},id,asOf){
 if(!aumEnabled(d))throw Error('Turn on AUM first.');
 if(!bankLinks(d).some(b=>b.holdingId===holdingId))throw Error('Choose a linked bank card.');
 if(!d.moneyLedger||simpleMoneyEnabled(d)&&!simpleOpening(d))throw Error('Set up your Monthly balance first.');
 const h=d.wealth.holdings.find(h=>h.id===holdingId),link=bankLinks(d).find(b=>b.holdingId===holdingId);
 if(!h||h.unit!=='currency'||!d.wealth.events.length)throw Error('This AUM cash holding is unavailable. Edit the bank link.');
 if(!['withdrawal','saving'].includes(direction))throw Error('Choose a transfer direction.');
 if(![bankAmount,monthlyAmount].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>0))throw Error('Enter the actual positive amount on each side.');
 if(!validDate(date)||!validDate(asOf)||date>asOf||date<d.wealth.events.at(-1).date||date<(simpleMoneyEnabled(d)?simpleOpening(d).startDate:d.moneyLedger.startDate))throw Error('Use a date from the latest AUM entry and Monthly opening date through today.');
 if(typeof id!=='string'||!/^[\w-]{1,80}$/.test(id)||d.wealth.events.some(e=>e.id===id)||d.transactions.some(t=>t.id==='aum-'+id))throw Error('Transfer ID already exists.');
 if(!Number.isInteger(account)||account<0||account>=d.settings.accounts.length)throw Error('Choose a valid Monthly account.');
 if(typeof note!=='string'||note.length>300)throw Error('Keep the note under 300 characters.');
 const saving=direction==='saving';
 if(!saving&&h.quantity<bankAmount)throw Error('Insufficient '+link.label+' balance in AUM.');
 const next=structuredClone(d),encoded=encodeMonthly(d,monthlyAmount);
 if(encoded.amount<=0||encoded.idrAmount===0)throw Error('Amount is too small.');
 const monthlyName=simpleMoneyEnabled(d)?'Monthly':d.settings.accounts[account];
 const summary=(saving?monthlyName+' to '+link.label:link.label+' to '+monthlyName)+' · '+bankAmount+' '+h.currency+' / '+monthlyAmount+' '+monthlyCurrency(d)+(note?' · '+note:'');
 next.transactions.push({id:'aum-'+id,date,type:saving?'expense':'income',...encoded,account,category:'AUM transfer',note:summary,aumFlow:id,bankTransfer:true,bankHoldingId:h.id,bankAmount,bankCurrency:h.currency});
 next.wealth=record(d.wealth,{date,id,kind:saving?'contribution':'withdrawal',note:summary},p=>p.holdings.find(row=>row.id===h.id).quantity+=(saving?1:-1)*bankAmount,'difference');
 next.wealth=captureSavedPosition(d.wealth,next.wealth);
 validateWealth(next.wealth);validateMoney(next);
 return next;
}
