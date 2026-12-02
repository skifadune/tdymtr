import {validDate} from './features.js';
import {monthlyMinor,monthlyCurrency,setupMonthly} from './money-units.js';

export const simpleMoneyEnabled=d=>d.settings.moneyMode==='simple';
export const aumEnabled=d=>d.settings.aumEnabled!==false;
export const rmbEnabled=d=>d.settings.rmbEnabled!==false;
export const linkedAumEnabled=d=>aumEnabled(d)&&!simpleMoneyEnabled(d)&&d.settings.manualAum!==true;
export const simpleOpening=d=>d.settings.simpleWallet;
export function simpleBalance(d,asOf='9999-12-31'){
 const wallet=simpleOpening(d);if(!wallet)return null;
 return d.transactions.filter(t=>t.date>=wallet.startDate&&t.date<=asOf).reduce((sum,t)=>sum+(t.type==='transfer'?monthlyMinor(d,t.received??t)-monthlyMinor(d,t):(t.type==='income'?1:-1)*monthlyMinor(d,t)),monthlyMinor(d,wallet));
}
export function validateMoneyOptions(d){
 for(const key of ['aumEnabled','rmbEnabled','manualAum'])if(d.settings[key]!==undefined&&typeof d.settings[key]!=='boolean')throw Error('Invalid Money preference.');
 if(d.settings.moneyMode!==undefined&&!['simple','accounts'].includes(d.settings.moneyMode))throw Error('Invalid balance mode.');
 if(!rmbEnabled(d)&&monthlyCurrency(d)!=='IDR')throw Error('IDR-only mode requires IDR as the Money currency.');
 const w=simpleOpening(d);
 if(w){if(!validDate(w.startDate)||!Number.isSafeInteger(w.amount)||w.amount<0||w.idrAmount!=null&&(!Number.isSafeInteger(w.idrAmount)||w.idrAmount<0))throw Error('Invalid simple opening balance.');}
 if(!simpleMoneyEnabled(d))return;
 if(!w)throw Error('Set your total opening balance first.');
 let balance=monthlyMinor(d,w);
 for(const t of d.transactions.filter(t=>t.date>=w.startDate).slice().sort((a,b)=>a.date.localeCompare(b.date)||(a.type==='income'?-1:0)-(b.type==='income'?-1:0))){
  balance+=t.type==='transfer'?monthlyMinor(d,t.received??t)-monthlyMinor(d,t):(t.type==='income'?1:-1)*monthlyMinor(d,t);
  if(balance<-.000001)throw Error('Insufficient total balance on '+t.date+'. Check the opening total, earlier income or expense. Nothing was saved.');
  if(!Number.isFinite(balance)||Math.abs(balance)>Number.MAX_SAFE_INTEGER)throw Error('Total balance is too large.');
 }
}
export function setMoneyOptions(d,{simple,aum,rmb,rate,date,major,editBalance=false}){
 const next=structuredClone(d);
 const currency=rmb?monthlyCurrency(d):'IDR';
 if((!Number.isFinite(rate)||rate<=0)&&!next.moneyLedger&&currency==='CNY')rate=1;
 if(!Number.isFinite(rate)||rate<=0)throw Error('Enter a valid exchange rate.');
 if(!next.moneyLedger&&(simple||currency==='IDR'))next.moneyLedger=setupMonthly(next,{currency,rate,date,major:next.settings.accounts.map(()=>0)});
 else if(next.moneyLedger)next.moneyLedger.idrPerRmb=rate;
 next.settings.monthlyCurrency=currency;
 next.settings.moneyMode=simple?'simple':'accounts';
 next.settings.aumEnabled=aum;next.settings.rmbEnabled=rmb;
 // Simple balance manages each side manually; account mode keeps its existing transfer behavior.
 if(simple&&(editBalance||!simpleOpening(next))){
  if(!validDate(date)||!Number.isFinite(major)||major<0)throw Error('Enter a valid date and non-negative opening total.');
  const minor=Math.round(major*100),amount=Math.round(minor/(currency==='IDR'?rate:1));
  if(!Number.isSafeInteger(minor)||!Number.isSafeInteger(amount))throw Error('Opening total is too large.');
  next.settings.simpleWallet={startDate:date,amount,...(currency==='IDR'?{idrAmount:minor}:{})};
 }
 validateMoneyOptions(next);
 return next;
}
