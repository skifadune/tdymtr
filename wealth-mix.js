import {holdingValue,performance} from './wealth.js';
const palette=['#c5e88c','#82b7e8','#eeae85','#bba5e3','#edce78','#78c6b1','#e3a6b5','#a7b8cd'];
export function mixColor(key){let hash=2166136261;for(const c of key){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}return `hsl(${(hash>>>0)%360} 52% 70%)`;}
export function allocationRows(p,mode='category',location='All'){
 const groups=new Map();for(const h of p.holdings){if(location!=='All'&&h.location!==location)continue;const key=mode==='location'?h.location:mode==='asset'?h.assetId:h.category,value=holdingValue(h,p),old=groups.get(key);if(old)old.value+=value;else groups.set(key,{key,name:mode==='asset'?h.name:key,value});}
 const rows=[...groups.values()].filter(r=>r.value>0).sort((a,b)=>b.value-a.value||a.key.localeCompare(b.key)),total=rows.reduce((n,r)=>n+r.value,0);
 return rows.map(r=>({...r,percent:total?r.value/total*100:0,color:mixColor(mode+':'+r.key)}));
}
export function detailValues(p){const out={location:{},asset:{}};for(const h of p.holdings){const value=holdingValue(h,p);for(const [mode,key] of [['location',h.location],['asset',h.assetId]])out[mode][key]=(Object.hasOwn(out[mode],key)?out[mode][key]:0)+value;}return out;}
export function detailFlows(p,movements){const out={location:{},asset:{}};for(const [h,amount] of movements){for(const [mode,key] of [['location',h.location],['asset',h.assetId]])out[mode][key]=(Object.hasOwn(out[mode],key)?out[mode][key]:0)+amount;}return out;}
export function dimensionPerformance(p,period,mode,key,asOf){const events=p.events.filter(e=>e.breakdown).map(e=>({...e,before:{All:e.breakdown.before[mode][key]||0},after:{All:e.breakdown.after[mode][key]||0},flows:{All:e.breakdown.flows[mode][key]||0}}));return performance({...p,events},period,'All',asOf);}
