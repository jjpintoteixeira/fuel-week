// Pure functions: no DOM, no storage. Everything here is covered by tests/.
import {DAYS,SLOTS,SLN,DT,PH,DUR,MET,STR,fl} from './data.js';

// ---- targets
// Resting energy, Mifflin-St Jeor. Unspecified sex uses the midpoint of the two offsets.
export function bmr(p){
 const kg=+p.wt||68,h=+p.ht||170,a=+p.age||30;
 return 10*kg+6.25*h-5*a+(p.sex==='m'?5:p.sex==='f'?-161:-78);
}
// Planned run minutes for day i: the user's entry, else the race duration on race day, else the session default.
export function runMin(S,i){
 const dt=S.types[i];
 return(S.durs&&S.durs[i])||(dt==='race'?S.dur:DUR[dt])||0;
}
export const isStr=(S,i)=>!!(S.str&&S.str[i]);
// Protein in g/kg for day i: the phase value, raised on strength days and with the build-muscle goal.
export function protPerKg(S,i){
 const build=S.goal==='build',str=isStr(S,i);
 return Math.max(PH[S.phase][2],str?(build?STR.protBuild:STR.prot):(build?STR.protBuildRest:0));
}
// Daily target in grams and kcal. Carbs and protein come from g/kg; fat fills the remaining energy, with a floor.
export function target(S,i){
 const ph=PH[S.phase],kg=+S.wt||68,dt=S.types[i],str=isStr(S,i);
 const E=(bmr(S)*(+S.act||1.4)+MET[dt]*kg*runMin(S,i)/60+(str?STR.met*kg*STR.min/60:0))*({lose:.9,gain:1.08,build:1.05}[S.goal]||1);
 const c=DT[dt][1]*kg*(['load','race'].includes(dt)?1:ph[1])+(str?STR.carb*kg:0),p=protPerKg(S,i)*kg,f=Math.max(.8*kg,(E-4*c-4*p)/9);
 return{c,p,f,k:4*c+4*p+9*f};
}

// ---- fuelling
export function fuelCalc(dur,kg){
 const rate=dur<45?[0,0]:dur<75?[15,30]:dur<150?[30,60]:[60,90];
 const mid=(rate[0]+rate[1])/2,h=dur/60,tot=Math.round(mid*h);
 return{rate,tot,gels:Math.ceil(tot/25),gap:mid?Math.round(25/mid*60):0,
  fl:dur<45?'water as thirsty':Math.round(40*h)*10+'–'+Math.round(80*h)*10+' ml',
  na:dur<60?'not needed':Math.round(30*h)*10+'–'+Math.round(60*h)*10+' mg',
  pre:Math.round((dur>=60?2:1)*kg),post:[Math.round(kg),Math.round(1.2*kg)],pro:Math.round(.3*kg)};
}

// ---- meal plan
export const servingsFor=(kcal,recipeK)=>Math.min(2,Math.max(.5,Math.round(kcal/recipeK*2)/2));
export function dayTotals(day,rec){
 let c=0,p=0,f=0,k=0;
 SLOTS.forEach(([s])=>{const e=day[s];if(!e)return;const r=rec(e.id);if(!r)return;c+=r.c*e.sv;p+=r.p*e.sv;f+=r.f*e.sv;k+=r.k*e.sv});
 return{c,p,f,k};
}
// Build a 7-day plan from the eligible recipes. rng is injectable so tests are repeatable.
export function genPlan(S,recipes,rng=Math.random){
 const used={};
 return DAYS.map((_,i)=>{
  // Score: distance from the day's carb share, plus a penalty for recipes below its protein share
  // (much stronger on strength days, so meals there lean towards muscle repair), a penalty for going far above it
  // (very high protein crowds out carbs and fat), repeats and a little jitter.
  const t=target(S,i),share=t.c*4/t.k,pshare=t.p*4/t.k,pw=isStr(S,i)?1.5:.5,day={};
  SLOTS.forEach(([k,,fr])=>{
   if(k==='f')return; // run fuel is never auto-filled
   // A fixed meal (same recipe every weekday, or every weekend day) wins when it is still eligible.
   const fid=fixedId(S,i,k),fx=fid&&recipes.find(r=>r.id===fid&&r.t.includes(k)&&r.k>0);
   if(fx){used[fx.id]=(used[fx.id]||0)+1;day[k]={id:fx.id,sv:servingsFor(t.k*fr,fx.k)};return}
   // In season first; if the season leaves a slot with nothing, use every eligible recipe.
   const elig=recipes.filter(r=>r.t.includes(k)&&r.k>0),ins=elig.filter(r=>seasonOk(r,S.season));
   const pool=(ins.length?ins:elig).map(r=>({r,s:Math.abs(r.c*4/r.k-share)+pw*Math.max(0,pshare-r.p*4/r.k)+Math.max(0,r.p*4/r.k-pshare*1.4)+(used[r.id]||0)*.08+rng()*.04})).sort((a,b)=>a.s-b.s);
   if(!pool.length)return;
   const r=pool[0].r;used[r.id]=(used[r.id]||0)+1;
   day[k]={id:r.id,sv:servingsFor(t.k*fr,r.k)};
  });
  return day;
 });
}
// Fixed meal for day i (0 Mon .. 6 Sun) and slot k: S.fix[k].wd on Mon-Fri, S.fix[k].we on Sat-Sun.
export const fixedId=(S,i,k)=>{const x=S.fix&&S.fix[k];return x?(i<5?x.wd:x.we)||'':''};
export const dietOk=(r,diet)=>diet.every(x=>fl(r).includes(x));
// Season: '' (any), 's' summer or 'w' winter. A recipe tagged for the other season is left out; untagged means all year.
export const seasonOk=(r,season)=>!season||!r.se||r.se===season;

