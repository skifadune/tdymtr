export function startClock(s,now=Date.now()){
 s.clock={startedAt:now,elapsedMs:0,runningSince:now,endedAt:null};return s;
}
export function elapsedSeconds(s,now=Date.now()){
 if(!s.clock)return Math.round((s.duration||0)*60);
 return Math.max(0,Math.floor(((s.clock.elapsedMs||0)+(s.clock.runningSince!=null?Math.max(0,now-s.clock.runningSince):0))/1000));
}
export function endClock(s,now=Date.now()){
 if(s.clock){s.clock.elapsedMs=elapsedSeconds(s,now)*1000;s.clock.runningSince=null;s.clock.endedAt=now;s.duration=Math.max(1/60,s.clock.elapsedMs/60000);}return s;
}
export function clockLabel(s,now=Date.now()){const n=elapsedSeconds(s,now);return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');}
