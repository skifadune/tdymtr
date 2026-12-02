import {elapsedSeconds} from './session-clock.js';
const num=n=>Number(n).toLocaleString('en',{maximumFractionDigits:2});
export function workoutSummary(s,{now=Date.now()}={}){
 const seconds=s.clock?.runningSince!=null?elapsedSeconds(s,now):s.duration!=null?Math.round(s.duration*60):elapsedSeconds(s,now),minutes=seconds/60,sets=s.exercises.flatMap(e=>e.sets),done=sets.filter(x=>x.done).length;
 const out=[s.name,s.date,`Duration: ${num(minutes)} minutes${seconds%60?' ('+Math.floor(seconds/60)+'m '+seconds%60+'s)':''}`,`Completed sets: ${done} / ${sets.length}`];
 if(s.calories!=null)out.push(`Calories burned: ${num(s.calories)} kcal (${s.calorieMode==='manual'?'manual':'estimated'})`);
 if(s.note?.trim())out.push(`Workout notes: ${s.note.trim()}`);
 for(const [i,e] of s.exercises.entries()){
  out.push('',`${i+1}. ${e.name}`);
  for(const [j,set] of e.sets.entries()){
   const load=e.mode==='bodyweight'?(Number(set.weight)>0?'Bodyweight + '+num(set.weight)+' '+e.unit:'Bodyweight'):(set.weight===''?'—':num(set.weight))+' '+(e.unit==='unknown'?'unit unconfirmed':e.unit)+(e.mode==='per hand'?' per hand':e.mode==='assistance'?' assistance':'');
   out.push(`Set ${j+1}${set.kind==='drop'?' (drop set)':''}: ${load} × ${set.reps===''?'—':num(set.reps)} ${set.measure}${set.done?' · completed':' · incomplete'}`);
  }
  if(e.note?.trim())out.push('Notes: '+e.note.trim());
 }
 const t=s.treadmill;
 if(t&&Object.entries(t).some(([k,v])=>['speed','incline','duration'].includes(k)&&v!==''&&v!=null))out.push('','Treadmill',`Speed: ${t.speed===''||t.speed==null?'—':num(t.speed)} ${t.speedUnit||'km/h'}`,`Incline: ${t.incline===''||t.incline==null?'—':num(t.incline)} ${t.inclineUnit||'%'}`,`Duration: ${t.duration===''||t.duration==null?'—':num(t.duration)} minutes`);
 out.push('','Today Matter · by Artas Holding');return out.join('\n');
}
