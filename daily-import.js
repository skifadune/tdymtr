import {CATEGORIES} from './data.js';
import {validDate} from './features.js';
import {encodeMonthly,monthlyMinor,monthlyCurrency,accountCurrency} from './money-units.js';
import {validateMoney} from './wealth.js';
import {rmbEnabled,simpleMoneyEnabled} from './money-options.js';
import {requirePhoneBalance} from './phone-mode.js';
export const DAILY_FORMAT='today-matter-daily-transactions';
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v),token=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(v);
const normalized=v=>String(v).trim().replace(/\s+/g,' ').toLowerCase();
const reject=(yes,message)=>{if(!yes)throw Error(message);};
const calendarDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&validDate(v);
const signature=t=>JSON.stringify([t.date,t.type,t.account,t.currency,t.amount,t.category,normalized(t.note)]);
export function parseDailyImport(text){
 reject(typeof text==='string'&&text.length<=2*1024*1024,'Choose JSON smaller than 2 MB.');
 let j;try{j=JSON.parse(text.trim().replace(/^\uFEFF/,'').replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}catch{throw Error('This is not valid JSON. Paste the complete JSON returned by your AI.');}
 reject(plain(j)&&j.format===DAILY_FORMAT&&j.version===1,'Choose daily transaction JSON, not a backup or workout file.');
 reject(token(j.batchId),'Use a batchId with 1–80 letters, digits, hyphens or underscores.');
 reject(Array.isArray(j.transactions)&&j.transactions.length>0&&j.transactions.length<=500,'Include 1–500 transactions.');
 const ids=new Set();for(const [i,r] of j.transactions.entries()){
  const prefix='Row '+(i+1)+': ';reject(plain(r)&&token(r.id),prefix+'invalid row id.');reject(!ids.has(r.id),prefix+'duplicate row id.');ids.add(r.id);
  reject(calendarDate(r.date),prefix+'use a real YYYY-MM-DD date.');reject(['expense','income'].includes(r.type),prefix+'type must be expense or income; record transfers manually.');
  reject(typeof r.amount==='number'&&Number.isFinite(r.amount)&&r.amount>0&&Number.isSafeInteger(Math.round(r.amount*100))&&Math.round(r.amount*100)>0&&Math.abs(r.amount*100-Math.round(r.amount*100))<.000001,prefix+'use a positive numeric amount with at most 2 decimals, in yuan/rupiah, not cents.');
  reject(['CNY','RMB','IDR'].includes(r.currency),prefix+'currency must be CNY (RMB) or IDR.');
  reject(typeof r.account==='string'&&r.account.trim()&&r.account.length<=200,prefix+'account name is required.');
  reject(typeof r.note==='string'&&r.note.length<=500,prefix+'note must be text, at most 500 characters.');
  reject(r.type==='income'||CATEGORIES.includes(r.category),prefix+'unknown expense category.');
  reject(r.source===undefined||typeof r.source==='string'&&r.source.length<=120,prefix+'source must be text, at most 120 characters.');
 }return j;
}
export function prepareDailyImport(data,text,asOf){
 reject(calendarDate(asOf),'Invalid review date.');const payload=parseDailyImport(text),seen=new Set(),existingRefs=new Map(data.transactions.filter(t=>t.importRef).map(t=>[t.importRef,t]));
 const start=simpleMoneyEnabled(data)?data.settings.simpleWallet?.startDate:data.moneyLedger?.startDate;
 const rows=payload.transactions.map((r,i)=>{
  const prefix='Row '+(i+1)+': ',matches=data.settings.accounts.map((a,index)=>({a,index})).filter(x=>normalized(x.a)===normalized(r.account));
  reject(matches.length===1,prefix+'account “'+r.account+'” is unknown or ambiguous. Use the exact saved account name.');
  const currency=r.currency==='RMB'?'CNY':r.currency,account=matches[0].index;
  reject(rmbEnabled(data)||currency==='IDR',prefix+'RMB is disabled. Use IDR or enable RMB in Money preferences.');
  reject(r.date<=asOf,prefix+'future dates cannot be imported.');reject(!start||r.date>=start,prefix+'date is before your starting balance date '+start+'. Check Money preferences first.');
  const item={id:r.id,date:r.date,type:r.type,amount:Math.round(r.amount*100),currency,category:r.type==='income'?'Income':r.category,account,note:r.note.trim(),...(r.type==='income'&&r.source?{source:r.source.trim()}:{})};
  const importRef='daily-json:'+payload.batchId+':'+r.id,importSignature=signature(item),old=existingRefs.get(importRef);
  const sameValues=t=>t.date===item.date&&t.type===item.type&&t.account===item.account&&t.category===item.category&&normalized(t.note)===normalized(item.note)&&Math.abs(monthlyMinor(data,t,currency)-item.amount)<.000001;
  const possible=seen.has(importSignature)||data.transactions.some(sameValues);seen.add(importSignature);
  const status=old?(old.importSignature===importSignature?'imported':'conflict'):possible?'duplicate':'new';
  return {rowId:r.id,item,importRef,importSignature,status,selected:status==='new'};
 });
 return {payload,text,asOf,rows};
}
export function applyDailyImport(data,text,selectedIds,{asOf,allowDuplicates=[],uid=()=>crypto.randomUUID()}={}){
 const review=prepareDailyImport(data,text,asOf),ids=new Set(selectedIds),allowed=new Set(allowDuplicates),next=structuredClone(data);let count=0;
 for(const r of review.rows){if(!ids.has(r.rowId))continue;if(r.status==='imported')continue;reject(r.status!=='conflict','An imported row ID has changed. Edit the existing transaction or use a new ID for a new transaction.');reject(r.status!=='duplicate'||allowed.has(r.rowId),'A matching transaction now exists. Review this JSON again before adding a possible duplicate.');
  const item=r.item;next.transactions.push({...item,id:uid(),...encodeMonthly(next,item.amount/100,item.currency),importRef:r.importRef,importSignature:r.importSignature});count++;
 }
 reject(count>0,'No new transactions selected. Already imported rows are skipped.');
 requirePhoneBalance(next,data);validateMoney(next);return {next,count,review};
}
export function dailyImportPrompt(data,{today,batchId,timezone='Asia/Shanghai'}={}){
 reject(calendarDate(today)&&token(batchId),'Cannot prepare prompt context.');
 const context={today,weekday:new Date(today+'T12:00:00').toLocaleDateString('en',{weekday:'long'}),timezone,batchId,defaultCurrency:monthlyCurrency(data),allowedCurrencies:rmbEnabled(data)?['CNY','IDR']:['IDR'],accounts:data.settings.accounts.map((name,i)=>({name,usualCurrency:accountCurrency(data,i)})),categories:CATEGORIES,startDate:simpleMoneyEnabled(data)?data.settings.simpleWallet?.startDate||null:data.moneyLedger?.startDate||null};
 return `You are my Today Matter daily transaction recorder. I will send audio, a transcript, or casually describe several days of spending and actual top ups, possibly in Indonesian/English/Chinese. Your task is to prepare an import file, not provide financial advice or connect to my app.

APP CONTEXT (account names only; no balances or transaction history):
${JSON.stringify(context,null,2)}

WORKFLOW
1. Understand the audio/transcript. If audio is unavailable or unclear, ask me to repeat/transcribe the unclear part; never pretend you heard it. Interpret clear expense categories using the exact category list above.
2. Resolve every transaction's exact calendar date, amount, currency and account. For Monday/Tuesday or “yesterday”, confirm the dates if the week/reference date is unclear. The context date is when this prompt was downloaded; if used later, ask my current local date. Never invent missing amounts, accounts, dates or opening funds. “All with Alipay” applies only to the clearly specified rows/days. Ask which saved account corresponds to my alias if unclear. In one-total mode an account is still a saved label, not a separate wallet.
3. RMB/yuan/kuai = CNY. Rupiah/ribu/juta = IDR; e.g. 25 ribu = 25000 IDR, and 4 kuai = 4 CNY. Amounts are major units, never cents. “PP 4 kuai” means the stated round-trip total of 4 unless I explicitly say 4 each way. Never split, multiply or convert an amount without confirmation. Use the original payment currency. Do not calculate an FX rate or exchange money.
4. A refund/top up is type income only when money actually arrived in the specified spending account. AUM purchases, holdings changes and account-to-account transfers are outside this importer; ask me to record those using their normal tools and do not disguise transfers as expenses or income. Do not infer salary/top ups just to make the balance work.
5. Ask concise questions until all needed values are clear. Then show a short grouped recap: exact date, expense/top up, amount + currency, category, account and note; include totals per currency separately. Ask me to confirm. DO NOT output final JSON before I approve. If corrected, update the recap and confirm again.
6. After approval, output ONLY one valid JSON code block using the contract below. Use the context batchId unchanged. Give each real transaction a distinct stable id such as 20261207-01; retain IDs during revisions. Never output the same transaction twice. Identical repeated purchases may be real; ask before merging them. If I ask for only new transactions after a prior import, exclude the ones already imported. For changed already-imported rows, tell me to edit them in the app; this importer appends and does not overwrite.

EXACT CONTRACT
{"format":"${DAILY_FORMAT}","version":1,"batchId":"${batchId}","transactions":[{"id":"YYYYMMDD-01","date":"YYYY-MM-DD","type":"expense","amount":4,"currency":"CNY","category":"Transport","account":"EXACT_SAVED_ACCOUNT_NAME","note":"Round-trip commute"}]}
The row above is a schema example, NOT a real transaction. Replace every placeholder with confirmed information. Only expense/income types; currency CNY or IDR as allowed by context; numeric amount > 0, maximum 2 decimals; valid nonfuture YYYY-MM-DD; exact saved account; expense category from the context; income category Income; note is text (may be empty, max 500 characters); optional income source max 120 characters. No equations, comments, thousands separators, negative values, NaN or extra surrounding text. Maximum 500 rows. Do not return a full backup.

The user will paste/upload your JSON into Money → Import daily JSON, review it, and confirm saving. The app validates dates, currency, accounts and available funds and warns about possible duplicates. It does not transcribe audio or send data to AI itself. If an import is rejected for insufficient historical funds, help check the real date/account/top up; never invent money or suggest resetting opening balances to force the import.

Start by asking me to send my audio or describe the days I want to record.`;
}
