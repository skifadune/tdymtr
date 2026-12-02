// Original schematic exercise icons. Equipment identification, not technique instruction.
export function pose(id){
 const specs={
 incline:{head:[61,31],body:'M65 44l22 38m0 0 27 4 12 24M87 82l-2 27',arms:'M68 48L49 35 39 17M69 48l21-15 9-18',eq:'M40 40l37 51h39M73 92v21m43-22v22M30 12l18 9m43-9 17 9'},
 lateral:{head:[80,22],body:'M80 37v40m0 0-22 35m22-35 22 35',arms:'M80 42L34 50M80 42l46 8',eq:'M28 42v16m-7-14v12M132 42v16m7-14v12'},
 curl:{head:[80,22],body:'M80 37v40m0 0-22 35m22-35 22 35',arms:'M79 42L56 62 48 44m32-2 24 20 8-18',eq:'M40 38l17 6m47 0 17-6'},
 calf:{head:[80,18],body:'M80 32v42m0 0-17 32m17-32 18 32',arms:'M78 39L51 73m30-34 27 34',eq:'M45 68v16m-6-14v12m74-14v16m6-14v12M49 112h63v8H49z'},
 extension:{head:[65,26],body:'M66 40v37h30l31-23M66 77l-6 32',arms:'M65 44l21 17',eq:'M43 40v48h47m-36 0v22m35-34 9 10m14-42 15 18M35 114h100'},
 legcurl:{head:[65,26],body:'M66 40v37h29l-8 32M66 77l-6 32',arms:'M65 44l21 17',eq:'M43 40v48h47m-36 0v22m34-12h15M35 114h100'},
 crunch:{head:[35,88],body:'M47 91h37l13-29-22-22',arms:'M50 91l-9 15m16-14 10 15',eq:'M20 115h120'},
 deadbug:{head:[35,88],body:'M47 91h37l23-27 25 9M84 91l-2-30-27-14',arms:'M51 91l-3-35m6 34 30 16',eq:'M20 115h120'},
 plank:{head:[37,54],body:'M48 65l37 16 47 21M85 81l34 28',arms:'M52 67l-8 35 20 2',eq:'M20 115h120'},
 triceps:{head:[68,24],body:'M69 38v39m0 0-16 34m16-34 20 34',arms:'M68 43l23 11 4 30',eq:'M132 114V8h-18m18 0-37 75m-8 0h16M126 86h13v24h-13'},
 cablerow:{head:[58,40],body:'M60 54l7 32h26l23 22M67 86l-9 24',arms:'M62 59l24 9 20-11',eq:'M27 90h49m-38 0v21m84-52V12h18v100M104 57l20-39'},
 row:{head:[64,28],body:'M65 42v39h29l11 29M65 81l-9 29',arms:'M65 46l19 15 21-9',eq:'M37 40v49h53m-40 0v21m78-84v84m-25-58h27M30 114h109'},
 fly:{head:[80,29],body:'M80 43v38m0 0-22 30m22-30 22 30',arms:'M78 48L59 64l17-12m6-4 20 16-17-12',eq:'M27 111V19h105v92M57 84h44M42 38l16 26m60-26-16 26'},
 reversefly:{head:[80,29],body:'M80 43v38m0 0-22 30m22-30 22 30',arms:'M78 48L40 54m42-6 38 6',eq:'M27 111V19h105v92M57 84h44M40 34v29m80-29v29'}
 };
 const families={
 press:{head:[67,27],body:'M67 41v39h28l16 30M67 80l-8 30',arms:'M67 46l20 14 25-15',eq:'M40 38v51h52M53 89v23M125 28v84M106 45h27M33 114h109'},
 bench:{head:[40,73],body:'M52 80h43l25 17 5 15M95 80l-2 31',arms:'M57 80V44m13 36V44',eq:'M30 90h83M40 90v25m61-25v25M35 40h77M42 29v22m62-22v22'},
 pulldown:{head:[78,40],body:'M78 54v33m0 0-22 25m22-25 24 25',arms:'M77 58L53 43 43 22m36 36 25-15 10-21',eq:'M24 115V10h112v105M38 20h82M58 92h40M78 10v10'},
 squat:{head:[71,30],body:'M72 44l8 34-30 14 25 22M80 78l30 14-16 22',arms:'M72 47L51 39m22 8 27-8',eq:'M27 38h100M35 27v22m9-22v22m65-22v22m9-22v22M25 119h111'},
 hinge:{head:[91,37],body:'M82 46L59 75l18 21-8 20M59 75l-14 21 8 20',arms:'M80 48l18 35m-28-25 9 25',eq:'M60 88h67M67 78v20m52-20v20M25 120h113'},
 hip:{head:[46,70],body:'M58 77l31-12 28 23-4 25M89 65l-5 31-19 17',arms:'M62 75l24 7',eq:'M22 79h43v24H22M27 103v12M53 103v12M70 61h47m-38-8v16m30-16v16M20 119h122'},
 overhead:{head:[80,38],body:'M80 52v32m0 0-21 28m21-28 22 28',arms:'M79 56L56 39V18m25 38 23-17V18',eq:'M47 13h18m30 0h18M54 7v12m52-12v12M60 91h40'},
 hipmachine:{head:[80,27],body:'M80 41v38m0 0-35 18-9 17m44-35 35 18 9 17',arms:'M79 47L59 68m22-21 20 21',eq:'M52 34v54h56V34M52 88v26m56-26v26M36 93h19m50 0h19M24 119h112'},
 lunge:{head:[78,22],body:'M78 36v40m0 0-28 13-17 24m45-37 26 23 22 13',arms:'M76 44L52 72m28-28 22 28',eq:'M45 68v16m-6-13v11m70-14v16m6-13v11M21 120h120'},
 carry:{head:[80,21],body:'M80 35v42m0 0-23 33m23-33 21 33',arms:'M78 42L55 77m26-35 24 35',eq:'M47 72v20m-7-17v14m72-17v20m7-17v14M33 118h94'},
 curlmachine:{head:[65,27],body:'M66 41v39h30l10 31M66 80l-9 31',arms:'M67 47l22 19 17-20',eq:'M41 38v51h48M54 89v25M82 55l34 12M98 40h20M33 118h104'}
 };
 let s=specs[id];
 if(!s&&id.startsWith('lib-')){
  const k=id.slice(4);
  if(/lat-|straight-arm|pullup|chinup|hanging-/.test(k))s=families.pulldown;
  else if(/row/.test(k))s=/barbell-row/.test(k)?families.hinge:specs.row;
  else if(/legcurl/.test(k))s=specs.legcurl;
  else if(/curl/.test(k))s=/machine|preacher/.test(k)?families.curlmachine:specs.curl;
  else if(/squat/.test(k))s=/split/.test(k)?families.lunge:families.squat;
  else if(/deadlift|rdl|swing|back-extension/.test(k))s=families.hinge;
  else if(/lunge|stepup/.test(k))s=families.lunge;
  else if(/hip-thrust|glute-bridge/.test(k))s=families.hip;
  else if(/hip-abduction|hip-adduction/.test(k))s=families.hipmachine;
  else if(/shoulder|arnold-press/.test(k))s=families.overhead;
  else if(/lateral|front-raise/.test(k))s=specs.lateral;
  else if(/rear-fly|facepull/.test(k))s=specs.reversefly;
  else if(/triceps|pushdown/.test(k))s=specs.triceps;
  else if(/bench|flat-|incline-bb|decline|skullcrusher/.test(k))s=families.bench;
  else if(/chest-press|converging/.test(k))s=families.press;
  else if(/chest-fly|cable-.*fly/.test(k))s=specs.fly;
  else if(/calf/.test(k))s=specs.calf;
  else if(/carry/.test(k))s=families.carry;
  else if(/bird-dog/.test(k))s=specs.deadbug;
  else if(/plank|abwheel/.test(k))s=specs.plank;
  else if(/crunch|legraise/.test(k))s=specs.crunch;
 }
 if(!s)return null;
 return `<svg viewBox="0 0 160 130" aria-hidden="true"><g stroke="#61705c" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${s.eq}"/></g><circle cx="${s.head[0]}" cy="${s.head[1]}" r="8" fill="#d8e7c4"/><g stroke="#d8e7c4" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${s.body}"/><path d="${s.arms}"/></g></svg>`;
}
