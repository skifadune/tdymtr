import {chartGeometry} from './tracking.js';

export function weightStepsChart(weight, steps, month) {
  const weightAxis = chartGeometry(weight, month, { zero: false });
  const stepsAxis = chartGeometry(steps, month);
  const stepMax = Math.max(3000, Math.ceil(Math.max(0, ...steps.map(point => point.value)) / 3000) * 3000);
  const dates = [1, 8, 15, 22, weightAxis.days].filter((day, index, all) => all.indexOf(day) === index);
  const yStep = value => 204 - value / stepMax * 166;
  const x = day => 57 + (day - 1) / Math.max(1, weightAxis.days - 1) * 446;
  const count = value => value.toLocaleString('en');
  const stepTick = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
  function series(points, name, color, yFor) {
    const coordinates = points.map(p => ({ ...p, x: x(Number(p.date.slice(-2))), y: yFor(p) }));
    const line = coordinates.map(p => p.x.toFixed(2) + ',' + p.y.toFixed(2)).join(' ');
    return `<g class="${color}">
      ${points.length > 1 ? `<polyline points="${line}" />` : ''}
      ${coordinates.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4"><title>${p.date} · ${count(p.value)} ${name}</title></circle>`).join('')}
    </g>`;
  }
  return `<div class="trend-chart weight-steps-chart"><svg viewBox="0 0 560 246" role="img"
    aria-label="Monthly chart. Weight on the left axis, steps on the right axis. ${weight.length} weight logs and ${steps.length} step logs.">
    <text x="57" y="20" class="weight-axis">Weight · kg</text><text x="503" y="20" text-anchor="end" class="steps-axis">Steps</text>
    ${weightAxis.ticks.map((tick, index) => `<line x1="57" x2="503" y1="${tick.y}" y2="${tick.y}" class="chart-grid"/>
      <text x="48" y="${tick.y + 4}" text-anchor="end" class="weight-axis">${weight.length ? Number(tick.value.toFixed(1)) : '—'}</text>
      <text x="512" y="${tick.y + 4}" class="steps-axis">${steps.length ? stepTick.format(stepMax / 3 * index) : '—'}</text>`).join('')}
    ${series(weightAxis.points, 'kg', 'weight-series', p => p.y)}
    ${series(stepsAxis.points, 'steps', 'steps-series', p => yStep(p.value))}
    ${dates.map(day => `<text x="${x(day)}" y="232" text-anchor="middle" class="chart-label">${day}</text>`).join('')}
    ${!weight.length && !steps.length ? '<text x="280" y="121" text-anchor="middle" class="chart-empty">Log weight or steps to start</text>' : ''}
  </svg></div>`;
}
export function trendChart(points,month,{target=null,unit='kcal',weight=false}={}){const g=chartGeometry(points,month,{target,zero:!weight}),hasTarget=g.targetY!==null,coords=g.points.map(p=>`${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' '),last=g.points.at(-1),first=g.points[0];const label=v=>weight?Number(v.toFixed(1)):Math.round(v).toLocaleString('en');return `<div class="trend-chart"><svg viewBox="0 0 560 250" role="img" aria-label="Monthly ${weight?'body weight':unit==='g'?'protein':'calorie'} chart. ${points.length} logged days${hasTarget?', daily target '+target+' '+unit:''}."><defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--tab-fitness, #a7c7eb)" stop-opacity=".22"/><stop offset="100%" stop-color="var(--tab-fitness, #a7c7eb)" stop-opacity="0"/></linearGradient></defs>${g.ticks.map(t=>`<line x1="46" x2="530" y1="${t.y}" y2="${t.y}" class="chart-grid"/><text x="35" y="${t.y+4}" text-anchor="end" class="chart-label">${label(t.value)}</text>`).join('')}${hasTarget?`<rect x="46" y="${g.targetY}" width="484" height="${Math.max(0,204-g.targetY)}" fill="#c5e88c" opacity=".035"/><line x1="46" x2="530" y1="${g.targetY}" y2="${g.targetY}" class="target-line"/><text x="530" y="${Math.max(18,g.targetY-10)}" text-anchor="end" class="target-label">TARGET ${target}</text>`:''}${g.points.length>1?`<polygon points="${first.x},204 ${coords} ${last.x},204" fill="url(#trend-fill)"/><polyline points="${coords}" fill="none" stroke="var(--tab-fitness, #a7c7eb)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`:''}${g.points.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="${!weight&&hasTarget&&p.value>target?'#eea092':'var(--tab-fitness, #a7c7eb)'}" stroke="#19212c" stroke-width="2"><title>${p.date}: ${p.value} ${unit}${hasTarget?' · '+(p.value>target?'above':p.value<target?'below':'at')+' target':''}</title></circle>`).join('')}${[1,8,15,22,g.days].filter((v,i,a)=>a.indexOf(v)===i&&v<=g.days).map(day=>`<text x="${46+(day-1)/Math.max(1,g.days-1)*484}" y="230" text-anchor="middle" class="chart-label">${String(day).padStart(2,'0')}</text>`).join('')}${!points.length?'<text x="288" y="115" text-anchor="middle" class="chart-empty">Your first log starts the story.</text>':''}</svg><div class="chart-legend"><span><i style="background:var(--tab-fitness, #a7c7eb)"></i>${weight?'Body weight':'Logged intake'}</span>${hasTarget?'<span><i class="dashed"></i>Daily target</span><span><i style="background:#eea092"></i>Above target</span>':''}</div></div>`;}
