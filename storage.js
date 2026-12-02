import {validateGymLog,emptyGymLog} from './gym-transfer.js';
import {validateReflection} from './reflection.js';
import {validateGoals} from './life-goals.js';
import {validateRoutines} from './expense-routines.js';
import {validateBankLinks} from './bank-links.js';
import {themeById} from './themes.js';
import {validStepCount} from './steps.js';
import {validJournalPhotos} from './journal-photos.js';
import {validateHabits} from './habits.js';
import {validateChoices} from './workout-program.js';
import {newWealth,validateWealth,validateMoney} from './wealth.js';
import {migrateWeights} from './tracking.js';
import {blankData} from './data.js';
import {validLock} from './aum-lock.js';
export const FORMAT='today-matter-backup';
let db;
export async function openStorage(){db=await new Promise((resolve,reject)=>{let r=indexedDB.open('today-matter',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(new Error('Close other Today Matter tabs and try again.'));});return await new Promise((resolve,reject)=>{let r=db.transaction('state').objectStore('state').get('main');r.onsuccess=()=>{try{resolve(r.result?migrate(r.result):blankData());}catch(e){reject(e);}};r.onerror=()=>reject(r.error);});}
export function writeData(data){return new Promise((resolve,reject)=>{let t=db.transaction('state','readwrite');t.objectStore('state').put(structuredClone(data),'main');t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||new Error('Save interrupted'));});}
export function migrate(raw){if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid backup data.');if(raw.schemaVersion!==1)throw Error('This data version is not supported by this app. Keep your file and update the app first.');const d=structuredClone(raw), base=blankData();d.sports=d.sports??[];d.todos=d.todos??[];d.habits=d.habits??[];d.steps=d.steps??[];d.wealth=d.wealth||newWealth();d.moneyLedger=d.moneyLedger??null;d.templates=d.templates||[];d.favorites=d.favorites||[];migrateWeights(d);d.settings={...base.settings,...d.settings};d.bible={...base.bible,...d.bible};for(const k of ['transactions','sessions','nutrition','journals','customExercises'])if(!Array.isArray(d[k]))throw Error('Missing or invalid '+k+'.');validateData(d);for(let t of d.templates){ok(id(t.id)&&str(t.name)&&str(t.note)&&Array.isArray(t.exercises),'template');for(let e of t.exercises)ok(id(e.id)&&str(e.name)&&Array.isArray(e.sets),'template exercise');}
 return d;}
