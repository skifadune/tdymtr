import {workoutLog,validateGymLog,gymEntries,exerciseKey,exerciseHistory,dailyBurn} from './gym-transfer.js';

const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=v=>Number(v).toLocaleString('en',{maximumFractionDigits:2});
const SYNC_KEY='tm-gym-last-sync';

const muscles={
  push:'M7 14v-3l3-3 3 3v3h4l2-4 3 2-2 8H8l-3-3z',
  pull:'M6 8l5-3 5 3 5-3 4 3-3 12H8z',
  legs:'M9 4l-2 9 4 9m5-18 2 9-4 9',
  core:'M8 4l-2 5 3 13h7l3-13-2-5M9 10h7m-7 5h7',
  run:'M15 5h.01M8 12l4-4 4 4h4m-8-1-2 6-5 4m8-6 5 6',
  other:'M5 12h14m-7-7v14'
};

export function sessionGroup(r,kind='gym'){
  if(kind!=='gym')return kind==='run'?'run':'other';
  const name=(r.name+' '+(r.day||'')).toLowerCase();
  if(/push|chest/.test(name))return 'push';
  if(/pull|back/.test(name))return 'pull';
  if(/leg|lower/.test(name))return 'legs';
  if(/core|abs/.test(name))return 'core';
  const groups=(r.exercises||[]).map(e=>e.group||'').join(' ').toLowerCase();
  const push=/chest|triceps|shoulder/.test(groups);
  const pull=/back|biceps/.test(groups);
  const legs=/legs|quads|hamstring|calf|glutes/.test(groups);
  if(push&&!pull&&!legs)return 'push';
  if(pull&&!push&&!legs)return 'pull';
  if(legs&&!push&&!pull)return 'legs';
  if(/core|abs/.test(groups)&&!push&&!pull&&!legs)return 'core';
  return 'other';
}

function mark(group){
  return `<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${muscles[group]||muscles.other}"/></svg>`;
}

function isoLocal(dt){
  return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
}

export function weekBounds(refDate,offsetWeeks=0){
  const dt=new Date(refDate+'T12:00:00');
  const mondayOffset=(dt.getDay()+6)%7;
  dt.setDate(dt.getDate()-mondayOffset+offsetWeeks*7);
  const start=isoLocal(dt);
  dt.setDate(dt.getDate()+6);
  const end=isoLocal(dt);
  return {start,end};
}

export function shortRange(start,end){
  const a=new Date(start+'T12:00:00'),b=new Date(end+'T12:00:00');
  const fmt=(x,yr)=>x.toLocaleDateString('en',{day:'numeric',month:'short',...(yr?{year:'numeric'}:{})});
  return fmt(a,a.getFullYear()!==b.getFullYear())+' – '+fmt(b,true);
}

export function workoutLogRange(data,fromDate,toDate,now=new Date().toISOString()){
  const base=workoutLog(data,{now});
  for(const key of ['sessions','runs','sports']){
    base[key]=base[key].filter(r=>r.date>=fromDate&&r.date<=toDate);
  }
  return validateGymLog(base);
}

export function getLastGymSync(){
  try{return JSON.parse(localStorage.getItem(SYNC_KEY)||'null');}catch{return null;}
}

export function setLastGymSync(info){
  try{localStorage.setItem(SYNC_KEY,JSON.stringify({at:new Date().toISOString(),...info}));}catch{}
}

