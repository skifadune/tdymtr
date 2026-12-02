import {writeZip} from './photo-backup.js';
import {mixColor} from './wealth-mix.js';

// Local canvas only: no remote fonts, services, HTML capture or uploaded data.
export async function reportImages(report,{hideAmounts=false}={}){
 const W=1200,MAX=6000,M=56,INK='#172532',MUTED='#536370',LINE='#dae0e3',GREEN='#446d45';
 const currency=n=>n==null?'—':hideAmounts?'••••':(n<0?'-':'')+'Rp '+Math.round(Math.abs(n)).toLocaleString('en');
 const qty=n=>n==null?'—':hideAmounts?'••••':n.toLocaleString('en',{maximumFractionDigits:10});
 const percent=n=>n==null?'—':(n>0?'+':'')+n.toFixed(2)+'%';
 const palette=['#719dc6','#73a982','#e2ad70','#ab8ac5','#79b8ba','#cf8894','#c4ba78','#93a0b3'];
 const allocations=Object.fromEntries(Object.entries(report.allocations).map(([key,rows])=>[key,rows.map((row,i)=>({...row,color:palette[i%palette.length]}))]));
 let canvas,ctx,y,page=0;const blobs=[];
 function begin(){canvas=document.createElement('canvas');canvas.width=W;canvas.height=MAX;ctx=canvas.getContext('2d');if(!ctx)throw Error('This browser cannot create a report picture.');ctx.fillStyle='#fbfcfa';ctx.fillRect(0,0,W,MAX);y=48;ctx.fillStyle=GREEN;ctx.fillRect(M,y,8,32);text('TODAY MATTER  /  ARTAS HOLDING',M+24,y+24,22,INK,600);text('AUM snapshot · '+report.date,W-M,y+24,22,MUTED,400,'right');y+=76;if(page>0){text('Continued · page '+(page+1),M,y,23,MUTED);y+=36;}}
 function text(s,x,base,size=22,color=INK,weight=400,align='left'){ctx.font=weight+' '+size+'px Arial, sans-serif';ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(String(s),x,base);}
 function lines(s,width,size=22){ctx.font=size+'px Arial, sans-serif';const out=[];for(const paragraph of String(s).split('\n')){let line='';for(const word of paragraph.split(/\s+/)){const joined=line?line+' '+word:word;if(ctx.measureText(joined).width<=width){line=joined;continue;}if(line){out.push(line);line='';}for(const char of word){if(line&&ctx.measureText(line+char).width>width){out.push(line);line='';}line+=char;}}out.push(line);}return out;}
 async function finish(){text('Saved values and recorded flows · quotes may be stale',M,y+38,18,MUTED);text('Page '+(++page),W-M,y+38,18,MUTED,400,'right');const cropped=document.createElement('canvas');cropped.width=W;cropped.height=Math.ceil(y+70);cropped.getContext('2d').drawImage(canvas,0,0);blobs.push(await new Promise((resolve,reject)=>cropped.toBlob(b=>b?resolve(b):reject(Error('Could not create the picture.')),'image/png')));canvas.width=1;canvas.height=1;cropped.width=1;cropped.height=1;}
 async function room(height){if(y+height>MAX-90){await finish();begin();await new Promise(resolve=>setTimeout(resolve,0));}}
 async function paragraph(s,size=22,color=MUTED){for(const line of lines(s,W-2*M,size)){await room(size+16);text(line,M,y+size,size,color);y+=size+10;}y+=8;}
 async function section(name){await room(74);y+=20;text(name,M,y+26,27,INK,600);y+=52;ctx.strokeStyle=LINE;ctx.beginPath();ctx.moveTo(M,y-10);ctx.lineTo(W-M,y-10);ctx.stroke();}
 async function pair(label,value,detail=''){await room(detail?76:46);text(label,M,y+24,23,MUTED);text(value,W-M,y+24,25,INK,600,'right');y+=40;if(detail){text(detail,M,y+18,18,MUTED);y+=32;}}
 begin();
 text(currency(report.after),M,y+64,62,INK,600);y+=96;
 await paragraph('Snapshot '+report.date+' · created '+report.generatedOn+(report.previousDate?' · compared with '+report.previousDate: ' · opening snapshot, no earlier saved update'));
 if(report.legacy)await paragraph('Legacy comparison uses the previous recorded entry; earlier save boundaries were not recorded.');
 if(hideAmounts)await paragraph('Amounts hidden. Percentages remain visible.');
 if(report.previousDate){await pair('Previous AUM',currency(report.before));await pair('AUM value change',currency(report.change),percent(report.valueChangePct)+' value change');await pair('Net capital added / withdrawn',currency(report.capital),'Excluded from investment return');if(report.corrections)await pair('Record corrections',currency(report.corrections),'Excluded from investment return');await pair('Investment / FX gain',currency(report.gain),percent(report.returnPct)+' flow-adjusted return · based on saved quotes');}
 await section('Current allocation');await room(320);
 const pieY=y+126;
 ['category','location','asset'].forEach((mode,index)=>{const cx=200+index*400,rows=allocations[mode];let a=-Math.PI/2;ctx.strokeStyle=LINE;ctx.lineWidth=1;for(const row of rows){const b=a+row.percent/100*Math.PI*2;ctx.beginPath();ctx.moveTo(cx,pieY);ctx.arc(cx,pieY,94,a,b);ctx.closePath();ctx.fillStyle=row.color;ctx.fill();ctx.stroke();a=b;}if(!rows.length){ctx.beginPath();ctx.arc(cx,pieY,94,0,Math.PI*2);ctx.stroke();}text(({category:'Categories',location:'Locations',asset:'Assets'})[mode],cx,pieY+140,23,INK,600,'center');});y+=310;
 for(const mode of ['category','location']){await section(mode==='category'?'By category':'Where the money is');for(const row of allocations[mode]){const label=lines(row.name,600,23);await room(label.length*30+24);ctx.fillStyle=row.color;ctx.fillRect(M,y+8,12,12);label.forEach((line,i)=>text(line,M+28,y+24+i*30,23));text(row.percent.toFixed(2)+'% · '+currency(row.value),W-M,y+24,22,INK,500,'right');y+=label.length*30+16;}}
 if(report.previousDate){await section('Category changes');for(const row of report.categories){await pair(row.name,currency(row.change),'Now '+currency(row.value)+' · investment / FX '+currency(row.gain));}}
 await section('Positions · now and previous');
 await paragraph(report.hasPositionComparison?'Quantities, quotes and IDR values compare the two saved positions.':'Earlier position details were not saved. Current positions are shown; previous row values are unknown.');
 for(const row of report.rows){
  const label=lines(row.name+' · '+row.location,650,24),height=label.length*31+180;await room(height);
  ctx.fillStyle=allocations.asset.find(asset=>asset.key===row.assetId)?.color??mixColor('asset:'+row.assetId);ctx.fillRect(M,y+8,12,12);
  label.forEach((line,i)=>text(line,M+26,y+26+i*31,24,INK,600));text(currency(row.value),W-M,y+26,25,INK,600,'right');y+=label.length*31+12;
  text(row.assetId+' · '+row.category,M,y+20,19,MUTED);y+=35;
  text('Quantity '+qty(row.quantity)+' '+row.unit+'   /   previous '+qty(row.previousQuantity),M,y+20,21,INK);y+=32;
  text('Quote '+qty(row.price)+' '+row.currency+'/'+(row.unit==='lot'?'share':row.unit)+'   /   previous '+qty(row.previousPrice),M,y+20,21,MUTED);y+=32;
  text('Quote date '+row.priceDate,M,y+20,19,MUTED);text('Value change '+currency(row.change),W-M,y+20,21,INK,500,'right');y+=38;
  ctx.strokeStyle=LINE;ctx.beginPath();ctx.moveTo(M,y);ctx.lineTo(W-M,y);ctx.stroke();y+=14;
 }
 await section('Recorded movements since previous update');
 if(!report.previousDate)await paragraph('No previous saved update to compare.');
 else if(!report.events.length)await paragraph('No new movements.');
 for(const event of report.events){await room(90);text(event.date+' · '+event.kind,M,y+25,24,INK,600);y+=40;if(!hideAmounts&&event.note)await paragraph(event.note,21,INK);await paragraph('Capital / correction '+currency(event.capital)+' · investment / FX '+currency(event.gain),20,MUTED);}
 await section('Saved exchange rates · IDR per unit');
 for(const [code,rate] of Object.entries(report.fx))await pair(code,hideAmounts?'••••':rate.toLocaleString('en',{maximumFractionDigits:8}),report.fxDates[code]?'Quote date '+report.fxDates[code]:'');
 await paragraph('Monthly spending money is outside AUM. Use moves AUM funds into Monthly once; salary contributions are capital, not investment gains. This picture is a report, not an importable backup.',20);
 await finish();return blobs;
}
export async function reportDownload(blobs,date){
 if(blobs.length===1)return {blob:blobs[0],name:'today-matter-aum-'+date+'.png'};
 const entries=[];for(let i=0;i<blobs.length;i++)entries.push(['aum-'+date+'-page-'+(i+1)+'.png',new Uint8Array(await blobs[i].arrayBuffer())]);
 return {blob:writeZip(entries),name:'today-matter-aum-'+date+'-pictures.zip'};
}
