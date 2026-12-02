// Additive local-only Home data. Existing backup formats stay unchanged.
export function addTodo(data,text,id){
 const value=String(text).trim();
 if(!value||value.length>300)throw Error('Use 1–300 characters.');
 if((data.todos||[]).length>=500)throw Error('Maximum 500 tasks. Delete completed tasks to make room.');
 const next=structuredClone(data);next.todos??=[];
 next.todos.push({id,text:value,done:false});return next;
}
export function changeTodo(data,id,remove=false){
 const next=structuredClone(data),task=next.todos?.find(t=>t.id===id);
 if(!task)throw Error('Task no longer exists.');
 if(remove)next.todos=next.todos.filter(t=>t.id!==id);else task.done=!task.done;
 return next;
}
export function weightWindow(weights,date){
 const end=new Date(date+'T12:00:00Z'),start=new Date(end);start.setUTCDate(start.getUTCDate()-29);
 return weights.filter(w=>w.date>=start.toISOString().slice(0,10)&&w.date<=date).slice().sort((a,b)=>a.date.localeCompare(b.date));
}
export function miniWeightChart(weights,date){
 const rows=weightWindow(weights,date);
 if(!rows.length)return '<span class="spark-empty">30-day trend · No logs yet</span>';
 const end=Date.parse(date+'T12:00:00Z'),start=end-29*86400000,values=rows.map(w=>w.kg),low=Math.min(...values),high=Math.max(...values),pad=Math.max((high-low)*.2,.5),min=low-pad,max=high+pad;
 const points=rows.map(w=>({x:5+(Date.parse(w.date+'T12:00:00Z')-start)/(29*86400000)*190,y:48-(w.kg-min)/(max-min)*42,w}));
 return `<svg class="weight-spark" viewBox="0 0 200 54" role="img" aria-label="Body weight over the last 30 days. ${rows.length} readings. ${rows.map(w=>w.date+': '+w.kg+' kg').join('; ')}"><path d="M5 49H195" class="spark-baseline"/>${points.length>1?`<polyline points="${points.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ')}"/>`:''}${points.map(p=>`<circle cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="2.4"><title>${p.w.date}: ${p.w.kg} kg</title></circle>`).join('')}</svg>`;
}
