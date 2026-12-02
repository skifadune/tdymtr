import {validateBankLinks} from './bank-links.js';
import {migrate,makeBackup,parseBackup} from './storage.js';
import {newWealth,validateWealth} from './wealth.js';
import {blankData} from './data.js';
import {applyMonthlyBackup} from './ui-state.js';
// Reuse the original full-backup envelope so earlier app versions can read it too.
export function fullBackup(d){return makeBackup(d);}
export function appBackup(d){const out=makeBackup(d);out.format='today-matter-app-backup';delete out.data.wealth;delete out.data.aumLock;delete out.data.settings.aumBanks;return out;}
export function aumBackup(d){validateWealth(d.wealth);return {format:'today-matter-aum-backup',version:1,exportedAt:new Date().toISOString(),wealth:structuredClone(d.wealth),...(d.settings.aumBanks!==undefined?{banks:structuredClone(d.settings.aumBanks)}:{})};}
export function inspectBackup(text,{expectedScope=null}={}){const j=JSON.parse(text);if(expectedScope==='all'&&j.format!=='today-matter-backup')throw Error('Choose an All data backup. Use the separate import for App, AUM or Monthly files.');if(j.version!==1)throw Error('Unsupported backup version.');if(j.format==='today-matter-monthly-backup'){migrate(applyMonthlyBackup(blankData(),j));return {scope:'monthly',monthly:j};}if(j.format==='today-matter-aum-backup'){validateWealth(j.wealth);if(j.banks!==undefined)validateBankLinks(j.banks);return {scope:'aum',wealth:structuredClone(j.wealth),...(j.banks!==undefined?{banks:structuredClone(j.banks)}:{})};}if(j.format==='today-matter-app-backup'){if(j.data?.wealth||j.data?.aumLock)throw Error('App backup must not contain AUM.');return {scope:'app',data:migrate({...j.data,wealth:newWealth(),aumLock:null})};}if(j.format==='today-matter-backup')return {scope:'legacy',data:parseBackup(text)};throw Error('Choose a Today Matter backup file.');}
export function restoreScoped(current,pending){
 if(pending.scope==='monthly')return migrate(applyMonthlyBackup(current,pending.monthly));
 if(pending.scope==='legacy')return structuredClone(pending.data);
 if(pending.scope==='aum'){const next=structuredClone(current);next.wealth=structuredClone(pending.wealth);next.wealth.lastUndo=null;if(pending.banks!==undefined)next.settings.aumBanks=structuredClone(pending.banks);return migrate(next);}
 const next=structuredClone(pending.data);next.wealth=structuredClone(current.wealth);next.wealth.lastUndo=null;next.aumLock=structuredClone(current.aumLock??null);if(current.settings.aumBanks!==undefined)next.settings.aumBanks=structuredClone(current.settings.aumBanks);else delete next.settings.aumBanks;return migrate(next);
}
