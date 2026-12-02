const fields=['id','assetId','name','location','category','quantity','unit','price','currency','priceDate'];
export const savedPosition=p=>({holdings:p.holdings.map(h=>Object.fromEntries(fields.map(key=>[key,h[key]]))),fx:structuredClone(p.fx),fxDates:structuredClone(p.fxDates)});
// Annotate only the new saved boundary. Previous events are never rewritten.
export function captureSavedPosition(before,after){
 const next=structuredClone(after),last=next.events.at(-1),previous=before.events.at(-1);
 if(!last||before.events.some(e=>e.id===last.id))return next;
 last.position=savedPosition(next);
 last.previousPosition=savedPosition(before);
 last.previousEventId=previous?.id??null;
 return next;
}
