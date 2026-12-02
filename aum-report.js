import {values,holdingValue,validateWealth,performance,BASKETS} from './wealth.js';
import {allocationRows} from './wealth-mix.js';
import {validDate} from './features.js';

function position(p){if(!p)return null;const out={version:1,...structuredClone(p),events:[]};validateWealth(out);return out;}
export function aumReport(p,generatedOn){
 validateWealth(p);
 if(!validDate(generatedOn)||!p.events.length)throw Error('Save an AUM snapshot before creating a picture.');
 const last=p.events.at(-1);if(last.date>generatedOn)throw Error('The latest saved AUM entry is in the future.');
 let baseIndex=-1,beforePosition=null,legacy=false;
 if(Object.hasOwn(last,'previousEventId'))baseIndex=p.events.findIndex(e=>e.id===last.previousEventId);
 else if(last.updateId)baseIndex=p.events.findIndex(e=>e.updateId===last.updateId)-1;
 else{for(let i=p.events.length-2;i>=0;i--)if(p.events[i].position){baseIndex=i;break;}if(baseIndex<0&&p.events.length>1){baseIndex=p.events.length-2;legacy=true;}}
 if(baseIndex>=0)beforePosition=position(last.previousPosition??p.events[baseIndex].position);
 const previous=baseIndex>=0?p.events[baseIndex]:null,events=previous?p.events.slice(baseIndex+1):[],before=previous?.after.All??null,after=values(p).All;
 const capital=events.filter(e=>e.kind!=='correction').reduce((s,e)=>s+e.flows.All,0),corrections=events.filter(e=>e.kind==='correction').reduce((s,e)=>s+e.flows.All,0),gain=previous?after-before-capital-corrections:null;
 const perf=previous?performance({...p,events:[previous,...events]},'all','All',generatedOn):null;
 const ids=[...new Set([...(beforePosition?.holdings??[]),...p.holdings].map(h=>h.id))];
 const rows=ids.map(id=>{const now=p.holdings.find(h=>h.id===id),old=beforePosition?.holdings.find(h=>h.id===id),h=now??old;return{id,name:h.name,assetId:h.assetId,location:h.location,category:h.category,unit:h.unit,currency:h.currency,quantity:now?.quantity??0,previousQuantity:beforePosition?(old?.quantity??0):null,price:now?.price??old.price,previousPrice:old?.price??null,priceDate:now?.priceDate??old.priceDate,value:now?holdingValue(now,p):0,previousValue:beforePosition?(old?holdingValue(old,beforePosition):0):null};}).map(r=>({...r,change:r.previousValue==null?null:r.value-r.previousValue}));
 const categories=BASKETS.map(name=>{const current=values(p)[name],prior=previous?.after[name]??null,flows=events.reduce((s,e)=>s+e.flows[name],0);return{name,value:current,previous:prior,change:prior==null?null:current-prior,gain:prior==null?null:current-prior-flows,percent:after?current/after*100:0};});
 return{date:last.date,generatedOn,previousDate:previous?.date??null,legacy,hasPositionComparison:!!beforePosition,before,after,change:before==null?null:after-before,valueChangePct:before>0?(after/before-1)*100:null,capital:previous?capital:null,corrections:previous?corrections:null,gain,returnPct:perf?.returnPct??null,rows,categories,allocations:{category:allocationRows(p,'category'),location:allocationRows(p,'location'),asset:allocationRows(p,'asset')},fx:structuredClone(p.fx),fxDates:structuredClone(p.fxDates),events:events.map(e=>({date:e.date,kind:e.kind,note:e.note,capital:e.flows.All,gain:e.after.All-e.before.All-e.flows.All})),quotes:rows.filter(r=>r.quantity>0).map(r=>({name:r.name,date:r.priceDate})),title:'Today Matter · AUM'};
}
