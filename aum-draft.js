import {validateWealth,validateMoney} from './wealth.js';
const finance=d=>({wealth:d.wealth,transactions:d.transactions,moneyLedger:d.moneyLedger,accounts:d.settings.accounts,...(d.settings.accountCurrencies!==undefined?{accountCurrencies:d.settings.accountCurrencies}:{}),...(d.settings.aumBanks!==undefined?{banks:d.settings.aumBanks}:{}),currency:d.settings.monthlyCurrency,moneyOptions:['moneyMode','simpleWallet','aumEnabled','rmbEnabled','manualAum'].map(k=>d.settings[k]??null)});
const signature=d=>JSON.stringify(finance(d));
// Deliberately memory-only. Reloading cannot commit a draft.
export function createAumDraft(){
 let base=null,staged=null;
 return {
  get dirty(){return staged!==null;},
  read(current){return staged?{...current,wealth:staged.wealth,transactions:staged.transactions}:current;},
  stage(current,next){
   if(base!==null&&base!==signature(current))throw Error('Saved Monthly/AUM data changed. Discard this draft and reopen AUM before editing again.');
   validateWealth(next.wealth);validateMoney(next);
   base??=signature(current);staged={wealth:structuredClone(next.wealth),transactions:structuredClone(next.transactions)};
  },
  prepare(current){
   if(!staged)throw Error('No AUM changes to save.');
   if(base!==signature(current))throw Error('Saved Monthly/AUM data changed. Discard this draft and reopen AUM. Your saved data has not been overwritten.');
   const next=structuredClone(current);next.wealth=structuredClone(staged.wealth);next.transactions=structuredClone(staged.transactions);validateWealth(next.wealth);validateMoney(next);return next;
  },
  discard(){base=null;staged=null;}
 };
}