// ---- grocery list
// Sum ingredient amounts x servings across the plan, keyed by name|unit.
export function groceryTotals(plan,rec){
 const m={};
 plan.forEach(day=>SLOTS.forEach(([k])=>{const e=day[k];if(!e)return;const r=rec(e.id);if(!r)return;
  r.ing.forEach(([n,q,u,a])=>{const key=n+'|'+u;(m[key]=m[key]||{n,u,a,q:0}).q+=q*e.sv})}));
 return m;
}
export function fmtQty(q,u){
 q=Math.round(q*10)/10;
 if(u==='g'&&q>=1000)return(q/1000).toFixed(2)+' kg';
 if(u==='ml'&&q>=1000)return(q/1000).toFixed(2)+' L';
 if(u==='')return String(Math.ceil(q));
 return q+' '+u;
}

// ---- ingredients
const VULGAR={'½':.5,'¼':.25,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125};
const UNIT_RE='kilograms?|kgs?|grams?|g|millilit(?:re|er)s?|ml|lit(?:re|er)s?|l|tablespoons?|tbsps?|teaspoons?|tsps?|cups?|pinch(?:es)?|slices?|tins?|cans?';
const ING_RE=new RegExp(`^(\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d*\\.?\\d+)\\s*(${UNIT_RE})?\\.?\\s+(?:of\\s+)?(.+)$`,'i');
function normUnit(u){
 u=(u||'').toLowerCase();
 if(/^(kilograms?|kgs?)$/.test(u))return['g',1000];
 if(/^(grams?|g)$/.test(u))return['g',1];
 if(/^(lit(re|er)s?|l)$/.test(u))return['ml',1000];
 if(/^(millilit(re|er)s?|ml)$/.test(u))return['ml',1];
 if(/^(tablespoons?|tbsps?)$/.test(u))return['tbsp',1];
 if(/^(teaspoons?|tsps?)$/.test(u))return['tsp',1];
 if(/^cups?$/.test(u))return['cup',1];
 if(/^pinch/.test(u))return['pinch',1];
 if(/^slices?$/.test(u))return['slices',1];
 if(/^(tins?|cans?)$/.test(u))return['tin',1];
 return['',1];
}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// Parse one ingredient line: "80 g halloumi", "1 1/2 cups flour", "½ avocado", or "name, amount, unit, aisle".
export function parseIng(l){
 l=String(l).trim();if(!l)return null;
 const c=l.split(',').map(x=>x.trim());
 if(c.length>=2&&/^[\d./\s]+$/.test(c[1])&&parseFloat(c[1]))return[c[0],parseFloat(c[1]),c[2]||'',c[3]||'Other'];
 // "1½" -> "1 1/2"-style value; "½" alone -> ".5"
 l=l.replace(/^(\d+)?\s*([½¼¾⅓⅔⅛])/,(_,w,v)=>String((+w||0)+VULGAR[v]));
 const m=l.match(ING_RE);
 if(!m)return[cap(l),1,'','Other'];
 const q=m[1].trim().split(/\s+/).reduce((a,x)=>a+(x.includes('/')?x.split('/')[0]/x.split('/')[1]:+x),0);
 const[u,mult]=normUnit(m[2]);
 const name=m[3].replace(/\(.*?\)/g,'').trim();
 return[cap(name),Math.round(q*mult*100)/100,u,'Other'];
}

// ---- import
// Convert one recipe object from the import prompt into the app's recipe shape (amounts per serving).
export const toR=x=>({n:x.name,t:SLN[x.meal]?x.meal:'l',k:Math.round(x.kcal)||'',c:Math.round(x.carbs)||'',p:Math.round(x.protein)||'',f:Math.round(x.fat)||'',
 d:String(x.diet||'').replace(/[^vgfd]/g,''),
 ing:(x.ingredients||[]).map(a=>{const q=parseFloat(a[1]),v=Math.max(1,+x.servings||1);return[a[0],isFinite(q)?Math.round(q/v*100)/100:1,a[2]||'',a[3]||'Other']}),
 st:x.steps||[]});

// ---- weeks
// State fields that belong to one week. "This week" lives on S itself; a planned next week lives in S.nx.
export const WEEK_KEYS=['phase','types','durs','str','plan','checked'];
const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
export const mondayOf=(d=new Date())=>iso(new Date(d.getFullYear(),d.getMonth(),d.getDate()-(d.getDay()+6)%7));
export const addDays=(s,n)=>{const[y,m,d]=s.split('-').map(Number);return iso(new Date(y,m-1,d+n))};
// When a new week has started: a planned next week becomes this week; with none, this week's plan carries on
// (sessions and meals as they were) with the grocery ticks cleared. Returns true if S changed.
export function rollWeek(S,today=new Date()){
 const now=mondayOf(today);
 if(!S.wk){S.wk=now;return true}
 if(S.wk>=now)return false;
 const nx=S.nx;
 if(nx)WEEK_KEYS.forEach(k=>{if(nx[k]!==undefined)S[k]=nx[k]});else S.checked={};
 S.nx=null;S.wk=now;
 return true;
}
