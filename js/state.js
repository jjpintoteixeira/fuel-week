// App state, saved to localStorage. S is mutated in place, never reassigned, so every module sees the same object.
import {DAYS,PH,R} from './data.js';
import {dietOk} from './logic.js';

const KEY='fuelweek';
export const S={phase:'base',wt:68,types:[...PH.base[4]],plan:DAYS.map(()=>({})),saved:[],custom:[],checked:{},fil:'all',diet:[],dur:90,durs:[],str:[],fix:{},season:'',sex:'',age:30,ht:170,goal:'maintain',act:1.4,pset:0};
try{const x=JSON.parse(localStorage.getItem(KEY)||'null');if(x&&x.plan)Object.assign(S,x)}catch(e){}

export function sv(){S.at=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
// Recipes shipped with the site in recipes-shared.json (ids start with 's'). Read-only like the built-ins: "Edit a copy".
export const SHARED=[];
export const all=()=>R.concat(SHARED,S.custom);
export const rec=id=>all().find(r=>r.id===id);
export const ok=r=>dietOk(r,S.diet);
export const avail=()=>all().filter(ok);
