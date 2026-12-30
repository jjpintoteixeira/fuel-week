// App state, saved to localStorage. S is mutated in place, never reassigned, so every module sees the same object.
import {DAYS,PH,R} from './data.js';
import {dietOk} from './logic.js';

const KEY='fuelweek';
export const S={phase:'base',wt:68,types:[...PH.base[4]],plan:DAYS.map(()=>({})),saved:[],custom:[],checked:{},fil:'all',diet:[],dur:90,durs:[],str:[],fix:{},season:'',sex:'',age:30,ht:170,goal:'maintain',act:1.4,pset:0};
try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&x.plan)Object.assign(S,x)}catch(e){}

// The app can be open in more than one window on the same device (a browser tab and the home-screen app).
// `seen` is the save time of the data this window last read or wrote.
let seen=S.at||0;
const stored=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}};
// Take in what another window saved since. Returns true if S changed.
export function reload(){const x=stored();if(x&&x.plan&&(x.at||0)>seen){Object.assign(S,x);seen=x.at||0;return true}return false}
// Save. If another window saved in the meantime, keep its recipes and stars too, so nothing it added is lost.
export function sv(){
 const x=stored();
 if(x&&(x.at||0)>seen){
  const have=new Set(S.custom.map(r=>r.id));(x.custom||[]).forEach(r=>{if(r&&r.id&&!have.has(r.id))S.custom.push(r)});
  (x.saved||[]).forEach(id=>{if(!S.saved.includes(id))S.saved.push(id)});
 }
 S.at=Date.now();seen=S.at;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
}
// Recipes shipped with the site in recipes-shared.json (ids start with 's'). Read-only like the built-ins: "Edit a copy".
export const SHARED=[];
export const all=()=>R.concat(SHARED,S.custom);
export const rec=id=>all().find(r=>r.id===id);
export const ok=r=>dietOk(r,S.diet);
export const avail=()=>all().filter(ok);
