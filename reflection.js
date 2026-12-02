import { validDate } from './features.js';
import { logDailySteps } from './steps.js';
import { habitPlan } from './habits.js';
export const REFLECTION_PROMPTS = ['What did you do yesterday?', 'What brought you closer to your goals?', 'What could you improve today?', 'What are you grateful for?', 'What skills or understanding did you gain yesterday?', 'Health check-in'];
export const REFLECTION_SECONDS = 240;
export function previousDay(date) { return new Date(Date.parse(date+'T12:00:00Z')-86400000).toISOString().slice(0,10); }
export const reflectionPrompts = d => d.settings.reflectionPrompts ?? REFLECTION_PROMPTS;
export const reflectionHealth = (d,date) => ({ nutrition:d.nutrition.find(n=>n.date===previousDay(date)), weight:d.weights.filter(w=>w.date===date).at(-1), steps:d.steps.find(s=>s.date===previousDay(date)) });
export function reflectionAnswers(d,j) {
 const answers=[...(j?.answers??[])];
 if(j?.kind==='reflection') {const n=reflectionHealth(d,j.date).nutrition;if(n)answers[5]=n.food;}
 return answers;
}
export const journalComplete = (d,j) => !!j && (!!j.photos?.length || (j.kind==='reflection' ? reflectionAnswers(d,j).length===6 && reflectionAnswers(d,j).every(s=>s.trim()) : j.answers.every(s=>s.trim())));
export function journalHabit(d,today) {
 const start=d.settings.reflectionStarted??today,logs={};
 for(const j of d.journals)if(j.date>=start&&journalComplete(d,j))logs[j.date]=1;
 return {id:'builtin-journaling',name:'Journaling',details:'Complete your daily reflection or add a photo.',plan:habitPlan(),hidden:false,schedule:[{from:start,plan:habitPlan()}],logs};
}
export function reflectionRemaining(d,date,now=Date.now()) {
 const start=d.reflectionTimers?.[date];
 return start==null?REFLECTION_SECONDS:Math.max(0,Math.ceil((start+REFLECTION_SECONDS*1000-now)/1000));
}
export function startReflection(d,date,now=Date.now()) {
 if(!validDate(date)||!Number.isSafeInteger(now)||now<0)throw Error('Invalid reflection date.');
 const next=structuredClone(d);next.reflectionTimers??={};next.reflectionTimers[date]??=now;return next;
}
export function saveReflection(d,{date,answers,photos=[],health={},original=date},id,now=Date.now()) {
 if(!validDate(date))throw Error('Choose a valid entry date.');
 const old=d.journals.find(j=>j.date===original),existing=d.journals.find(j=>j.date===date);
 if(original!==date&&existing)throw Error('That date already has a journal. Open it instead.');
 if(!old&&reflectionRemaining(d,date,now)>0)throw Error('Complete the four-minute reflection first.');
 const legacy=old&&old.kind!=='reflection';
 const count=legacy?old.answers.length:6;
 if(!Array.isArray(answers)||answers.length!==count||answers.some(a=>typeof a!=='string'||a.length>50000))throw Error('Invalid journal answers.');
 const next=structuredClone(d),record={...old,date,answers:answers.map(a=>a.trim()),prompts:old?.prompts??(legacy?[...d.settings.prompts]:[...reflectionPrompts(d)])};
 if(!legacy){record.kind='reflection';record.reflectionDate=previousDay(date);}
 if(photos.length)record.photos=[...photos];else delete record.photos;
 next.journals=next.journals.filter(j=>j.date!==original&&j.date!==date);next.journals.push(record);
 if(!legacy) {
  const hdate=previousDay(date),n=next.nutrition.find(n=>n.date===hdate),field=(key,max)=>{
   if(health[key]===undefined)return n?.[key]??null;
   if(health[key]===''||health[key]===null)return null;
   const value=Number(health[key]);if(!Number.isFinite(value)||value<0||value>max)throw Error('Enter a valid '+key+'.');return value;
  };
  const nutrition={...n,date:hdate,calories:field('calories',50000),protein:field('protein',5000),food:record.answers[5]};
  if(n||nutrition.food||nutrition.calories!==null||nutrition.protein!==null){next.nutrition=next.nutrition.filter(n=>n.date!==hdate);next.nutrition.push(nutrition);}
  if(health.steps!==undefined){if(health.steps===''){next.steps=next.steps.filter(s=>s.date!==hdate);}else next.steps=logDailySteps(next.steps,hdate,Number(health.steps));}
  if(health.kg!==undefined){
   const previous=next.weights.filter(w=>w.date===date).at(-1);
   if(health.kg===''){if(previous)next.weights=next.weights.filter(w=>w.id!==previous.id);}
   else {const kg=Number(health.kg);if(!Number.isFinite(kg)||kg<=0||kg>1500)throw Error('Enter a valid morning weight.');if(previous)next.weights=next.weights.filter(w=>w.id!==previous.id);next.weights.push({...previous,id:previous?.id??id,date,kg});}
  }
 }
 return next;
}
export function journalRows(d,{from='',to='',column='all'}={}) {
 return d.journals.filter(j=>(!from||j.date>=from)&&(!to||j.date<=to)).slice().sort((a,b)=>b.date.localeCompare(a.date)).map(j=>({journal:j,answers:reflectionAnswers(d,j).map((answer,index)=>({answer,index,prompt:j.prompts?.[index]??(j.kind==='reflection'?reflectionPrompts(d)[index]:d.settings.prompts[index])})).filter(a=>column==='all'||String(a.index)===String(column))})).filter(row=>row.answers.length);
}
export function validateReflection(d) {
 const fail=()=>{throw Error('Invalid reflection data.');};
 if(d.settings.reflectionPrompts!==undefined&&(!Array.isArray(d.settings.reflectionPrompts)||d.settings.reflectionPrompts.length!==6||d.settings.reflectionPrompts.some(p=>typeof p!=='string'||!p.trim()||p.length>150)))fail();
 if(d.settings.reflectionStarted!==undefined&&!validDate(d.settings.reflectionStarted))fail();
 if(d.reflectionTimers!==undefined&&(!d.reflectionTimers||typeof d.reflectionTimers!=='object'||Array.isArray(d.reflectionTimers)||Object.entries(d.reflectionTimers).some(([date,time])=>!validDate(date)||!Number.isSafeInteger(time)||time<0)))fail();
 if(d.reflectionFocus!==undefined&&(!validDate(d.reflectionFocus)||d.reflectionTimers?.[d.reflectionFocus]===undefined))fail();
 for(const j of d.journals)if(j.kind==='reflection'&&(j.answers?.length!==6||j.reflectionDate!==previousDay(j.date)||j.prompts?.length!==6))fail();
}
