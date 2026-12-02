import {EXTRA_EXERCISES} from './exercise-catalog.js';
import {newWealth} from './wealth.js';
import {pose} from './poses.js';
export const CATEGORIES=['Food','Transport','Groceries','Household','Social Life','Shopping','Health','Gym','Other'];
export const COLORS=['#c7e99a','#91b6df','#e7bb85','#b7a4d8','#e3a6b5','#78c6b1','#e2d478','#a7b8cd','#8f98a6'];
// Loads are template suggestions, never completed workout history.
export const EXERCISES=[
 ['incline','Incline Dumbbell Bench Press','Chest','dumbbell','per hand',45,'lb',[12,12,9]],
 ['fly','Pec Deck Chest Fly','Chest','machine','load',39,'kg',[10,10,10]],
 ['lateral','Dumbbell Lateral Raise','Shoulders','dumbbell','per hand',15,'lb',[12,12,12]],
 ['triceps','Triceps Cable Extension','Arms','cable','load',30,'unknown',[12,12,12]],
 ['pullup','Assisted Pull-Up','Back','pullup','assistance',30,'lb',[10,10,10]],
 ['reversefly','Reverse Pec Deck Fly','Shoulders','machine','load',25,'kg',[10,10,10]],
 ['row','Seated Machine Row','Back','machine','load',43,'kg',[10,10]],
 ['curl','Dumbbell Biceps Curl','Arms','dumbbell','per hand',25,'lb',[10]],
 ['legpress','Matrix Leg Press','Legs','legpress','load',106,'kg',[12,12,12]],
 ['extension','Seated Leg Extension','Legs','machine','load',41,'kg',[10,10,10,10]],
 ['legcurl','Seated Leg Curl','Legs','machine','load',32,'kg',[10,10,10]],
 ['calf','Standing DB Calf Raise','Legs','dumbbell','per hand',40,'lb',[12,12,12]],
 ['crunch','Reverse Crunch','Core','floor','bodyweight',0,'lb',[12,12]],
 ['deadbug','Dead Bug','Core','floor','bodyweight',0,'lb',[8,8]],
 ['plank','Side Plank','Core','floor','bodyweight',0,'lb',[25,25]],
 ['cablerow','Seated Cable Row','Back','cable','load',32,'kg',[10,10]]
].map(([id,name,group,art,mode,weight,unit,reps])=>({id,name,group,art,mode,weight,unit,reps})).concat(EXTRA_EXERCISES);
export const TEMPLATES=[
 {name:'Push',subtitle:'Chest · shoulders · triceps',ids:['incline','fly','lateral','triceps'],note:'Incline goal: 45 lb/hand × 12 for all 3 sets. Lateral raise: suggested 8 lb × 8 drop set after each main set. Triceps unit needs confirmation.'},
 {name:'Pull',subtitle:'Back · rear delts · biceps',ids:['pullup','reversefly','row','curl'],note:'Additional sets: pull-up 50 lb assistance × 8; row 32 kg × 12; curls 20 lb/hand × 10 twice.'},
 {name:'Legs',subtitle:'Quads · hamstrings · calves',ids:['legpress','extension','legcurl','calf'],note:'Use the combination machine for extensions/curls. Calf raises: forefoot on a plate, two dumbbells. Keep leg press at 106 kg until comfortable with the safety mechanism.'},
 {name:'Home core',subtitle:'Light · 10–15 min',ids:['crunch','deadbug','plank'],note:'Dead bug: 8 reps per side. Side plank: 20–30 seconds per side. Rest 30–45 seconds as needed.'},
 {name:'Upper body',subtitle:'Shoulder priority',ids:['incline','pullup','cablerow','lateral'],note:'Estimated targets: incline 45 lb/hand 2×8–12; pull-up 30–50 lb assistance 2×8–12; cable row 32–43 kg 2×10–12; lateral raise 8–15 lb/hand 3×12–15. Wider silver row handle. About 1–2 RIR.'},
 {name:'Light lower',subtitle:'Optional · low fatigue',ids:['legpress','extension','legcurl','calf'],note:'Estimated starting targets. About 3–4 RIR. This session is optional.'}
];
export const BOOKS=['Kejadian','Keluaran','Imamat','Bilangan','Ulangan','Yosua','Hakim-hakim','Rut','1 Samuel','2 Samuel','1 Raja-raja','2 Raja-raja','1 Tawarikh','2 Tawarikh','Ezra','Nehemia','Ester','Ayub','Mazmur','Amsal','Pengkhotbah','Kidung Agung','Yesaya','Yeremia','Ratapan','Yehezkiel','Daniel','Hosea','Yoel','Amos','Obaja','Yunus','Mikha','Nahum','Habakuk','Zefanya','Hagai','Zakharia','Maleakhi','Matius','Markus','Lukas','Yohanes','Kisah Para Rasul','Roma','1 Korintus','2 Korintus','Galatia','Efesus','Filipi','Kolose','1 Tesalonika','2 Tesalonika','1 Timotius','2 Timotius','Titus','Filemon','Ibrani','Yakobus','1 Petrus','2 Petrus','1 Yohanes','2 Yohanes','3 Yohanes','Yudas','Wahyu'];
export function blankData(){return {schemaVersion:1,wealth:newWealth(),moneyLedger:null,settings:{accounts:['Alipay','WeChat','Cash'],prompts:['What happened today?','How am I feeling?','What am I grateful for?'],calorieTarget:null,proteinTarget:null,lastBackup:null,reminders:true,defaultUnit:'lb',restEnabled:false,restSeconds:90,restSound:false,quoteTicker:{enabled:false,quotes:[]}},todos:[],habits:[],transactions:[],sessions:[],nutrition:[],journals:[],customExercises:[],templates:[],favorites:[],weights:[],steps:[],runs:[],sports:[],weightMigrationComplete:true,draft:null,bible:{translation:'TB (LAI 1974)',books:[],highlights:[],markers:[null,null,null],position:null}};}
export function exerciseArt(type='dumbbell',id=''){
 const custom=pose(id);if(custom)return custom;
 const body='<circle cx="80" cy="25" r="9" fill="#d8e7c4"/><path d="M78 39L75 76M75 76l-22 32M75 76l26 29" stroke="#d8e7c4" stroke-width="8" stroke-linecap="round" fill="none"/>';
 let arms='',equipment='';
 if(type==='machine'){arms='<path d="M78 45L53 58l-12-17M80 45l24 13 13-17"/>';equipment='<path d="M28 108V33h100v75M42 33v33M116 33v33M58 80h37"/>';}
 else if(type==='pullup'){arms='<path d="M78 44L55 27 44 10M80 44l25-17 10-17"/>';equipment='<path d="M22 114V8h116v106M22 8h116M60 99h37"/>';}
 else if(type==='legpress'){arms='<path d="M77 46l22 23"/>';equipment='<path d="M20 108h110M29 95l39-50M92 99l40-65M116 24l28 21M55 75l30 21"/>';}
 else if(type==='floor'){arms='<path d="M78 46L52 62M80 46l27 15"/>';equipment='<path d="M22 115h116"/>';}
 else if(type==='cable'){arms='<path d="M78 45l27 21 19-24"/>';equipment='<path d="M132 113V8M118 8h24M132 8l-9 33M123 38l-10 6M129 78h13v30h-13"/>';}
 else if(type==='barbell'){arms='<path d="M78 45L58 56V39M80 45l22 11V39"/>';equipment='<path d="M27 39h106M35 28v22M43 25v28M117 25v28M125 28v22"/>';}
 else if(type==='other'){arms='<path d="M78 45L55 65M80 45l26 20"/>';}
 else {arms='<path d="M78 45L52 63 31 46M80 45l26 18 22-17"/>';equipment='<path d="M21 38l17 16M16 43l17 16M123 39l15 16M117 45l15 16"/>';}
 return `<svg viewBox="0 0 160 130" aria-hidden="true"><g stroke="#61705c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round">${equipment}</g>${body}<g stroke="#d8e7c4" stroke-width="7" fill="none" stroke-linecap="round">${arms}</g></svg>`;
}