const entryTitle=e=>e.kind==='run'?(e.record.name||N(e.record.distanceKm)+' km run'):e.record.name;
const entryDuration=e=>e.kind==='run'?e.record.durationSec/60:e.record.duration;
const entryTime=r=>r.time||(r.clock?.startedAt?new Date(r.clock.startedAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'');
const runPace=r=>{const s=Math.round(r.durationSec/r.distanceKm);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

function nearestPoint(xs,x){
  if(!xs.length)return -1;
  let lo=0,hi=xs.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(xs[mid]<x)lo=mid+1;else hi=mid;}
  return lo>0&&Math.abs(xs[lo-1]-x)<=Math.abs(xs[lo]-x)?lo-1:lo;
}

function scrubLineChart(points,label,formatVal,uid){
  if(!points?.length)return '<div class="gd-empty"><strong>No recorded history yet</strong>Log sessions with values to see trends here.</div>';
  const width=640,height=200,pad=22;
  const lo=Math.min(...points.map(p=>p.value)),hi=Math.max(...points.map(p=>p.value));
  const range=hi-lo||Math.max(Math.abs(hi)*0.1,1);
  const first=Date.parse(points[0].date),span=Date.parse(points.at(-1).date)-first||864e5;
  const xy=points.map(p=>({
    x:points.length===1?width/2:pad+(Date.parse(p.date)-first)/span*(width-pad*2),
    y:height-pad-(p.value-lo)/range*(height-pad*2)
  }));
  const gradId='gd-fill-'+uid;
  const last=points.at(-1);
  return `<div class="gd-scrub-chart">
    <div class="gd-scrub-readout" aria-live="polite">
      <span class="gd-tip-date">${E(last.date)}</span>
      <strong class="gd-tip-value">${E(formatVal(last.value))}</strong>
      <span class="gd-tip-label">${E(label)}</span>
    </div>
    <svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${E(label)}">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--lime)" stop-opacity=".22"/>
          <stop offset="100%" stop-color="var(--lime)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${[0,1,2,3].map(i=>`<line x1="${pad}" x2="${width-pad}" y1="${pad+(height-pad*2)*i/3}" y2="${pad+(height-pad*2)*i/3}" stroke="var(--line)" stroke-dasharray="3 5"/>`).join('')}
      ${points.length>1?`<path d="M${xy[0].x},${height-pad} ${xy.map(p=>'L'+p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ')} L${xy.at(-1).x},${height-pad} Z" fill="url(#${gradId})"/>`:''}
      ${points.length>1?`<path d="${xy.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ')}" fill="none" stroke="var(--lime)" stroke-width="2.6" vector-effect="non-scaling-stroke"/>`:''}
      ${points.map((p,i)=>`<circle class="gd-point" cx="${xy[i].x.toFixed(1)}" cy="${xy[i].y.toFixed(1)}" r="4" fill="var(--panel)" stroke="var(--lime)" stroke-width="2" data-date="${E(p.date)}" data-value="${E(formatVal(p.value))}"><title>${E(p.date+' · '+formatVal(p.value))}</title></circle>`).join('')}
      <line class="gd-crosshair" x1="0" x2="0" y1="${pad}" y2="${height-pad}" stroke="var(--muted)" stroke-dasharray="4 4" visibility="hidden"/>
      <circle class="gd-cursor" r="6" fill="var(--lime)" stroke="var(--panel)" stroke-width="2.5" visibility="hidden"/>
    </svg>
    ${points.length>1?`<input class="gd-range" type="range" min="0" max="${points.length-1}" step="1" value="${points.length-1}" aria-label="Explore ${E(label)}">`:''}
    <div class="gd-axis"><span>${E(points[0].date)}</span><span>${points.length} ${points.length===1?'point':'points'}</span><span>${E(last.date)}</span></div>
  </div>`;
}

export function bindGymDashboardCharts(root=document){
  for(const chart of root.querySelectorAll('.gd-scrub-chart')){
    const svg=chart.querySelector('svg');
    const dots=[...chart.querySelectorAll('.gd-point')];
    if(!svg||!dots.length)continue;
    const xs=dots.map(d=>Number(d.getAttribute('cx')));
    const range=chart.querySelector('.gd-range');
    const cross=chart.querySelector('.gd-crosshair');
    const cursor=chart.querySelector('.gd-cursor');
    let frame=null,lastIndex=-1;
    const show=index=>{
      if(index===lastIndex||!dots[index])return;
      lastIndex=index;
      const dot=dots[index],x=dot.getAttribute('cx'),y=dot.getAttribute('cy');
      cross.setAttribute('x1',x);cross.setAttribute('x2',x);cross.setAttribute('visibility','visible');
      cursor.setAttribute('cx',x);cursor.setAttribute('cy',y);cursor.setAttribute('visibility','visible');
      chart.querySelector('.gd-tip-date').textContent=dot.dataset.date;
      chart.querySelector('.gd-tip-value').textContent=dot.dataset.value;
      if(range){range.value=String(index);range.setAttribute('aria-valuetext',dot.dataset.date+' · '+dot.dataset.value);}
    };
    const atPointer=e=>{
      const rect=svg.getBoundingClientRect();
      if(!rect.width)return;
      const x=(e.clientX-rect.left)/rect.width*640;
      show(nearestPoint(xs,x));
    };
    svg.addEventListener('pointerdown',e=>{e.preventDefault();svg.setPointerCapture?.(e.pointerId);atPointer(e);});
    svg.addEventListener('pointermove',e=>{if(frame!==null)return;frame=requestAnimationFrame(()=>{frame=null;atPointer(e);});});
    svg.addEventListener('pointerup',e=>{atPointer(e);if(svg.hasPointerCapture?.(e.pointerId))svg.releasePointerCapture(e.pointerId);});
    range?.addEventListener('input',()=>show(Number(range.value)));
  }
}

function entryRow(e){
  const g=sessionGroup(e.record,e.kind);
  const dur=entryDuration(e);
  const t=entryTime(e.record);
  return `<button class="gd-entry" data-action="gym-detail" data-key="${e.key}" data-id="${E(e.record.id)}">
    <span class="gd-symbol ${g}">${mark(g)}</span>
    <span class="gd-entry-main">
      <strong>${E(entryTitle(e))}</strong>
      <small>${E(e.record.date)}${t?' · '+E(t):''} · ${dur!=null?N(dur)+' min':'Duration not recorded'}</small>
    </span>
    <span class="gd-entry-cal">${e.record.calories==null?'— kcal':N(e.record.calories)+' kcal'}</span>
  </button>`;
}

export function renderGymDashboard(data,state,todayStr){
  const log=workoutLog(data);
  const es=gymEntries(log);
  const month=state.month||todayStr.slice(0,7);
  const selected=state.selected||todayStr;
  const weekOffset=state.weekOffset||0;
  const wb=weekBounds(todayStr,weekOffset);
  const weekEntries=es.filter(e=>e.record.date>=wb.start&&e.record.date<=wb.end);
  const weekDur=weekEntries.reduce((n,e)=>n+(entryDuration(e)||0),0);
  const weekCalEntries=weekEntries.filter(e=>e.record.calories!=null);
  const weekBurn=weekCalEntries.reduce((n,e)=>n+e.record.calories,0);
  const isSat=new Date(todayStr+'T12:00:00').getDay()===6;
  const lastSync=getLastGymSync();
  const lastSyncLabel=lastSync?.at
    ? new Date(lastSync.at).toLocaleDateString('en',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+(lastSync.label?' ('+lastSync.label+')':'')
    : 'Not copied yet';

  const inMonth=es.filter(e=>e.record.date.startsWith(month));
  const monthCal=inMonth.filter(e=>e.record.calories!=null);
  const onDay=es.filter(e=>e.record.date===selected);

  // Calendar math (Mon-Sun matching PC)
  const [y,m]=month.split('-').map(Number);
  const startPad=(new Date(y,m-1,1).getDay()+6)%7;
  const daysInMonth=new Date(y,m,0).getDate();
  const byDate=new Map();
  for(const e of inMonth){
    if(!byDate.has(e.record.date))byDate.set(e.record.date,[]);
    byDate.get(e.record.date).push(e);
  }
  const monthTitle=new Date(y,m-1,1).toLocaleDateString('en',{month:'long',year:'numeric'});

  // Exercise progress (matching PC logic, showing exercises with 2+ completed sessions so progress shows early)
  const eligible=new Map();
  for(const s of log.sessions){
    for(const ex of s.exercises){
      const key=exerciseKey(ex);
      if(!eligible.has(key))eligible.set(key,{name:ex.name,mode:ex.mode,unit:ex.unit,count:0});
    }
  }
  for(const [key,v] of eligible){
    v.points=exerciseHistory(log,key);
    v.count=v.points.length;
    if(v.count<2)eligible.delete(key);
  }
  const sortedEx=[...eligible.entries()].sort((a,b)=>b[1].count-a[1].count||a[1].name.localeCompare(b[1].name));
  let chosenKey=state.exercise;
  if(!eligible.has(chosenKey))chosenKey=sortedEx[0]?.[0]||'';
  state.exercise=chosenKey;
  const chosen=eligible.get(chosenKey);
  const points=chosen?.points||[];
  const lastPt=points.at(-1),firstPt=points[0];
  const change=lastPt&&firstPt?lastPt.value-firstPt.value:null;
  const unitLabel=lastPt?.unit==='unknown'?'machine units':'kg';
  const peak=points.length?(chosen.mode==='assistance'?Math.min(...points.map(p=>p.value)):Math.max(...points.map(p=>p.value))):null;

  return `<div class="gd-wrap">
    <section class="card gd-sync-card">
      <div class="gd-panel-top">
        <div>
          <span class="eyebrow">${isSat&&weekOffset===0?'Saturday review & PC sync':'Weekly review & PC sync'}</span>
          <h2>${weekOffset===0?'This week':'Last week'} · ${E(shortRange(wb.start,wb.end))}</h2>
        </div>
        <div class="gd-week-switch">
          <button type="button" class="btn small ${weekOffset===0?'':'secondary'}" data-action="gym-week" data-offset="0">This week</button>
          <button type="button" class="btn small ${weekOffset===-1?'':'secondary'}" data-action="gym-week" data-offset="-1">Last week</button>
        </div>
      </div>
      <div class="gd-stats gd-stats-3">
        <div><span>Sessions</span><strong>${weekEntries.length}</strong></div>
        <div><span>Duration</span><strong>${N(weekDur)} <small>min</small></strong></div>
        <div><span>Burn</span><strong>${N(weekBurn)} <small>kcal</small></strong></div>
      </div>
      ${weekEntries.length
        ? `<div class="gd-week-list">${weekEntries.slice().reverse().map(entryRow).join('')}</div>`
        : `<p class="tiny gd-muted-gap">No sessions logged in this week yet.</p>`}
      <div class="actions gd-sync-actions">
        <button type="button" class="btn small" data-action="copy-gym-week" data-offset="${weekOffset}" ${weekEntries.length?'':'disabled'}>Copy ${weekOffset===0?'this':'last'} week JSON (${weekEntries.length})</button>
        <button type="button" class="btn small secondary" data-action="copy-gym-all" ${es.length?'':'disabled'}>Copy all JSON (${es.length})</button>
        <button type="button" class="btn small secondary" data-action="export-gym-week" data-offset="${weekOffset}" ${weekEntries.length?'':'disabled'}>Download week file</button>
      </div>
      <p class="tiny gd-sync-foot">Paste 1× into Laptop Gym Log → Import JSON (merges by ID, zero duplicates). Last copied: ${E(lastSyncLabel)}</p>
    </section>

    <section class="card gd-month-card">
      <div class="gd-panel-top">
        <div><h2>${E(monthTitle)}</h2><p class="tiny">Monthly overview</p></div>
        <div class="period">
          <button type="button" class="icon-btn" data-action="gym-month" data-delta="-1" aria-label="Previous month">‹</button>
          <button type="button" class="btn small secondary" data-action="gym-month-today">Today</button>
          <button type="button" class="icon-btn" data-action="gym-month" data-delta="1" aria-label="Next month">›</button>
        </div>
      </div>
      <div class="gd-stats">
        <div><span>Sessions</span><strong>${inMonth.length}</strong></div>
        <div><span>Duration</span><strong>${N(inMonth.reduce((n,e)=>n+(entryDuration(e)||0),0))} <small>min</small></strong></div>
        <div><span>Recorded burn</span><strong>${N(monthCal.reduce((n,e)=>n+e.record.calories,0))} <small>kcal</small></strong><small>${inMonth.length-monthCal.length} without kcal</small></div>
        <div><span>All-time</span><strong>${es.length}</strong></div>
      </div>
    </section>

    <section class="card gd-cal-card">
      <div class="gd-panel-top">
        <div><h2>Training calendar</h2><p class="tiny">Tap any day to read full workout details</p></div>
      </div>
      <div class="gd-week">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(w=>`<span>${w}</span>`).join('')}</div>
      <div class="gd-days">
        ${'<span class="gd-day blank"></span>'.repeat(startPad)}
        ${Array.from({length:daysInMonth},(_,i)=>{
          const dt=month+'-'+String(i+1).padStart(2,'0');
          const dayItems=byDate.get(dt)||[];
          return `<button type="button" class="gd-day${dt===selected?' selected':''}${dt===todayStr?' today':''}${dayItems.length?' has-items':''}" data-action="gym-day" data-date="${dt}" aria-pressed="${dt===selected}">
            <span class="gd-day-num">${i+1}</span>
            <div class="gd-day-marks">${dayItems.slice(0,3).map(e=>`<span class="gd-symbol ${sessionGroup(e.record,e.kind)}" title="${E(entryTitle(e))}">${mark(sessionGroup(e.record,e.kind))}</span>`).join('')}${dayItems.length>3?`<small>+${dayItems.length-3}</small>`:''}</div>
          </button>`;
        }).join('')}
      </div>
      <div class="gd-legend">${['push','pull','legs','core','run','other'].map(g=>`<span><i class="gd-symbol ${g}">${mark(g)}</i>${g==='other'?'Other':g[0].toUpperCase()+g.slice(1)}</span>`).join('')}</div>
      <div class="gd-day-detail">
        <div class="gd-panel-top"><h3>${E(selected)}</h3><span class="tiny">${onDay.length} ${onDay.length===1?'session':'sessions'}</span></div>
        ${onDay.length?onDay.map(entryRow).join(''):'<p class="tiny gd-muted-gap">No session recorded for this day.</p>'}
      </div>
    </section>

    <section class="card gd-chart-card">
      <div class="gd-panel-top">
        <div><h2>Daily exercise burn</h2><p class="tiny">${E(monthTitle)} · saved calories</p></div>
      </div>
      ${scrubLineChart(dailyBurn(log,month),'Exercise calories',v=>N(v)+' kcal','burn')}
      <p class="tiny gd-note">All sports combined; estimates stay estimates. Days without a calorie log are omitted, not zero.</p>
    </section>

    <section class="card gd-chart-card">
      <div class="gd-panel-top gd-ex-head">
        <div><h2>Exercise progress</h2><p class="tiny">2+ logged sessions · completed sets only</p></div>
        ${sortedEx.length?`<select class="gd-ex-select" data-gym-exercise aria-label="Choose exercise">${sortedEx.map(([key,v])=>`<option value="${E(key)}"${key===chosenKey?' selected':''}>${E(v.name)} · ${E(v.mode)} (${v.count})</option>`).join('')}</select>`:''}
      </div>
      ${chosen?`
        <div class="gd-stats gd-stats-3">
          <div><span>${chosen.mode==='assistance'?'Lowest assistance':'Peak load'}</span><strong>${N(peak)} <small>${unitLabel}</small></strong></div>
          <div><span>First to latest</span><strong>${change>0?'+':''}${N(change)} <small>${unitLabel}</small></strong></div>
          <div><span>Sessions</span><strong>${points.length}</strong></div>
        </div>
        ${scrubLineChart(points,'Peak '+(chosen.mode==='assistance'?'assistance':'load'),v=>N(v)+' '+unitLabel,'load')}
        ${scrubLineChart(points.map(p=>({...p,value:p.reps})),'Reps / sec at peak load',v=>N(v),'reps')}
        <p class="tiny gd-note">${chosen.mode==='assistance'?'Less assistance means more body weight lifted. ':chosen.mode==='per hand'?'Load is per hand. ':chosen.mode==='bodyweight'?'Load is added weight; body weight not included. ':''}kg/lb normalized to kg; completed sets only.</p>
      `:`<div class="gd-empty"><strong>Build your training history</strong>Exercises appear here after at least 2 sessions with completed sets. Every session is already visible in the calendar above.</div>`}
    </section>

    <section class="card gd-month-list">
      <div class="gd-panel-top"><h2>Sessions this month</h2><span class="tiny">${inMonth.length} recorded</span></div>
      ${inMonth.length?inMonth.slice().reverse().map(entryRow).join(''):'<p class="tiny gd-muted-gap">No sessions recorded in this month yet.</p>'}
    </section>
  </div>`;
}

export function renderGymDetailModal(data,key,id){
  const list=key==='runs'?data.runs:key==='sports'?(data.sports||[]):data.sessions;
  const record=(list||[]).find(r=>r.id===id);
  if(!record)return null;
  const kind=key==='runs'?'run':key==='sports'?'other':'gym';
  const e={key,kind,record};
  const dur=entryDuration(e);
  const t=entryTime(record);
  const editAction=kind==='run'?'edit-run':kind==='other'?'other-sport':'edit-session';
  const copyAction=kind==='run'?'copy-run-json':kind==='other'?'copy-sport-json':'copy-workout';

  const html=`<div class="gd-detail-meta">
      <span>${E(record.date)}${t?' · '+E(t):''}</span>
      <span>${dur!=null?N(dur)+' min':'Duration not recorded'}</span>
      <span>${record.calories==null?'Calories not recorded':N(record.calories)+' kcal · '+E(record.calorieMode||'recorded')}</span>
      ${kind==='run'?`<span>${N(record.distanceKm)} km · ${runPace(record)} / km</span>`:''}
    </div>
    ${record.programName||record.day?`<p class="tiny">${E([record.programName,record.day].filter(Boolean).join(' · '))}</p>`:''}
    ${record.note?`<p class="gd-detail-note">${E(record.note)}</p>`:''}
    ${(record.exercises||[]).map(ex=>`
      <section class="gd-ex-detail">
        <h3>${E(ex.name)} <small>${E(ex.group||'')} · ${E(ex.mode)} · ${E(ex.unit)}</small></h3>
        ${ex.note?`<p class="tiny gd-detail-note">${E(ex.note)}</p>`:''}
        <div class="gd-table-wrap">
          <table class="gd-table">
            <thead><tr><th>Set</th><th>Load</th><th>Reps / time</th><th>Status</th></tr></thead>
            <tbody>
              ${ex.sets.map((s,i)=>`<tr class="${s.done?'done':'inc'}">
                <td>${i+1}${s.kind==='drop'?' · drop':''}</td>
                <td>${s.weight===''?'—':N(s.weight)} ${E(ex.unit)}${ex.mode==='per hand'?' / hand':ex.mode==='assistance'?' assist':ex.mode==='bodyweight'?' added':''}</td>
                <td>${s.reps===''?'—':N(s.reps)} ${E(s.measure)}</td>
                <td>${s.done?'Done':'Skipped'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `).join('')}
    ${record.treadmill&&Object.values(record.treadmill).some(v=>typeof v==='number'||(v!==''&&v!=null&&!['km/h','%'].includes(v)))?`<details class="gd-treadmill"><summary>Treadmill</summary><pre>${E(JSON.stringify(record.treadmill,null,2))}</pre></details>`:''}
    <div class="actions gd-detail-actions">
      ${kind==='gym'?`<button type="button" class="btn small secondary" data-action="repeat-workout" data-id="${E(id)}">Repeat</button>`:''}
      <button type="button" class="btn small secondary" data-action="${copyAction}" data-id="${E(id)}">Copy JSON</button>
      <button type="button" class="btn small" data-action="${editAction}" data-id="${E(id)}">Edit</button>
    </div>`;

  return {title:entryTitle(e),html};
}
