// Calendar days, independent of timezone/DST; today is still in progress.
export function yearProgress(date){
 const [year,month,day]=date.split('-').map(Number),start=Date.UTC(year,0,1),end=Date.UTC(year+1,0,1),current=Date.UTC(year,month-1,day);
 const done=Math.round(Math.max(0,Math.min(1,(current-start)/(end-start)))*1000)/10;
 return {year,done,left:Math.round((100-done)*10)/10};
}
export function yearProgressView(date){const p=yearProgress(date);return `<div class="year-progress"><div class="year-progress-label"><span>${p.year}</span><span><strong>${p.done}%</strong> done <span class="year-left">· ${p.left}% left</span></span></div><progress value="${p.done}" max="100" aria-label="${p.year}: ${p.done}% complete, ${p.left}% remaining"></progress></div>`;}
