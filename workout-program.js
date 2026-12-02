import {EXERCISES} from './data.js';

export const PROGRAM_FORMAT='today-matter-workout-program';
const groups=['Chest','Back','Shoulders','Arms','Legs','Core','Other'];
const equipment=['dumbbell','barbell','machine','cable','pullup','legpress','floor','other'];
const modes=['load','per hand','assistance','bodyweight'];
const measures=['reps','reps/side','sec','sec/side'];
const fail=(path,message)=>{throw Error(path+': '+message);};
function object(value,path,keys){if(!value||typeof value!=='object'||Array.isArray(value))fail(path,'expected an object.');for(const k of Object.keys(value))if(!keys.includes(k))fail(path,'unknown field “'+k+'”.');}
function text(value,path,max,optional=false){if(optional&&value===undefined)return '';if(typeof value!=='string'||value.length>max||(!optional&&!value.trim()))fail(path,'expected '+(optional?'text':'non-empty text')+' (max '+max+' characters).');return value.trim();}
function option(value,allowed,path){if(!allowed.includes(value))fail(path,'use '+allowed.join(', ')+'.');return value;}
function amount(value,path,max,{blank=false,integer=false}={}){if(blank&&(value==null||value===''))return '';if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>max||(integer&&!Number.isInteger(value)))fail(path,'expected '+(integer?'a whole number':'a number')+' from 0 to '+max+'.');return value;}
function hash(value){let h=2166136261;for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(16);}
function readExercise(raw,path,alternates=true){
 object(raw,path,['name','group','equipment','mode','unit','note','sets',...(alternates?['alternatives']:[])]);
 const name=text(raw.name,path+'.name',100),group=option(raw.group,groups,path+'.group'),art=option(raw.equipment,equipment,path+'.equipment'),mode=option(raw.mode,modes,path+'.mode'),unit=option(raw.unit,['kg','lb'],path+'.unit'),note=text(raw.note,path+'.note',3000,true);
 if(!Array.isArray(raw.sets)||!raw.sets.length||raw.sets.length>30)fail(path+'.sets','use 1–30 sets.');
 const sets=raw.sets.map((s,i)=>{const p=path+'.sets['+i+']';object(s,p,['weight','reps','measure','kind']);const measure=option(s.measure??'reps',measures,p+'.measure'),reps=amount(s.reps,p+'.reps',10000,{integer:true});if(!reps)fail(p+'.reps','must be greater than zero.');return {weight:amount(s.weight,p+'.weight',10000,{blank:true}),reps,measure,kind:option(s.kind??'normal',['normal','drop'],p+'.kind'),done:false};});
 const known=EXERCISES.find(e=>e.name.toLowerCase()===name.toLowerCase()&&e.mode===mode&&e.art===art);
 const out={id:known?.id||'program-'+hash(name.toLowerCase()+'|'+mode+'|'+art),name,group,art,mode,unit,note,sets};
 if(alternates&&raw.alternatives!==undefined){if(!Array.isArray(raw.alternatives)||raw.alternatives.length>2)fail(path+'.alternatives','use up to 2 substitutes (3 choices total).');if(raw.alternatives.length){const choices=[structuredClone(out),...raw.alternatives.map((e,i)=>readExercise(e,path+'.alternatives['+i+']',false))];if(new Set(choices.map(e=>e.id)).size!==choices.length)fail(path,'each choice needs a distinct exercise/variation name.');out.choices=choices;}}
 return out;
}

export function parseProgram(source){
 if(typeof source!=='string'||source.length>2*1024*1024)throw Error('Choose a program JSON smaller than 2 MB.');
 let raw;try{raw=JSON.parse(source);}catch{throw Error('Invalid JSON. Paste only the JSON object, without Markdown fences.');}
 object(raw,'Program',['format','version','name','note','workouts']);
 if(raw.format!==PROGRAM_FORMAT||raw.version!==1)throw Error('Choose a Today Matter workout program, version 1. This is not a backup import.');
 const name=text(raw.name,'Program.name',100),note=text(raw.note,'Program.note',3000,true);
 if(!Array.isArray(raw.workouts)||!raw.workouts.length||raw.workouts.length>14)fail('Program.workouts','use 1–14 workouts.');
 const workouts=raw.workouts.map((w,i)=>{const p='Workout '+(i+1);object(w,p,['name','day','durationMinutes','note','exercises']);const name=text(w.name,p+'.name',100),day=text(w.day,p+'.day',40,true),durationMinutes=amount(w.durationMinutes,p+'.durationMinutes',600);if(durationMinutes<1)fail(p+'.durationMinutes','must be at least 1 minute.');if(!Array.isArray(w.exercises)||!w.exercises.length||w.exercises.length>30)fail(p+'.exercises','use 1–30 exercises.');return {name,day,durationMinutes,note:text(w.note,p+'.note',3000,true),exercises:w.exercises.map((e,j)=>readExercise(e,p+'.exercise '+(j+1)))};});
 return {name,note,workouts};
}

