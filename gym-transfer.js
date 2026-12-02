// Portable workout archive. Records are copied intact; no calorie or weight recalculation.
export const GYM_FORMAT='today-matter-workout-log';
const clone=v=>structuredClone(v),plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const ok=(v,m)=>{if(!v)throw Error('Invalid workout JSON: '+m);};
const number=(v,max=1e9)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=max;
export const logDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const text=v=>typeof v==='string'&&v.length<=100000;
export function validateGymLog(log){
 ok(plain(log)&&log.format===GYM_FORMAT&&log.version===1,'format/version');
 ok(log.theme===undefined||['dark','light'].includes(log.theme),'theme');const ids=new Set();let count=0;
 for(const key of ['sessions','runs','sports']){ok(Array.isArray(log[key]),key);count+=log[key].length;ok(count<=100000,'too many sessions');
  for(const r of log[key]){ok(plain(r)&&text(r.id)&&r.id.length>0&&r.id.length<=300&&logDate(r.date),key+' identity/date');const id=key+':'+r.id;ok(!ids.has(id),'duplicate session ID');ids.add(id);ok(r.note===undefined||text(r.note),'notes');ok(r.time===undefined||r.time===''||/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time),'time');
   for(const k of ['calories','manualCalories'])ok(r[k]==null||number(r[k],50000),'calories');
   if(key==='runs'){ok(number(r.distanceKm,1000)&&r.distanceKm>0&&number(r.durationSec,604860)&&r.durationSec>0,'run distance/duration');}
   else{ok(text(r.name)&&r.name.trim(),'name');ok(r.duration==null||number(r.duration,10080),'duration');}
   if(key==='sessions'){ok(Array.isArray(r.exercises)&&r.exercises.length<=500,'exercises');for(const e of r.exercises){ok(plain(e)&&text(e.name)&&e.name.trim()&&['kg','lb','unknown'].includes(e.unit)&&['load','per hand','assistance','bodyweight'].includes(e.mode)&&Array.isArray(e.sets)&&e.sets.length<=500,'exercise');ok(e.note===undefined||text(e.note),'exercise note');for(const s of e.sets)ok(plain(s)&&(s.weight===''||number(s.weight))&&(s.reps===''||number(s.reps))&&typeof s.done==='boolean'&&['reps','sec','reps/side','sec/side'].includes(s.measure)&&['normal','drop'].includes(s.kind),'set');}
    if(r.clock)ok(plain(r.clock)&&(r.clock.runningSince==null||number(r.clock.runningSince,1e15))&&(r.clock.startedAt==null||number(r.clock.startedAt,1e15)),'clock');
   }
  }
 }return log;
}
export function workoutLog(data,{kind=null,id=null,now=new Date().toISOString()}={}){const out={format:GYM_FORMAT,version:1,exportedAt:now,scope:id?'session':'bulk',sessions:[],runs:[],sports:[],...(!id&&data.theme?{theme:data.theme}:{})};for(const key of ['sessions','runs','sports'])out[key]=clone((data[key]||[]).filter(r=>!id||(key===(kind==='run'?'runs':kind==='other'?'sports':'sessions')&&r.id===id)));return validateGymLog(out);}
export function parseGymLog(input){let v=typeof input==='string'?JSON.parse(input.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')):clone(input);if(['today-matter-backup','today-matter-app-backup'].includes(v?.format)){ok(v.version===1&&plain(v.data),'phone backup version');v=workoutLog(v.data);}return validateGymLog(v);}
export const emptyGymLog=()=>({format:GYM_FORMAT,version:1,sessions:[],runs:[],sports:[]});
export function mergeGymLog(current,input){const incoming=parseGymLog(input),next=clone(validateGymLog(current)),stats={added:0,updated:0,unchanged:0};for(const key of ['sessions','runs','sports']){const byId=new Map(next[key].map((r,i)=>[r.id,i]));for(const r of incoming[key]){const index=byId.get(r.id);if(index===undefined){byId.set(r.id,next[key].length);next[key].push(clone(r));stats.added++;}else if(JSON.stringify(next[key][index])===JSON.stringify(r))stats.unchanged++;else{next[key][index]=clone(r);stats.updated++;}}}if(incoming.theme)next.theme=incoming.theme;return {next,stats};}
export function gymEntries(log){return ['sessions','runs','sports'].flatMap(key=>log[key].map(record=>({key,kind:key==='sessions'?'gym':key==='runs'?'run':'other',record}))).sort((a,b)=>a.record.date.localeCompare(b.record.date)||(a.record.time||'').localeCompare(b.record.time||''));}
export const exerciseKey=e=>JSON.stringify([e.name.trim().toLowerCase().replace(/\s+/g,' '),e.mode,e.unit==='unknown'?'unknown':'kg']);
export function exerciseHistory(log,key){const out=[];for(const s of log.sessions){const es=s.exercises.filter(e=>exerciseKey(e)===key),sets=es.flatMap(e=>e.sets.filter(x=>x.done&&x.weight!==''&&x.reps!==''&&x.reps>0).map(x=>({...x,kg:x.weight*(e.unit==='lb'?.45359237:1),measure:x.measure})));if(!sets.length)continue;const mode=es[0].mode,peak=mode==='assistance'?Math.min(...sets.map(x=>x.kg)):Math.max(...sets.map(x=>x.kg)),best=sets.filter(x=>Math.abs(x.kg-peak)<1e-7).sort((a,b)=>b.reps-a.reps)[0];out.push({date:s.date,value:peak,reps:best.reps,measure:best.measure,id:s.id,sets:clone(sets),mode,unit:es[0].unit==='unknown'?'unknown':'kg'});}return out.sort((a,b)=>a.date.localeCompare(b.date));}
export function dailyBurn(log,month){const rows=gymEntries(log).filter(e=>e.record.date.startsWith(month)),map=new Map();for(const {record:r} of rows){if(!map.has(r.date))map.set(r.date,{date:r.date,value:0,known:0,missing:0});const p=map.get(r.date);if(r.calories==null)p.missing++;else{p.value+=r.calories;p.known++;}}return [...map.values()].filter(p=>p.known).sort((a,b)=>a.date.localeCompare(b.date));}
