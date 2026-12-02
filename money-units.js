export const monthlyCurrency=d=>d.settings.monthlyCurrency==='IDR'?'IDR':'CNY';
export const monthlyRate=d=>d.moneyLedger?.idrPerRmb||1;
export function monthlyMinor(d,t,currency=monthlyCurrency(d)){
 const rate=monthlyRate(d);
 return t.idrAmount!=null?(currency==='IDR'?t.idrAmount:t.idrAmount/rate):(currency==='IDR'?t.amount*rate:t.amount);
}
export const accountCurrency=(d,i)=>d.settings.accountCurrencies?.[i]??monthlyCurrency(d);
export function encodeMonthly(d,major,currency=monthlyCurrency(d)){
 if(!Number.isFinite(major)||major<=0)throw Error('Enter a positive amount.');
 const minor=Math.round(major*100);
 if(!Number.isSafeInteger(minor))throw Error('Amount is too large.');
 if(!['IDR','CNY'].includes(currency))throw Error('Choose IDR or RMB.');
 return currency==='IDR'?{amount:Math.max(1,Math.round(minor/monthlyRate(d))),idrAmount:minor}:{amount:minor};
}
export function openingMinor(d,i,currency=monthlyCurrency(d)){
 return monthlyMinor(d,{amount:d.moneyLedger.opening[i],idrAmount:d.moneyLedger.openingIdr?.[i]??null},currency);
}
export function monthlyLabel(d){return monthlyCurrency(d)==='IDR'?'IDR':'RMB';}
export function formatMonthly(d,minor){if(d.settings.hideAmounts)return '••••';return new Intl.NumberFormat('en',{style:'currency',currency:monthlyCurrency(d),currencyDisplay:'narrowSymbol',minimumFractionDigits:monthlyCurrency(d)==='IDR'?0:2,maximumFractionDigits:monthlyCurrency(d)==='IDR'?2:2}).format((minor||0)/100);}
export function setupMonthly(d,{currency,rate,date,major,edited=[]}){
 if(!['CNY','IDR'].includes(currency)||!Number.isFinite(rate)||rate<=0)throw Error('Enter a valid currency and exchange rate.');
 const old=d.moneyLedger,changed=i=>!old||edited.includes(i);
 if(!Array.isArray(major)||major.length!==d.settings.accounts.length||major.some(n=>!Number.isFinite(n)||n<0))throw Error('Enter non-negative opening balances for every account.');
 const opening=major.map((n,i)=>changed(i)?Math.round(n*100/(currency==='IDR'?rate:1)):old.opening[i]);
 const openingIdr=major.map((n,i)=>changed(i)?(currency==='IDR'?Math.round(n*100):null):(old.openingIdr?.[i]??null));
 return {startDate:date,opening,idrPerRmb:rate,...(openingIdr.some(x=>x!=null)?{openingIdr}:{})};
}