// Imported programs append to the existing reusable templates; no workout logs are created.
export function appendProgram(data,program,uid){
 const next=structuredClone(data);if((next.templates?.length||0)+program.workouts.length>500)throw Error('Maximum 500 saved workout templates. Remove an unused template first.');
 const groupId=uid();next.templates=next.templates||[];
 for(const w of program.workouts)next.templates.push({id:uid(),name:w.name,note:[program.note,w.note].filter(Boolean).join('\n\n'),programName:program.name,programId:groupId,day:w.day,targetMinutes:w.durationMinutes,exercises:structuredClone(w.exercises)});
 return next;
}

export function selectExerciseChoice(exercises,index,choiceIndex){
 const next=structuredClone(exercises),current=next[index],choice=current?.choices?.[choiceIndex];
 if(!choice)throw Error('This exercise choice is unavailable.');
 if(choice.id===current.id)return {exercises:next,index,added:false};
 const choices=structuredClone(current.choices),at=choices.findIndex(e=>e.id===current.id),snapshot=structuredClone(current);delete snapshot.choices;
 if(at>=0)choices[at]=snapshot;
 const replacement={...structuredClone(choice),choices};replacement.sets.forEach(s=>s.done=false);
 // Never turn a completed set into a different exercise or erase recorded work.
 if(current.sets.some(s=>s.done)){next.splice(index+1,0,replacement);return {exercises:next,index:index+1,added:true};}
 next[index]=replacement;return {exercises:next,index,added:false};
}

export function validateChoices(e){
 if(e.choices===undefined)return;
 if(!Array.isArray(e.choices)||e.choices.length<2||e.choices.length>3||new Set(e.choices.map(x=>x?.id)).size!==e.choices.length||!e.choices.some(x=>x.id===e.id))throw Error('Invalid backup: exercise choices.');
 for(const c of e.choices){if(c.choices!==undefined)throw Error('Invalid backup: nested exercise choices.');if(!c||!Array.isArray(c.sets))throw Error('Invalid backup: exercise choice.');}
}

export const programExample={format:PROGRAM_FORMAT,version:1,name:'My training program',note:'Program notes',workouts:[{name:'Upper body',day:'Monday',durationMinutes:45,note:'Session notes',exercises:[{name:'Incline Dumbbell Bench Press',group:'Chest',equipment:'dumbbell',mode:'per hand',unit:'lb',note:'Setup, grip and technique cues. Use a suitable load.',sets:[{weight:null,reps:10},{weight:null,reps:10}],alternatives:[{name:'Incline Chest Press Machine',group:'Chest',equipment:'machine',mode:'load',unit:'kg',note:'Adjust the seat and use a comfortable grip.',sets:[{weight:null,reps:10},{weight:null,reps:10}]},{name:'Incline Barbell Bench Press',group:'Chest',equipment:'barbell',mode:'load',unit:'kg',note:'Use an appropriate incline and a controlled range.',sets:[{weight:null,reps:10},{weight:null,reps:10}]}]}]}]};

export const programFormatGuide=`Today Matter workout program JSON, version 1
Return only one valid JSON object, without Markdown or commentary. This is a PROGRAM import, not a backup or completed workout history. Do not invent my condition, equipment, capacity, or progress. Ask for missing coaching information before prescribing a program. Exercise selection and substitutions must fit my needs, experience, equipment, time, and limitations; do not assume three options are interchangeable merely because they train the same muscle.
Exact envelope: {"format":"today-matter-workout-program","version":1,"name":"Program name","note":"Optional program guidance","workouts":[...]}
Each workout: {"name":"Session name","day":"Optional day label","durationMinutes":45,"note":"Session guidance","exercises":[...]}
Each exercise: {"name":"Specific exercise including meaningful grip/angle variation","group":"Chest","equipment":"dumbbell","mode":"per hand","unit":"lb","note":"Concise setup, grip, technique, effort/progression or rep-range cues","sets":[{"weight":null,"reps":10,"measure":"reps","kind":"normal"}],"alternatives":[...]}
group: Chest | Back | Shoulders | Arms | Legs | Core | Other
equipment: dumbbell | barbell | machine | cable | pullup | legpress | floor | other
mode: load (total external load) | per hand | assistance (assistance amount, not resistance) | bodyweight
unit: kg | lb. weight: number >=0 or null (user chooses), never strings or ranges. Do not assume machine and free-weight loads are equivalent.
reps: positive whole number; measure: reps | reps/side | sec | sec/side (default reps); kind: normal | drop (default normal). For rep ranges select a starting target and put the range in note. Set done is not allowed; all imported sets start incomplete.
alternatives: optional, maximum TWO full exercise objects, giving THREE choices including the primary. Each has its own specific name, load type, units, sets and editable note. Alternatives cannot have nested alternatives. Prefer viable dumbbell/machine options when appropriate; never force an unsafe or unsuitable replacement just to reach three.
Limits: 1–14 workouts, 1–30 exercises/workout, 1–30 sets/exercise, durationMinutes 1–600, weight/reps <=10000. name <=100 characters; day <=40; note <=3000. No extra fields, no dates or actual workout results.
Example structure only, NOT a personalized prescription:
`+JSON.stringify(programExample,null,2);
