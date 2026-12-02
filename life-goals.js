import { validDate } from './features.js';
import { values } from './wealth.js';
const days=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
export function goalValue(d,g,asOf='9999-12-31') {
 if(g.type==='aum')return d.wealth.events.at(-1)?.date>asOf?null:d.wealth.holdings.length||d.wealth.events.length?values(d.wealth).All:null;
 if(g.type==='weight')return d.weights.map((w,i)=>({...w,i})).filter(w=>w.date<=asOf).sort((a,b)=>b.date.localeCompare(a.date)||b.i-a.i).at(0)?.kg??null;
 return g.updates.at(-1)?.value??(g.measured?0:null);
}
export function goalState(d,g,today) {
 const current=g.result?g.result.value:goalValue(d,g,today),raw=g.measured&&current!==null?100*(current-g.baseline)/(g.target-g.baseline):null;
 const percent=g.result?.percent??(raw===null?null:Math.max(0,Math.min(100,raw)));
 const sourceDate=g.type==='weight'?d.weights.filter(w=>w.date<=today).map(w=>w.date).sort().at(-1):g.type==='aum'?d.wealth.events.filter(e=>e.date<=today).at(-1)?.date:null;
 const last=[g.startDate,g.updates.at(-1)?.date,sourceDate].filter(Boolean).sort().at(-1);
 const quietDays=Math.max(0,days(last,today)),left=days(today,g.deadline),elapsed=Math.max(0,days(g.startDate,today)),span=Math.max(1,days(g.startDate,g.deadline));
 const message=g.status!=='active'?(g.status==='succeeded'?'Goal achieved':'Goal closed'):left<0?'Deadline passed':quietDays>=7?quietDays+' days without an update':percent!==null&&percent+10<Math.min(100,elapsed/span*100)?'Behind your timeline':percent===100?'Target reached':'Keep going';
 return {current,percent,left,quietDays,message};
}
export function saveGoal(d,input,id,today) {
 const n=structuredClone(d);n.lifeGoals??=[];const old=n.lifeGoals.find(g=>g.id===id);
 if(old&&old.status!=='active')throw Error('Completed goals keep their original details. Create a new goal.');
 const type=input.type,measured=type!=='any'||input.measured===true;
 if(!['aum','weight','any'].includes(type)||!input.name?.trim()||input.name.length>120||!validDate(input.deadline)||input.deadline<(old?.startDate??today))throw Error('Enter a goal name and valid deadline.');
 const g={...old,id,name:input.name.trim(),type,measured,startDate:old?.startDate??today,deadline:input.deadline,status:'active',updates:old?.updates??[]};
 if(old&&old.type!==type)throw Error('Keep the goal type, or create a new goal.');
 g.baseline=old?.baseline??(type==='any'?0:goalValue(d,g,today));g.target=type==='any'?100:Number(input.target);
 if(measured&&(!Number.isFinite(g.baseline)||!Number.isFinite(g.target)||g.target<0||g.baseline===g.target||type==='weight'&&(g.target<=0||g.target>1500)))throw Error('Add a starting reading and a different valid target.');
 if(type==='weight')n.settings.bodyWeightGoal=g.target;
 n.lifeGoals=n.lifeGoals.filter(x=>x.id!==id);n.lifeGoals.push(g);validateGoals(n.lifeGoals);return n;
}
export function updateGoal(d,id,{date,value,note='',outcome},today) {
 const n=structuredClone(d),g=n.lifeGoals?.find(x=>x.id===id);
 if(!g||g.status!=='active'||!validDate(date)||date<g.startDate||date>today||date<(g.updates.at(-1)?.date??g.startDate))throw Error('Choose a valid update date for an active goal.');
 if(typeof note!=='string'||note.length>1000)throw Error('Use up to 1,000 characters.');
 if(outcome){if(!['succeeded','failed'].includes(outcome)||!note.trim())throw Error('Write one sentence explaining the result.');const state=goalState(d,g,date);g.status=outcome;g.result={date,reason:note.trim(),value:state.current,percent:state.percent};}
 else {const v=g.type==='any'&&g.measured?Number(value):goalValue(d,g,today);if(g.measured&&(!Number.isFinite(v)||g.type==='any'&&(v<0||v>100)))throw Error('Enter a percentage between 0 and 100, or add a current reading.');g.updates.push({date,value:v,note:note.trim()});}
 validateGoals(n.lifeGoals);return n;
}
export function validateGoals(goals=[]) {
 const fail=()=>{throw Error('Invalid goal data.');};
 if(!Array.isArray(goals)||goals.length>1000||new Set(goals.map(g=>g?.id)).size!==goals.length)fail();
 const active=goals.filter(g=>g.status==='active');if(active.length>3||active.filter(g=>g.measured).length>2||active.filter(g=>!g.measured).length>1)throw Error('Up to 3 active goals: 2 measured and 1 without a percentage.');
 for(const g of goals){if(!g||typeof g.id!=='string'||!/^[\w-]{1,80}$/.test(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name.length>120||!['aum','weight','any'].includes(g.type)||typeof g.measured!=='boolean'||g.type!=='any'&&!g.measured||!validDate(g.startDate)||!validDate(g.deadline)||g.deadline<g.startDate||!['active','succeeded','failed'].includes(g.status)||!Array.isArray(g.updates))fail();
 if(g.measured&&(!Number.isFinite(g.baseline)||!Number.isFinite(g.target)||g.baseline===g.target))fail();let prev=g.startDate;
 for(const u of g.updates){if(!validDate(u.date)||u.date<prev||typeof u.note!=='string'||u.note.length>1000||u.value!==null&&!Number.isFinite(u.value))fail();prev=u.date;}
 if(g.status!=='active'&&(!g.result||!validDate(g.result.date)||g.result.date<g.startDate||typeof g.result.reason!=='string'||!g.result.reason.trim()||g.result.reason.length>1000||g.result.value!==null&&!Number.isFinite(g.result.value)||g.result.percent!==null&&(!Number.isFinite(g.result.percent)||g.result.percent<0||g.result.percent>100)))fail();
 }
}
export const goalMessages=(d,today)=>(d.lifeGoals??[]).filter(g=>g.status==='active').map(g=>g.name+' · '+goalState(d,g,today).message);
