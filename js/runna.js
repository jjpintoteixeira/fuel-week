// Runna week import from screenshots, without AI: image preparation for OCR, and parsing of the OCR'd text.
// Everything here is pure (no DOM), so the same code runs in the browser and in the tests.

// ---- image preparation
// Greyscale, make the text dark on a light background (Runna's dark theme is inverted), stretch the contrast,
// and enlarge by `scale` with bilinear sampling. In: RGBA bytes. Out: {data,w,h} RGBA bytes.
export function prepareImage(rgba,w,h,scale=2){
 const n=w*h,g=new Float32Array(n);let sum=0;
 for(let i=0;i<n;i++){const v=.299*rgba[i*4]+.587*rgba[i*4+1]+.114*rgba[i*4+2];g[i]=v;sum+=v}
 const invert=sum/n<128;
 // contrast stretch between the 2nd and 98th percentiles
 const hist=new Uint32Array(256);for(let i=0;i<n;i++)hist[g[i]|0]++;
 let lo=0,hi=255,acc=0;for(let v=0;v<256;v++){acc+=hist[v];if(acc>=n*.02){lo=v;break}}
 acc=0;for(let v=255;v>=0;v--){acc+=hist[v];if(acc>=n*.02){hi=v;break}}
 const span=Math.max(1,hi-lo);
 for(let i=0;i<n;i++){let v=(g[i]-lo)/span*255;v=v<0?0:v>255?255:v;g[i]=invert?255-v:v}
 const W=Math.round(w*scale),H=Math.round(h*scale),out=new Uint8ClampedArray(W*H*4);
 for(let y=0;y<H;y++){
  const sy=Math.min(h-1,(y+.5)/scale-.5),y0=Math.max(0,Math.floor(sy)),y1=Math.min(h-1,y0+1),fy=Math.max(0,sy-y0);
  for(let x=0;x<W;x++){
   const sx=Math.min(w-1,(x+.5)/scale-.5),x0=Math.max(0,Math.floor(sx)),x1=Math.min(w-1,x0+1),fx=Math.max(0,sx-x0);
   const v=(g[y0*w+x0]*(1-fx)+g[y0*w+x1]*fx)*(1-fy)+(g[y1*w+x0]*(1-fx)+g[y1*w+x1]*fx)*fy;
   const o=(y*W+x)*4;out[o]=out[o+1]=out[o+2]=v;out[o+3]=255;
  }
 }
 return{data:out,w:W,h:H};
}

// ---- OCR layout
// Runna's calendar: day names in a narrow left column, then up to two session cards per row.
// Each pass is OCR'd separately (Tesseract sparse-text mode) over a vertical band that skips the phone's status and nav bars.
export const PASSES=[
 {name:'head',x0:0,x1:.5},   // week headers such as "Jan 4 - Jan 10"
 {name:'day',x0:0,x1:.16},   // MON / 28
 {name:'card',x0:.17,x1:.63},
 {name:'card2',x0:.63,x1:1},
];
export const BAND={y0:.08,y1:.88};
// Enlarge so text reaches about the size OCR handles best: 2x for a 720 px wide screenshot, less for larger ones.
export const scaleFor=w=>Math.min(2,Math.max(1,1440/w));

// Flatten a Tesseract result (blocks output) into lines in original-image coordinates.
export function ocrLines(data,pass,scale){
 const out=[];
 for(const b of data.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[]){
  const t=l.text.trim();if(t)out.push({t,x:l.bbox.x0/scale,y:l.bbox.y0/scale,y1:l.bbox.y1/scale,pass,c:l.confidence});
 }
 return out;
}

// ---- parsing
const DAYN=['MON','TUE','WED','THU','FRI','SAT','SUN'];
const MONTHS='jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const HEAD_RE=new RegExp(`\\b(${MONTHS})[a-z]*\\.?\\s*(\\d{1,2})\\s*[-–]\\s*(${MONTHS})[a-z]*\\.?\\s*(\\d{1,2})`,'i');
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1).toLowerCase();
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.floor(s.length/2)]:0};