function ok(b,s){if(!b)throw Error('Invalid backup: '+s);}
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(new Date(d+'T12:00:00').getTime())&&new Date(d+'T12:00:00').getDate()===Number(d.slice(-2));
const str=s=>typeof s==='string';
const id=s=>str(s)&&/^[a-zA-Z0-9-]+$/.test(s);
const num=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function validateData(d){
 validateReflection(d);validateGoals(d.lifeGoals);validateRoutines(d.expenseRoutines,d.settings.accounts.length);
 validateHabits(d.habits??[]);
 validateBankLinks(d.settings.aumBanks??[]);
 const ticker=d.settings.quoteTicker;
 ok(ticker&&typeof ticker.enabled==='boolean'&&Array.isArray(ticker.quotes)&&ticker.quotes.length<=5&&ticker.quotes.every(q=>typeof q==='string'&&q.trim()&&q.length<=180),'quote ticker');
 ok(Array.isArray(d.steps),'step logs');
 const stepDates=new Set();
 for(const log of d.steps){
   ok(log&&date(log.date)&&validStepCount(log.count)&&!stepDates.has(log.date),'daily step log');
   stepDates.add(log.date);
 }
 ok(d.settings.theme===undefined||!!themeById(d.settings.theme),'color mode');
 ok(Array.isArray(d.todos)&&d.todos.length<=500&&new Set(d.todos.map(t=>t?.id)).size===d.todos.length,'tasks');for(const t of d.todos)ok(t&&id(t.id)&&str(t.text)&&t.text.trim().length>0&&t.text.length<=300&&typeof t.done==='boolean','task');
 ok(validLock(d.aumLock),'AUM lock');
 ok(d.settings.hideAmounts===undefined||typeof d.settings.hideAmounts==='boolean','amount visibility');
 ok(d.settings.welcomeEnabled===undefined||typeof d.settings.welcomeEnabled==='boolean','welcome setting');
 ok(d.settings.homePeriod===undefined||['today','yesterday'].includes(d.settings.homePeriod),'home date');
 ok(d.settings.bodyWeightGoal==null||num(d.settings.bodyWeightGoal)&&d.settings.bodyWeightGoal>0&&d.settings.bodyWeightGoal<=1500,'body weight goal');
 ok(d.settings.homeWidgets===undefined||Array.isArray(d.settings.homeWidgets)&&new Set(d.settings.homeWidgets).size===d.settings.homeWidgets.length&&d.settings.homeWidgets.every(w=>['money','fuel','weight','journal'].includes(w)),'Home widgets');
 ok(d.settings.accountCurrencies===undefined||Array.isArray(d.settings.accountCurrencies)&&d.settings.accountCurrencies.length===d.settings.accounts.length&&d.settings.accountCurrencies.every(c=>['CNY','IDR'].includes(c)),'account currencies');
 for(const t of d.transactions){if(t.currency!==undefined)ok(['CNY','IDR'].includes(t.currency),'transaction currency');if(t.receivedCurrency!==undefined)ok(['CNY','IDR'].includes(t.receivedCurrency),'received currency');if(t.source!==undefined)ok(str(t.source)&&t.source.length<=120,'top-up source');if(t.received!==undefined)ok(t.type==='transfer'&&Number.isSafeInteger(t.received.amount)&&t.received.amount>0&&(t.received.idrAmount==null||Number.isSafeInteger(t.received.idrAmount)&&t.received.idrAmount>0),'received transfer amount');}
 ok(d.settings.monthlyCurrency===undefined||['CNY','IDR'].includes(d.settings.monthlyCurrency),'Monthly currency');
 for(const t of [...d.transactions,...d.favorites])if(t.idrAmount!=null)ok(Number.isSafeInteger(t.idrAmount)&&t.idrAmount>0,'IDR amount');
 validateWealth(d.wealth);validateMoney(d);
 ok(Array.isArray(d.settings.accounts)&&d.settings.accounts.length>=1&&d.settings.accounts.length<=100&&d.settings.accounts.every(x=>str(x)&&x.trim()),'account names required');
 ok(Array.isArray(d.settings.prompts)&&d.settings.prompts.length===3&&d.settings.prompts.every(str),'three journal prompts required');
 ok(Array.isArray(d.templates),'templates');
 ok(Array.isArray(d.weights)&&d.weightMigrationComplete===true,'weight logs');for(let w of d.weights)ok(id(w.id)&&date(w.date)&&num(w.kg)&&w.kg>0&&w.kg<=1500,'weight log');
 if(d.sports!==undefined){const sportCheck=emptyGymLog();sportCheck.sports=d.sports;validateGymLog(sportCheck);}ok(Array.isArray(d.runs),'running logs');for(let r of d.runs)ok(id(r.id)&&date(r.date)&&num(r.distanceKm)&&r.distanceKm>0&&r.distanceKm<=1000&&Number.isInteger(r.durationSec)&&r.durationSec>0&&r.durationSec<=604859,'running log');
 ok(Array.isArray(d.favorites)&&d.favorites.length<=20,'favorites');for(let f of d.favorites)ok(id(f.id)&&Number.isSafeInteger(f.amount)&&f.amount>0&&str(f.note)&&str(f.category)&&Number.isInteger(f.account)&&f.account>=0&&f.account<d.settings.accounts.length,'favorite');
 ok(typeof d.settings.restEnabled==='boolean'&&typeof d.settings.restSound==='boolean'&&[30,60,90,120,180].includes(d.settings.restSeconds),'rest settings');
 for(let t of d.transactions){ok(id(t.id)&&date(t.date)&&Number.isSafeInteger(t.amount)&&t.amount>0&&['expense','income','transfer'].includes(t.type)&&str(t.note)&&str(t.category)&&Number.isInteger(t.account)&&t.account>=0&&t.account<d.settings.accounts.length,'transaction');if(t.type==='transfer')ok(Number.isInteger(t.to)&&t.to>=0&&t.to<d.settings.accounts.length&&t.to!==t.account,'transfer');}
 for(const r of [...d.sessions,...d.runs,...(d.draft?[d.draft]:[])]){if(r.calorieMode!==undefined)ok(['estimated','manual'].includes(r.calorieMode),'calorie mode');for(const k of ['calories','manualCalories','calorieWeightKg'])if(r[k]!=null)ok(num(r[k])&&r[k]<=(k==='calorieWeightKg'?1500:50000),'workout calories');}
 for(let s of [...d.sessions,...(d.draft?[d.draft]:[])])validateSession(s);
 for(let n of d.nutrition)ok(date(n.date)&&(n.calories===null||num(n.calories))&&(n.protein===null||num(n.protein))&&str(n.food),'nutrition');
 for(let j of d.journals)ok(date(j.date)&&Array.isArray(j.answers)&&(j.kind==='reflection'?j.answers.length===6:j.answers.length===3)&&j.answers.every(str)&&validJournalPhotos(j.photos),'journal');
 for(let e of d.customExercises)ok(id(e.id)&&str(e.name)&&str(e.group)&&str(e.art)&&str(e.mode)&&str(e.unit)&&Array.isArray(e.reps),'custom exercise');
 for(let key of ['calorieTarget','proteinTarget'])ok(d.settings[key]==null||num(d.settings[key]),'nutrition target');
 ok(Array.isArray(d.bible.books)&&Array.isArray(d.bible.highlights)&&Array.isArray(d.bible.markers)&&d.bible.markers.length===3,'Bible');
 for(let b of d.bible.books){ok(str(b.name)&&Array.isArray(b.chapters),'Bible book');for(let c of b.chapters)ok(Array.isArray(c)&&c.every(str),'Bible chapter');}
 const pos=p=>p===null||(Number.isInteger(p.book)&&Number.isInteger(p.chapter)&&Number.isInteger(p.verse)&&p.book>=0&&p.book<d.bible.books.length&&p.chapter>=0&&p.chapter<d.bible.books[p.book].chapters.length&&p.verse>=0&&p.verse<d.bible.books[p.book].chapters[p.chapter].length);
 ok(d.bible.markers.every(pos)&&pos(d.bible.position),'reading position');for(let h of d.bible.highlights)ok(pos(h),'highlight');
 for(let t of d.templates){ok(id(t.id)&&str(t.name)&&str(t.note)&&Array.isArray(t.exercises),'template');for(let e of t.exercises)validateExercise(e);}
 return d;
}
function validateExercise(e){validateChoices(e);if(e.choices)for(const c of e.choices)validateExercise(c);ok(str(e.name)&&id(e.id)&&str(e.group)&&str(e.art)&&str(e.note)&&['kg','lb','unknown'].includes(e.unit)&&['load','per hand','assistance','bodyweight'].includes(e.mode)&&Array.isArray(e.sets),'exercise');for(let set of e.sets)ok((set.weight===''||num(set.weight))&&(set.reps===''||num(set.reps))&&['reps','sec','reps/side','sec/side'].includes(set.measure)&&typeof set.done==='boolean'&&['normal','drop'].includes(set.kind),'set');}
function validateSession(s){if(s.clock){const c=s.clock;ok(Number.isFinite(c.startedAt)&&c.startedAt>=0&&Number.isFinite(c.elapsedMs)&&c.elapsedMs>=0&&(c.runningSince==null||Number.isFinite(c.runningSince)&&c.runningSince>=0)&&(c.endedAt==null||Number.isFinite(c.endedAt)&&c.endedAt>=0),'workout clock');}ok(id(s.id)&&date(s.date)&&str(s.name)&&Array.isArray(s.exercises),'workout');ok(s.duration==null||num(s.duration),'duration');ok(s.bodyweight==null||num(s.bodyweight),'body weight');ok(['kg','lb'].includes(s.bodyweightUnit),'body weight unit');ok(s.note===undefined||str(s.note),'workout note');for(let e of s.exercises)validateExercise(e);if(s.treadmill){for(let k of ['speed','incline','duration'])ok(s.treadmill[k]===undefined||s.treadmill[k]===''||((str(s.treadmill[k])||num(s.treadmill[k]))&&Number.isFinite(Number(s.treadmill[k]))&&Number(s.treadmill[k])>=0),'treadmill');ok(s.treadmill.speedUnit===undefined||['km/h','mph','level'].includes(s.treadmill.speedUnit),'speed unit');ok(s.treadmill.inclineUnit===undefined||['%','level'].includes(s.treadmill.inclineUnit),'incline unit');}}
export function makeBackup(d){return {format:FORMAT,version:1,exportedAt:new Date().toISOString(),data:structuredClone(d)};}
export function parseBackup(text){let b=JSON.parse(text);if(b.format!==FORMAT||b.version!==1)throw Error('Choose a Today Matter version 1 backup.');return migrate(b.data);}
