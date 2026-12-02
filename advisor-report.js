import {BASKETS,holdingValue,performance,validateWealth} from './wealth.js';
import {totalValueHistory} from './wealth-history.js';
import {validDate} from './features.js';

export const ADVISOR_FORMAT='today-matter-advisor-report';
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const rounded=n=>finite(n)?Math.round(n*1e6)/1e6:null;
const iso=d=>d.toISOString().slice(0,10);
export function previousMonthDates(asOf){
 if(!validDate(asOf))throw Error('Choose a valid report date.');
 const [year,month]=asOf.split('-').map(Number),end=iso(new Date(Date.UTC(year,month-1,0))),start=end.slice(0,7)+'-01',boundary=iso(new Date(Date.UTC(Number(start.slice(0,4)),Number(start.slice(5,7))-1,0)));
 return {month:end.slice(0,7),startDate:start,endDate:end,openingDate:boundary};
}

// Largest-remainder rounding keeps each allocation's six-decimal percentages at 100.
function percentages(rows){
 const total=rows.reduce((n,r)=>n+r.value,0);if(!(total>0))return rows.map(r=>({...r,percent:0}));
 const scale=100000000,units=rows.map((r,index)=>{const exact=r.value/total*scale,floor=Math.floor(exact);return {index,floor,remainder:exact-floor};});
 let left=scale-units.reduce((n,r)=>n+r.floor,0);const order=units.slice().sort((a,b)=>b.remainder-a.remainder||a.index-b.index);
 for(let i=0;left>0;i++,left--)units[order[i%order.length].index].floor++;
 return rows.map((r,i)=>({...r,percent:units[i].floor/1e6}));
}

function previousMonthGrowth(p,asOf){
 const period=previousMonthDates(asOf),history=totalValueHistory(p,'all',period.endDate)?.points||[],opening=history.filter(x=>x.date<=period.openingDate).at(-1)||history.find(x=>x.date>=period.startDate),closing=history.at(-1);
 const out={...period,coverage:'unavailable',aumValueChangePercent:null,investmentFxReturnPercent:null,observedPeriod:null};
 if(!opening||!closing||closing.date<period.startDate||closing.date<=opening.date||!(opening.value>0))return out;
 const observedChange=rounded((closing.value/opening.value-1)*100),r=performance(p,'mtd','All',period.endDate),matchingReturn=r&&r.points.length>1&&r.start===opening.date&&r.end===closing.date?rounded(r.returnPct):null;
 if(opening.date===period.openingDate&&closing.date===period.endDate){out.coverage='complete';out.aumValueChangePercent=observedChange;out.investmentFxReturnPercent=matchingReturn;}
 else {out.coverage='partial';out.observedPeriod={startDate:opening.date,endDate:closing.date,aumValueChangePercent:observedChange,investmentFxReturnPercent:matchingReturn};}
 return out;
}

export function advisorReport(p,asOf){
 if(!validDate(asOf))throw Error('Choose a valid report date.');validateWealth(p);
 if(p.events.some(e=>e.date>asOf)||p.holdings.some(h=>h.priceDate>asOf)||Object.values(p.fxDates).some(date=>date>asOf))throw Error('Saved AUM contains a future-dated snapshot or quote. Correct its date before exporting this report.');
 const groups=new Map(),categoryTotals=new Map(BASKETS.map(b=>[b,0]));
 for(const h of p.holdings){const value=holdingValue(h,p);categoryTotals.set(h.category,categoryTotals.get(h.category)+value);if(!(value>0))continue;const previous=groups.get(h.assetId);if(previous)previous.value+=value;else groups.set(h.assetId,{assetId:h.assetId,category:h.category,quoteCurrency:h.currency,quoteDate:h.priceDate,value});}
 const assetRows=[...groups.values()].sort((a,b)=>b.value-a.value||a.assetId.localeCompare(b.assetId));
 const assets=percentages(assetRows).map(({assetId,category,quoteCurrency,quoteDate,percent})=>({assetId,category,quoteCurrency,quoteDate,percent}));
 const categories=percentages([...categoryTotals].map(([category,value])=>({category,value}))).map(({category,percent})=>({category,percent}));
 // Explicitly construct a whitelist. Do not spread holdings, events, notes, or app data.
 return {
  format:ADVISOR_FORMAT,version:1,reportDate:asOf,savedSnapshotDate:p.events.at(-1)?.date||null,valuationCurrency:'IDR',percentageDecimals:6,
  allocation:{scope:'Saved AUM only; Monthly wallet is excluded.',status:assets.length?'available':'empty',assets,categories},
  previousMonth:previousMonthGrowth(p,asOf),
  valuation:{basis:'User-recorded prices and exchange rates; not live market data.',fxQuoteDates:Object.keys(p.fx).filter(c=>c!=='IDR').sort().map(currency=>({currency,date:p.fxDates[currency]||null}))},
  interpretation:[
   'Percentages are shares of recorded AUM value, not quantities or shares of a category. Duplicate assets across locations are combined. Zero-value positions are omitted.',
   'AUM value change includes deposits, withdrawals, investment results and FX changes. It is not investment return.',
   'Investment/FX return uses the app\'s linked recorded-snapshot calculation with recorded cash flows. It depends on complete and correctly classified user entries and the app\'s end-of-record flow convention; it is not an independently verified return.',
   'Previous-month percentages are populated only when opening and closing month-end totals exist. Partial history appears separately with its actual dates. Null means unavailable, never zero.',
   'Historical total-only entries can establish value change, but cannot establish investment return without matching detailed cash-flow history.',
   'Quote currency is a price denomination, not a full measure of economic FX exposure. No daily return series or risk forecasts are provided.',
   'No money amounts, units held, prices, exchange rates, account locations, personal labels, notes or other app sections are included. Asset identifiers and allocations are still personal information.',
   'This read-only advisor report is not a backup and cannot restore or update holdings.'
  ]
 };
}