// Session type from a card's text. Returns null for non-running sessions (strength, mobility, cross-training).
export function classify(text){
 const t=' '+text.toLowerCase()+' ';
 const hasDist=/\d\s*(km|k|mi|miles?)\b/.test(t);
 const run=hasDist||/\brun|jog|interval|tempo|threshold|hill|repeat|fartlek|progression|time trial|strides|track|race|parkrun|marathon/.test(t);
 if(!run)return null;
 if(/\brace\b(?!\s*pace)|marathon|parkrun|race day/.test(t)&&!/time trial/.test(t))return'race';
 if(/\blong\b/.test(t))return'long';
 if(/interval|tempo|threshold|hill|repeat|fartlek|progression|time trial|speed|track|pace|strides|vo2|pyramid|ladder|cruise|sprint|reps\b/.test(t))return'quality';
 return'easy';
}
// Minutes from a time like "39m 33s", "1h 05m", "45 min", or a range "25m - 35m" (midpoint).
export function parseDuration(text){
 const t=text.toLowerCase();
 const range=t.match(/(\d+)\s*m(?:in)?\s*[-–]\s*(\d+)\s*m(?:in)?\b/);
 if(range)return(+range[1]+ +range[2])/2;
 const h=t.match(/(\d+)\s*h(?:r|our)?s?\b/),m=t.match(/(\d+)\s*m(?:in)?s?\b(?!i)/),s=t.match(/(\d+)\s*s(?:ec)?\b/);
 if(!h&&!m)return 0;
 return(h?+h[1]*60:0)+(m?+m[1]:0)+(s?+s[1]/60:0);
}
// Distance in km from "7.5km", "5 km", "3 mi". Ignores "km" with no number in front.
export function parseKm(text){
 const m=text.toLowerCase().replace(/,/g,'.').match(/(\d+(?:\.\d+)?)\s*(km|k\b|mi\b|miles?)/);
 if(!m)return 0;
 return+m[1]*(m[2].startsWith('mi')?1.609:1);
}

const RANK={rest:0,easy:1,quality:2,long:3,race:4};
// Gym sessions that count as strength days (mobility and stretching do not).
export const STRENGTH=/strength|gym|weights?\b|lifting|resistance|plyo|circuit/i;

// Turn OCR lines from one or more screenshots (in order) into weeks of sessions.
// images: [{lines:[{t,x,y,y1,pass}]}], opts.pace: easy pace in min/km (else learned from completed runs, else 6.5).
export function parseRunna(images,opts={}){
 const weeks=[];let cur=null,lastIdx=-1;const paces=[];
 const newWeek=label=>{cur={label:label||'',days:Array(7).fill(null)};weeks.push(cur);lastIdx=-1};
 for(const img of images){
  const L=img.lines;
  // day markers
  let marks=L.filter(l=>l.pass==='day').map(l=>{const m=l.t.toUpperCase().match(/\b(MON|TUE|WED|THU|FRI|SAT|SUN)\b/);return m&&{i:DAYN.indexOf(m[1]),y:l.y}}).filter(Boolean).sort((a,b)=>a.y-b.y);
  if(!marks.length)continue;
  // row height from consecutive markers within a week; fill in day names OCR missed
  const gaps=[];for(let k=1;k<marks.length;k++){const di=marks[k].i-marks[k-1].i;if(di>0)gaps.push((marks[k].y-marks[k-1].y)/di)}
  const rowH=median(gaps)||130;
  const filled=[];
  marks.forEach((m,k)=>{const p=marks[k-1];if(p&&m.i-p.i>1&&Math.abs((m.y-p.y)/(m.i-p.i)-rowH)<rowH*.2)for(let i=p.i+1;i<m.i;i++)filled.push({i,y:p.y+(i-p.i)*rowH});filled.push(m)});
  marks=filled;
  // week headers ("Dec 28 - Jan 3") and "Total:" lines mark the start of a week
  const heads=L.filter(l=>l.pass==='head'||l.pass==='day').map(l=>{const m=l.t.match(HEAD_RE);return m?{y:l.y,label:`${cap(m[1])} ${m[2]} – ${cap(m[3])} ${m[4]}`}:/^total\b/i.test(l.t)?{y:l.y,label:''}:null}).filter(Boolean).sort((a,b)=>a.y-b.y);
  const cards=L.filter(l=>l.pass==='card'||l.pass==='card2');
  let prevBot=-Infinity;
  for(const m of marks){
   const top=m.y-.3*rowH,bot=m.y+.7*rowH;
   // did a week start between the previous row and this one?
   const hs=heads.filter(h=>h.y<top&&h.y>=Math.max(prevBot,top-rowH*1.6));
   prevBot=bot;
   const label=(hs.find(h=>h.label)||{}).label;
   if(!cur||(hs.length&&(!label||label!==cur.label))||m.i<=lastIdx){
    if(!(cur&&label&&label===cur.label))newWeek(label);
    else lastIdx=-1;
   }
   if(label&&!cur.label)cur.label=label;
   // cards in this row, one per column
   const sess=[];
   for(const pass of['card','card2']){
    const ls=cards.filter(l=>l.pass===pass&&l.y>=top&&l.y<bot&&!/^\W*\+?\s*add\W*$/i.test(l.t)).sort((a,b)=>a.y-b.y);
    if(!ls.length)continue;
    const title=ls[0].t.replace(/^[^A-Za-z0-9]+/,'').replace(/^\d\s+(?=[A-Z])/,''),sub=ls.slice(1).map(l=>l.t).join(' ');
    const type=classify(title+' '+sub);
    const km=parseKm(sub)||parseKm(title),dur=type?parseDuration(sub):0;
    if(type&&km&&dur)paces.push(dur/km);
    sess.push({title,type,km,dur});
   }
   const old=cur.days[m.i];
   if(!old||(!old.title&&sess.length))cur.days[m.i]={sess,title:sess.map(s=>s.title).join(' + ')};
   lastIdx=m.i;
  }
 }
 const learned=paces.length?Math.round(median(paces)*10)/10:0;
 const pace=+opts.pace||learned||6.5;
 const out=weeks.map((w,wi)=>({label:w.label||`Week ${wi+1}`,days:w.days.map(d=>{
  if(!d)return{type:'rest',min:0,note:'not in screenshots',seen:false,km:0,est:false,str:false};
  const runs=d.sess.filter(s=>s.type),str=d.sess.some(s=>!s.type&&STRENGTH.test(s.title));
  if(!runs.length)return{type:'rest',min:0,note:d.title,seen:true,km:0,est:false,str};
  const type=runs.reduce((a,s)=>RANK[s.type]>RANK[a]?s.type:a,'easy');
  let min=0,est=false,km=0;
  runs.forEach(s=>{km+=s.km;if(s.dur)min+=s.dur;else if(s.km){min+=s.km*pace*(s.type==='quality'?.92:1);est=true}});
  return{type,min:Math.round(min),note:d.title,seen:true,km:Math.round(km*10)/10,est,str};
 })})).filter(w=>w.days.some(d=>d.seen));
 return{weeks:out,pace,learned};
}

// Recalculate estimated minutes for a new pace (used by the review screen).
export const estMinutes=(day,pace)=>Math.round(day.km*pace*(day.type==='quality'?.92:1));

// Start date of a week label such as "Dec 28 – Jan 3", in the year that puts it nearest to `today`.
export function weekStart(label,today=new Date()){
 const m=String(label).match(new RegExp(`^(${MONTHS})[a-z]*\\s+(\\d{1,2})`,'i'));
 if(!m)return null;
 const mo=MONTHS.split('|').indexOf(m[1].toLowerCase());
 let best=null;
 for(const y of[today.getFullYear()-1,today.getFullYear(),today.getFullYear()+1]){
  const d=new Date(y,mo,+m[2]);if(!best||Math.abs(d-today)<Math.abs(best-today))best=d;
 }
 return best;
}
// Index of the week to show first: the one containing today, else the next one, else the first.
export function pickWeek(weeks,today=new Date()){
 const t=new Date(today.getFullYear(),today.getMonth(),today.getDate());
 const starts=weeks.map(w=>weekStart(w.label,t));
 let i=starts.findIndex(s=>s&&s<=t&&t<new Date(s.getFullYear(),s.getMonth(),s.getDate()+7));
 if(i<0)i=starts.findIndex(s=>s&&s>t);
 return i<0?0:i;
}
