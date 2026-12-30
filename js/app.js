// UI: renders every tab from state S and handles events by delegation (data-* attributes).
import {DAYS,SLOTS,SLN,DT,PH,DL,STR,fl} from './data.js';
import {isStr,protPerKg,bmr,runMin,target,fuelCalc,servingsFor,dayTotals,genPlan,groceryTotals,fmtQty,parseIng,toR,WEEK_KEYS,mondayOf,addDays,rollWeek} from './logic.js';
import {S,sv,reload,all,rec,ok,avail,SHARED} from './state.js';
import * as ai from './ai.js';
import {isPdf,loadPdfJs,renderPages,pageText} from './pdf.js';
import {IMPORT_PROMPT} from './prompts.js';
import {calcNutrition} from './nutrition.js';
import {parseRunna,pickWeek,estMinutes} from './runna.js';
import {ocrScreenshots} from './ocr.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const tgt=i=>target(S,i);
// ---- weeks: the Week plan and Grocery list show this week or next week. W reads and writes the shown week's
// fields (WEEK_KEYS) and passes everything else through to S. Today and Profile always use this week (S).
let view='this';
const W=new Proxy(S,{get:(o,k)=>view==='next'&&S.nx&&WEEK_KEYS.includes(k)?S.nx[k]:o[k],set:(o,k,v)=>{(view==='next'&&S.nx&&WEEK_KEYS.includes(k)?S.nx:o)[k]=v;return true}});
const tgtW=i=>target(W,i);
// First visit to next week: same training days as this week, fresh meals.
function ensureNext(){
 if(S.nx)return;
 S.nx={phase:S.phase,types:[...S.types],durs:[...(S.durs||[])],str:[...(S.str||[])],plan:[],checked:{}};
 S.nx.plan=genPlan({...S,...S.nx},avail());
}
const wkStart=()=>addDays(S.wk||mondayOf(),view==='next'?7:0);
const dDate=(i,o)=>{const[y,m,d]=addDays(wkStart(),i).split('-').map(Number);return new Date(y,m-1,d).toLocaleDateString('en-GB',o||{day:'numeric',month:'short'})};
const wkRange=()=>`${dDate(0)} – ${dDate(6)}`;
function wkBar(){
 const lab=(v,l)=>{const was=view;view=v;const r=wkRange();view=was;return`<button class="chip" data-wv="${v}" aria-pressed="${view===v}">${l} · ${r}</button>`};
 return lab('this','This week')+lab('next','Next week');
}
// Copy text. navigator.clipboard only exists on secure pages (https or localhost), so fall back to a hidden textarea.
async function copyText(text){
 if(navigator.clipboard&&window.isSecureContext){try{await navigator.clipboard.writeText(text);return true}catch(e){}}
 const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';
 ($('#dlg').open?$('#dlg'):document.body).appendChild(ta);ta.select();ta.setSelectionRange(0,text.length);
 let ok=false;try{ok=document.execCommand('copy')}catch(e){}
 ta.remove();return ok;
}
const SEA={'':'Any season',s:'Summer',w:'Winter'};
const mt=r=>[...r.t].map(x=>SLN[x]||'').join(' / ');
const macT=r=>r.k>0?`${r.k} kcal · ${r.c}C / ${r.p}P / ${r.f}F g per serving`:'Nutrition not calculated yet';
const mbar=r=>{const t=r.c*4+r.p*4+r.f*9;return t>0?`<div class="bar" style="margin-top:4px"><i style="width:${r.c*4/t*100}%;background:var(--c)"></i><i style="width:${r.p*4/t*100}%;background:var(--p)"></i><i style="width:${r.f*9/t*100}%;background:var(--f)"></i></div>`:''};

// ---- generate
function gen(){W.plan=genPlan(W,avail());sv();draw()}
// Replace only the out-of-season meals in both weeks (fixed meals and run fuel stay), each with the planner's in-season pick.
function swapSeason(){
 const fixd=(i,k)=>{const f=S.fix&&S.fix[k];return f&&(i<5?f.wd:f.we)};
 const redo=(plan,fresh)=>plan.forEach((day,i)=>SLOTS.forEach(([k])=>{const e=day[k],r=e&&rec(e.id);if(k==='f'||!r||!r.se||r.se===S.season||e.m||fixd(i,k)===e.id)return;if(fresh[i][k])day[k]=fresh[i][k]}));
 redo(S.plan,genPlan(S,avail()));if(S.nx)redo(S.nx.plan,genPlan({...S,...S.nx},avail()));
 sv();draw();$('#searp').textContent='Done';
}
// Diet settings apply to both weeks: only meals that no longer fit are replaced, with the planner's pick.
function genBoth(){
 const redo=(plan,fresh)=>plan.forEach((day,i)=>SLOTS.forEach(([k])=>{const e=day[k],r=e&&rec(e.id);if(!r||ok(r))return;if(fresh[i][k]&&k!=='f')day[k]=fresh[i][k];else delete day[k]}));
 redo(S.plan,genPlan(S,avail()));if(S.nx)redo(S.nx.plan,genPlan({...S,...S.nx},avail()));
 sv();draw();
}

// ---- week plan
function draw(){
 $('#phase').innerHTML=Object.entries(PH).map(([k,v])=>`<option value="${k}"${k===W.phase?' selected':''}>${v[0]}</option>`).join('');
 $('#wkv').innerHTML=wkBar();
 drawProfile();$('#phnote').textContent=PH[W.phase][5];
 $('#sea').innerHTML=Object.entries(SEA).map(([k,l])=>`<button class="chip" data-se="${k}" aria-pressed="${(S.season||'')===k}">${l}</button>`).join('');
 $('#seanote').innerHTML=(S.season?`The planner leaves out ${S.season==='s'?'winter':'summer'} recipes (${S.season==='s'?'soups, stews, curries, bakes, porridge':'salads, smoothies, overnight oats, cold bowls'}). All-year recipes are always used, and you can still pick any recipe yourself.`:'Every recipe can be picked, whatever the season. Choose Summer or Winter to keep meals in season.')+` Your current plans are not changed: the season is used the next time meals are generated.${S.season?` <br><button class="btn g s" id="searp" style="margin-top:6px">Swap out-of-season meals now</button>`:''}`;
 const pf=[S.season?SEA[S.season]+' recipes':'',...S.diet.map(x=>DL[x])].filter(Boolean);
 $('#prefs').innerHTML=(pf.length?`<b>${pf.join(' · ')}</b>`:'Any season, no dietary filters')+' · <a data-goto="prof">change in Settings</a>';
 $('#dfl').innerHTML=Object.entries(DL).map(([k,l])=>`<button class="chip" data-d="${k}" aria-pressed="${S.diet.includes(k)}">${l}</button>`).join('');
 $('#days').innerHTML=DAYS.map((d,i)=>{
  const t=tgtW(i),a=dayTotals(W.plan[i],rec),tot=a.c*4+a.p*4+a.f*9||1;
  return`<div class="day"><div class="dh"><b>${d.slice(0,3)} <small style="font-weight:400;color:var(--mut)">${dDate(i)}</small></b>
   <select data-dt="${i}" aria-label="${d} session">${Object.entries(DT).map(([k,v])=>`<option value="${k}"${W.types[i]===k?' selected':''}>${v[0]}</option>`).join('')}</select>
   <label class="tg" style="flex-direction:row;align-items:center;gap:4px">Run <input type="number" data-du="${i}" value="${W.durs[i]||''}" placeholder="${runMin({...W,durs:[]},i)}" style="width:58px;padding:4px" aria-label="${d} run minutes"> min</label><label class="tg" style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-str="${i}"${isStr(W,i)?' checked':''} style="width:18px;height:18px;accent-color:var(--p)" aria-label="${d} strength session"> Strength</label><span class="tg">Target ${Math.round(t.k)} kcal<br>${Math.round(t.c)}C / ${Math.round(t.p)}P / ${Math.round(t.f)}F g</span></div>
   <div><div class="slots">${SLOTS.map(([k,l])=>{const e=W.plan[i][k]||{};return`<div class="slot"><span>${l}</span>
     <select data-sl="${i}|${k}" aria-label="${d} ${l}"><option value="">– empty –</option>${all().filter(r=>r.t.includes(k)&&(r.id===e.id||ok(r))).map(r=>`<option value="${r.id}"${e.id===r.id?' selected':''}>${esc(r.n)}</option>`).join('')}</select>
     ${e.id?`<div style="display:flex;gap:6px;align-items:center;font-size:12px"><button class="btn g s" data-sv="${i}|${k}|-.5" aria-label="Fewer servings">−</button>${e.sv}× <button class="btn g s" data-sv="${i}|${k}|.5" aria-label="More servings">+</button><a data-open="${e.id}">Method</a></div>`:''}</div>`}).join('')}</div>
   <div style="margin-top:8px"><div class="bar"><i style="width:${a.c*4/tot*100}%;background:var(--c)"></i><i style="width:${a.p*4/tot*100}%;background:var(--p)"></i><i style="width:${a.f*9/tot*100}%;background:var(--f)"></i></div>
   <span class="tg">Planned ${Math.round(a.k)} kcal · ${Math.round(a.c)}C / ${Math.round(a.p)}P / ${Math.round(a.f)}F g</span></div></div></div>`}).join('');
 drawFixed();drawShop();drawLib();drawToday();drawFuel();
}
// ---- fixed meals: one recipe per slot for weekdays and one for the weekend
function drawFixed(){
 const w=$('#fixw');if(!w)return;
 const sel=(k,part)=>{const cur=(S.fix&&S.fix[k]&&S.fix[k][part])||'',list=all().filter(r=>r.t.includes(k)&&r.k>0&&(ok(r)||r.id===cur)).sort((a,b)=>a.n.localeCompare(b.n));
  return`<select data-fx="${k}|${part}" aria-label="${SLN[k]} ${part==='wd'?'weekdays':'weekend'}"><option value="">Auto</option>${list.map(r=>`<option value="${r.id}"${r.id===cur?' selected':''}>${esc(r.n)}</option>`).join('')}</select>`};
 w.innerHTML=SLOTS.filter(([k])=>k!=='f').map(([k,l])=>`<div class="row" style="margin:6px 0;align-items:end"><b style="width:80px">${l}</b><label>Weekdays${sel(k,'wd')}</label><label>Weekend${sel(k,'we')}</label></div>`).join('');
 const n=SLOTS.filter(([k])=>S.fix&&S.fix[k]&&(S.fix[k].wd||S.fix[k].we)).map(([,l])=>l);
 $('#fixs').textContent=n.length?'· '+n.join(', '):'· none';
}
// Apply a fixed-meal change to the days it covers, leaving the rest of the plan alone.
function setFixed(k,part,id){
 S.fix=S.fix||{};S.fix[k]={...(S.fix[k]||{}),[part]:id};
 const fresh=genPlan(W,avail());
 DAYS.forEach((_,i)=>{if((i<5)===(part==='wd')){if(fresh[i][k])W.plan[i][k]=fresh[i][k];else delete W.plan[i][k]}});
 sv();draw();
}

// Re-pick day i after its target changes. Meals the user chose or resized themselves (m:1) and run fuel stay;
// the planner's own picks are chosen again for the new target.
function repick(i){
 const fresh=genPlan(W,avail())[i],day=W.plan[i];
 SLOTS.forEach(([k])=>{if(k==='f'||(day[k]&&day[k].m))return;if(fresh[k])day[k]=fresh[k];else delete day[k]});
}

// ---- grocery
let groceryText='';
function drawShop(){
 const items=Object.entries(groceryTotals(W.plan,rec));
 if(!items.length){$('#shop').innerHTML=`<div class="tab" style="margin-bottom:10px">${wkBar()}</div>`+'<div class="card"><h2>No groceries yet</h2><p>Generate a week or choose meals in the Week plan tab and the list builds itself.</p></div>';groceryText='';return}
 const by={};items.forEach(([key,v])=>(by[v.a]=by[v.a]||[]).push([key,v]));
 $('#shop').innerHTML=`<div class="tab" style="margin-bottom:10px">${wkBar()}</div><div class="row" style="justify-content:space-between"><h2>${view==='next'?'Next':'This'} week’s groceries <small style="font-weight:400;color:var(--mut)">${wkRange()}</small></h2><div><button class="btn g s" id="cpy">Copy list</button> <button class="btn g s" id="rst">Uncheck all</button></div></div>`+
 Object.keys(by).sort().map(a=>`<div class="aisle card"><h3>${esc(a)}</h3>${by[a].sort((x,y)=>x[1].n.localeCompare(y[1].n)).map(([key,v])=>`<label class="gi${W.checked[key]?' d':''}" style="flex-direction:row;color:var(--ink);font-size:15px"><input type="checkbox" data-ck="${esc(key)}"${W.checked[key]?' checked':''}><span>${esc(v.n)}</span><em>${fmtQty(v.q,v.u)}</em></label>`).join('')}</div>`).join('');
 groceryText=Object.keys(by).sort().map(a=>a+'\n'+by[a].map(([,v])=>'- '+v.n+': '+fmtQty(v.q,v.u)).join('\n')).join('\n\n');
}

// ---- library
let stopFlag=false;
function card(r){const saved=S.saved.includes(r.id);return`<div class="card rc" data-open="${r.id}"><div style="display:flex;justify-content:space-between;align-items:start"><span class="mac">${mt(r)}${r.id.startsWith('c')?' · yours':r.id.startsWith('s')?' · shared':''}${r.se?' · '+SEA[r.se]:''}${fl(r)?' · '+[...fl(r)].map(x=>DL[x]).join(', '):''}</span><button class="star" data-star="${r.id}" aria-label="${saved?'Remove from':'Save to'} library" aria-pressed="${saved}">${saved?'★':'☆'}</button></div><h3>${esc(r.n)}</h3><span class="mac">${macT(r)}</span>${mbar(r)}</div>`}
function drawLib(){
 const f=[['all','All'],['saved','Saved'],['mine',`Yours (${S.custom.length})`],...(SHARED.length?[['shared',`Shared (${SHARED.length})`]]:[]),['b','Breakfast'],['l','Lunch'],['d','Dinner'],['s','Snacks'],['f','Run fuel'],['ss','Summer'],['sw','Winter']];
 if(S.fil==='shared'&&!SHARED.length)S.fil='all';
 $('#lf').innerHTML=f.map(([k,l])=>`<button class="chip" data-f="${k}" aria-pressed="${S.fil===k}">${l}</button>`).join('');
 const no=S.custom.filter(r=>!(r.k>0)),names=[...new Set(no.flatMap(r=>r.miss||[]))];
 const hid=S.custom.filter(r=>!ok(r)).length;
 $('#cst').innerHTML=(hid?`${hid} of your recipes ${hid>1?'are':'is'} hidden by your dietary needs (${S.diet.map(x=>DL[x]).join(', ')}). <a data-goto="prof">Change in Settings</a>. `:'')+(no.length?`${no.length} of your recipes ${no.length>1?'have':'has'} no nutrition yet.${names.length?` Not in the nutrition table: <b>${names.map(esc).join(', ')}</b>.`:''} Edit a recipe to type its nutrition yourself${names.length?', or ask Claude to add '+(names.length>1?'these foods':'this food')+' to the table':''}.`:'');
 let list=all().filter(ok);if(S.fil==='saved')list=list.filter(r=>S.saved.includes(r.id));else if(S.fil==='shared')list=list.filter(r=>SHARED.includes(r));else if(S.fil==='mine')list=list.filter(r=>S.custom.includes(r));else if(S.fil==='ss'||S.fil==='sw')list=list.filter(r=>r.se===S.fil[1]);else if(S.fil!=='all')list=list.filter(r=>r.t.includes(S.fil));
 const q=($('#rq').value||'').toLowerCase().trim().split(/\s+/).filter(Boolean);
 if(q.length)list=list.filter(r=>{const h=(r.n+' '+(r.ing||[]).map(a=>a[0]).join(' ')).toLowerCase();return q.every(w=>h.includes(w))});
 $('#rg').innerHTML=list.length?list.map(card).join(''):`<p class="note">${q.length?'No recipes match your search.':S.fil==='saved'?'Nothing saved yet. Tap the star on any recipe to keep it here.':S.fil==='mine'?(S.custom.length?'Your recipes are all hidden by your dietary needs.':'No recipes of your own on this device. Add one with Add your own recipe. If you added them on another device or link, copy them here with Backup / restore.'):'No recipes here.'}</p>`;
}
function openRecipe(id){
 const r=rec(id);if(!r)return;const d=$('#dlg'),saved=S.saved.includes(id);
 d.innerHTML=`<div style="display:flex;justify-content:space-between;gap:8px"><h2>${esc(r.n)}</h2><button class="star" data-star="${id}" aria-label="Save to library">${saved?'★':'☆'}</button></div>
 <p class="mac">${mt(r)}${r.se?' · '+SEA[r.se]:''} · ${macT(r)}</p>${mbar(r)}
 <h3>Ingredients (1 serving)</h3><ul class="ing">${r.ing.map(([n,q,u])=>`<li>${esc(n)}: ${q}${u?' '+esc(u):''}</li>`).join('')}</ul>
 <h3>Method</h3><ol class="steps">${r.st.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>${r.nt?`<p class="note">${esc(r.nt)}</p>`:''}${r.u&&/^https?:\/\//.test(r.u)?`<p class="note">Adapted from <a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.s||r.u)}</a></p>`:''}
 <div class="row"><button class="btn g" data-close>Close</button><button class="btn g" data-edit="${id}">${id.startsWith('c')?'Edit recipe':'Edit a copy'}</button>${id.startsWith('c')?`<button class="btn g" data-del="${id}">Delete</button>`:''}</div>`;
 if(!d.open)d.showModal();
}

// ---- add / edit recipe
let formPre={},editId=null;
function addForm(pre){pre=pre||{};formPre=pre;editId=pre.id&&pre.id.startsWith('c')?pre.id:null;
 const d=$('#dlg');
 d.innerHTML=`<h2>${editId?'Edit recipe':pre.n?'Check and save recipe':'Add your own recipe'}</h2><div class="row" style="flex-direction:column;align-items:stretch">
 <label>Name<input type="text" id="cn" value="${esc(pre.n||'')}"></label>
 <label>Meal<select id="ct">${Object.entries(SLN).map(([k,v])=>`<option value="${k}"${pre.t===k?' selected':''}>${v}</option>`).join('')}</select></label>
 <label>Season<select id="cse">${[['','All year'],['s','Summer'],['w','Winter']].map(([k,v])=>`<option value="${k}"${(pre.se||'')===k?' selected':''}>${v}</option>`).join('')}</select></label>
 <label>Ingredients, one per line (e.g. 80 g halloumi, 2 eggs, 1/2 avocado)<textarea id="ci">${esc((pre.ing||[]).map(a=>a[1]+(a[2]?' '+a[2]:'')+' '+a[0]).join('\n'))}</textarea></label>
 <div class="card" style="padding:10px;background:var(--bg)"><b>Nutrition per serving</b> <span class="tg" id="cnst"></span>
 <div class="row" style="margin-top:6px"><label>kcal<input type="number" min="0" id="ck" data-nut style="width:80px"></label><label>Carbs g<input type="number" min="0" id="cc" data-nut style="width:80px"></label><label>Protein g<input type="number" min="0" id="cp" data-nut style="width:80px"></label><label>Fat g<input type="number" min="0" id="cf" data-nut style="width:80px"></label></div>
 <p class="note" id="cmiss"></p></div>
 <label>Steps, one per line<textarea id="cs">${esc((pre.st||[]).join('\n'))}</textarea></label>
 <div class="tab">${Object.entries(DL).map(([k,l])=>`<label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-cd="${k}"${fl(pre).includes(k)?' checked':''}>${l}</label>`).join('')}</div>
 <p class="note" id="cerr" style="color:#c0392b"></p>
 <div class="row"><button class="btn" id="csave">Save recipe</button><button class="btn g" data-close>Cancel</button></div></div>`;
 if(!d.open)d.showModal();
 nutManual=!!pre.man;
 if(nutManual)[['ck','k'],['cc','c'],['cp','p'],['cf','f']].forEach(([id,k])=>{$('#'+id).value=pre[k]||''});
 updateNut();
}
// Live nutrition in the recipe form: calculated from the ingredients unless the user typed their own numbers.
let nutManual=false;
const formIng=()=>$('#ci').value.split('\n').map(parseIng).filter(Boolean);
function updateNut(){
 const n=calcNutrition(formIng()),ids=[['ck','k'],['cc','c'],['cp','p'],['cf','f']];
 if(!nutManual)ids.forEach(([id,k])=>{const el=$('#'+id);el.value=n.missing.length?'':(n[k]||'');el.placeholder=n.missing.length&&n[k]?'≥ '+n[k]:''});
 $('#cnst').innerHTML=nutManual?'· your own numbers <button class="btn g s" id="cnauto">Use calculated</button>':n.missing.length?'· incomplete':'· calculated from the ingredients';
 $('#cmiss').innerHTML=n.missing.length?`Not in the nutrition table: <b>${n.missing.map(esc).join(', ')}</b>. Type the nutrition per serving above, or save as it is and ask Claude to add ${n.missing.length>1?'these foods':'this food'} to the table.`:'';
}
function saveCustom(){
 const n=$('#cn').value.trim(),old0=formPre.ing||[];
 const ing=$('#ci').value.split('\n').map(parseIng).filter(Boolean).map(a=>{const o=old0.find(x=>String(x[0]).toLowerCase()===a[0].toLowerCase());return o&&a[3]==='Other'?[a[0],a[1],a[2],o[3]||'Other']:a});
 const st=$('#cs').value.split('\n').map(x=>x.trim()).filter(Boolean);
 if(!n||!ing.length||!st.length){$('#cerr').textContent='Add a name, at least one ingredient and one step.';return}
 let d=[...document.querySelectorAll('[data-cd]:checked')].map(x=>x.dataset.cd).join('');if(d.includes('g')&&!d.includes('v'))d+='v';
 const r={id:editId||'c'+Date.now(),n,t:$('#ct').value,se:$('#cse').value,k:0,c:0,p:0,f:0,ing,st,d};
 ['u','s','nt'].forEach(k=>{if(formPre[k])r[k]=formPre[k]});
 const nut=calcNutrition(ing);
 ing.forEach((a,i)=>{if(a[3]==='Other'&&nut.aisles[i])a[3]=nut.aisles[i]});
 const own=['ck','cc','cp','cf'].map(id=>+$('#'+id).value||0);
 if(nutManual&&own[0]>0){[r.k,r.c,r.p,r.f]=own.map(Math.round);r.man=1}
 else if(!nut.missing.length){r.k=nut.k;r.c=nut.c;r.p=nut.p;r.f=nut.f}
 else r.miss=nut.missing;
 const ix=S.custom.findIndex(x=>x.id===r.id);if(ix>=0)S.custom[ix]=r;else{S.custom.push(r);S.saved.push(r.id)}
 sv();$('#dlg').close();draw();
}
function delRec(id){
 S.custom=S.custom.filter(r=>r.id!==id);S.saved=S.saved.filter(x=>x!==id);
 [S.plan,S.nx&&S.nx.plan].forEach(p=>(p||[]).forEach(d=>Object.keys(d).forEach(k=>{if(d[k]&&d[k].id===id)delete d[k]})));
 sv();$('#dlg').close();draw();
}

// ---- today + fuelling
let tdi=(new Date().getDay()+6)%7;
function fuelHtml(dur){
 if(!dur)return'<p>No run planned. Eat to your targets and keep fluids up through the day.</p>';
 const x=fuelCalc(dur,+S.wt||68);
 return`<div class="kv"><div><small>Before (1–3 h out)</small><b>${x.pre} g carbs</b></div><div><small>During</small><b>${x.rate[1]?x.rate[0]+'–'+x.rate[1]+' g carbs/h':'Water only'}</b></div><div><small>Carbs for the run</small><b>${x.tot?x.tot+' g (~'+x.gels+' gels)':'–'}</b></div><div><small>Fluid</small><b>${x.fl}</b></div><div><small>Sodium</small><b>${x.na}</b></div><div><small>Within 60 min after</small><b>${x.post[0]}–${x.post[1]} g carbs + ${x.pro} g protein</b></div></div>${x.gap?`<p class="note">One 25 g gel about every ${x.gap} min. Above 60 g/h use a glucose + fructose mix (2:1) and practise it in training.</p>`:''}`;
}
function drawToday(){
 const i=tdi,t=tgt(i),dt=S.types[i],dur=runMin(S,i);
 $('#today').innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><div><h2>${DAYS[i]}: ${DT[dt][0]}${isStr(S,i)?' + strength':''}</h2><p class="note" style="margin:2px 0">${PH[S.phase][0]} · target ${Math.round(t.k)} kcal · ${Math.round(t.c)}C / ${Math.round(t.p)}P / ${Math.round(t.f)}F g</p></div><label>Day<select id="tdi">${DAYS.map((d,j)=>`<option value="${j}"${j===i?' selected':''}>${d}</option>`).join('')}</select></label></div></div>
 <div class="grid">${SLOTS.map(([k,l])=>{const e=S.plan[i][k],r=e&&rec(e.id);if(!r&&k==='f')return'';return r?`<div class="card rc" data-open="${r.id}"><span class="mac">${l} · ${e.sv}× serving</span><h3>${esc(r.n)}</h3><span class="mac">${Math.round(r.k*e.sv)} kcal · tap for method</span></div>`:`<div class="card"><span class="mac">${l}</span><p class="note">Nothing planned. Add a meal in the Week plan tab.</p></div>`}).join('')}</div>
 ${isStr(S,i)?strengthHtml(i,t,dur):''}<div class="card" style="margin-top:10px"><h3>Run fuelling${dur?' ('+dur+' min)':''}</h3>${dt==='race'?'<p class="note">Race day: the Fuelling tab has your race-morning timeline. Duration comes from there.</p>':''}${fuelHtml(dur)}</div>`;
}
// Muscle-recovery guidance for a strength day (sports-nutrition consensus: 1.6-2.2 g/kg protein a day,
// about 0.3-0.4 g/kg per meal, protein plus carbs after training, 30-40 g casein before sleep).
function strengthHtml(i,t,dur){
 const kg=+S.wt||68,per=[Math.round(.3*kg),Math.round(.4*kg)];
 return`<div class="card" style="margin-top:10px;border-left:4px solid var(--p)"><h3>Strength day: muscle repair and growth</h3><ul class="tl" style="padding-left:20px">
 <li><b>Protein today: ${Math.round(t.p)} g</b> (${protPerKg(S,i)} g/kg). Spread it over your meals and snacks, about ${per[0]}–${per[1]} g each time. Muscles use protein best in steady doses through the day.</li>
 <li><b>After lifting:</b> within about 2 hours, ${per[0]}–${per[1]} g protein with some carbs. Today’s snack is picked for this; have it after your session.</li>
 <li><b>Before bed:</b> 30–40 g of slow-digesting protein helps overnight repair: cottage cheese, skyr, Greek yoghurt or quark.</li>
 <li><b>Carbs stay up (${Math.round(t.c)} g)</b> to fuel the session and refill your muscles${dur?'. With a run as well, eat something with carbs and protein between the two':''}.</li>
 </ul><p class="note">Targets on strength days include the session (about ${STR.min} min) and protein of ${S.goal==='build'?STR.protBuild:STR.prot} g/kg. General sports-nutrition guidance, not individual medical advice.</p></div>`;
}
function drawFuel(){
 const kg=+S.wt||68,d=S.dur,x=fuelCalc(d,kg);
 const tl=[['3–4 h before',`Breakfast with about ${Math.round((d>=60?2.5:1)*kg)} g carbs, low fibre and low fat: white toast and jam, rice cakes or porridge. Banana oat pancakes or overnight oats work well.`],['2 h before','Sip 400–600 ml fluid. Finish solid food here.'],['15 min before',(d>=60?'One gel (25 g) with water, ':'')+'final sips, toilet stop.'],['During',x.rate[1]?`${x.rate[0]}–${x.rate[1]} g carbs/h: a 25 g gel about every ${x.gap} min, with ${x.fl} fluid and ${x.na} sodium in total.`:'Water as thirst dictates.'],['Finish','Carbs plus protein within 60 min (numbers below), then a full meal within 2 h.']];
 $('#fuel').innerHTML=`<div class="card"><h2>Race-morning and in-run fuelling</h2><div class="row"><label>Race or long run duration (minutes)<input type="number" id="dur" min="10" max="900" value="${d}" style="width:130px"></label><span class="note">${Math.floor(d/60)} h ${d%60} min · ${kg} kg (change in Profile)</span></div>
 <ol class="tl" style="padding-left:20px">${tl.map(([a,b])=>`<li><b>${a}:</b> ${b}</li>`).join('')}</ol></div>
 <div class="card" style="margin-top:10px"><h3>Numbers for this effort</h3>${fuelHtml(d)}<p class="note">General sports-nutrition guidelines: 1–4 g/kg carbs before, 30–90 g/h during depending on duration, about 1–1.2 g/kg carbs and 0.3 g/kg protein after. Test everything in training; nothing new on race day. Homemade gels, drinks and bars are in Recipes under Run fuel: add one to a day's Run fuel slot and its ingredients join your grocery list.</p></div>`;
}

// ---- profile
function drawProfile(){
 const set=(id,v)=>{const e=$('#'+id);if(e&&document.activeElement!==e)e.value=v};
 set('sex',S.sex);set('age',S.age);set('ht',S.ht);set('wt',S.wt);set('goal',S.goal);set('act',S.act);
 const el=$('#pfs');if(!el)return;
 const kg=+S.wt||68,D=[0,1,2,3,4,5,6],avg=D.reduce((a,i)=>a+tgt(i).k,0)/7,ac=D.reduce((a,i)=>a+tgt(i).c,0)/7,b=bmr(S);
 el.innerHTML=`<div class="kv"><div><small>Resting energy (BMR)</small><b>${Math.round(b)} kcal</b></div><div><small>Daily baseline, no running</small><b>${Math.round(b*(+S.act||1.4))} kcal</b></div><div><small>Average daily target this week</small><b>${Math.round(avg)} kcal</b></div><div><small>Average carbs</small><b>${Math.round(ac)} g (${(ac/kg).toFixed(1)} g/kg)</b></div><div><small>Protein</small><b>${(()=>{const g=D.map(i=>protPerKg(S,i)),lo=Math.min(...g),hi=Math.max(...g);return lo===hi?`${Math.round(lo*kg)} g (${lo} g/kg)`:`${Math.round(lo*kg)}–${Math.round(hi*kg)} g (${lo}–${hi} g/kg)`})()}</b></div><div><small>Strength days this week</small><b>${D.filter(i=>isStr(S,i)).length}</b></div></div>
 ${S.pset?'':'<p class="note">Using default values until you fill in your details.</p>'}
 ${S.goal==='lose'&&['build','peak','race'].includes(S.phase)?'<p class="note" style="color:#c0392b">Cutting calories during heavy training or a taper can hurt performance and recovery. Consider holding your weight until after your race.</p>':''}
 <p class="note">Estimates only. Resting energy uses the Mifflin-St Jeor equation, plus the energy cost of each day's run (about 8.5 to 10.5 METs depending on the session). Carbs follow sports-nutrition ranges of 4 to 10 g/kg by session, protein 1.6 to 1.9 g/kg (2.0 on strength days; with Build muscle, 1.8 and 2.2), and fat fills the rest with a floor of 0.8 g/kg. A strength session adds about ${STR.min} minutes of lifting and ${STR.carb} g/kg carbs. Build muscle adds a 5% energy surplus. These are guides, not individual medical advice.</p>`;
}

// ---- recipe import (photo or PDF)
let badPages=[],imported=[];
function photoForm(){badPages=[];
 const d=$('#dlg');
 d.innerHTML=`<h2>Import a recipe</h2><p class="note">Choose a photo or a PDF of a recipe: a cookbook page, a screenshot, handwriting or a downloaded recipe. Claude reads it and fills in a form for you to check and edit before saving. The file itself is not stored. A long PDF is read in sections and can take several minutes.</p>
 <label>Photo or PDF<input type="file" id="pf" accept="image/*,application/pdf,.pdf"></label><label>PDF pages (optional, e.g. 1-4)<input type="text" id="pr" placeholder="all pages" style="width:130px"></label><img id="pv" alt="Selected recipe photo" style="display:none;max-width:100%;max-height:220px;margin-top:8px;border-radius:6px">
 <p class="note" id="pst"></p>
 <div class="row" style="margin-top:8px"><button class="btn" id="pread" disabled>Read recipe</button><button class="btn g" data-close>Cancel</button></div>`;
 d.showModal();
}
function pickList(list){
 imported=list;
 $('#dlg').innerHTML=`<h2>${list.length} recipes found</h2><p class="note">Tick the ones to add. Use Review to check and edit one before saving. You can also edit any recipe later.</p>${badPages.length?`<p class="note">Could not read pages ${badPages.join(', ')}. Import those pages separately.</p>`:''}${list.map((r,i)=>`<label class="gi" style="flex-direction:row;color:var(--ink);font-size:15px"><input type="checkbox" data-pk="${i}" checked><span>${esc(r.n)} <small style="color:var(--mut)">· ${mt(r)}</small></span><em>${r.k||'?'} kcal</em><button class="btn g s" data-rv="${i}">Review</button></label>`).join('')}<div class="row" style="margin-top:10px"><button class="btn" id="padd">Add selected</button><button class="btn g" data-close>Cancel</button></div>`;
}
function addPicked(){
 const ch=[...document.querySelectorAll('[data-pk]:checked')].map(x=>imported[+x.dataset.pk]);
 ch.forEach((r,i)=>{let d=r.d;if(d.includes('g')&&!d.includes('v'))d+='v';const id='c'+Date.now()+i;S.custom.push({...r,d,id,k:r.k||0,c:r.c||0,p:r.p||0,f:r.f||0});S.saved.push(id)});
 calcMissing();sv();$('#dlg').close();S.fil='saved';draw();
}
// Read a PDF in overlapping chunks: typed PDFs as text (3 pages + 1 overlap), scanned PDFs as images (2 pages).
async function pdfAll(f,st){
 const lib=await loadPdfJs(),doc=await lib.getDocument({data:await f.arrayBuffer()}).promise,N=doc.numPages,pages=[];
 badPages=[];stopFlag=false;
 const m=(($('#pr')||{}).value||'').match(/(\d+)\s*(?:-|to)\s*(\d+)/),lo=m?Math.max(0,+m[1]-1):0,hi=m?Math.min(N,+m[2]):N;
 for(let i=lo+1;i<=hi;i++)pages[i-1]=await pageText(await doc.getPage(i));
 const typed=pages.join('').replace(/\s/g,'').length>100*Math.min(N,3),step=typed?3:2,out=[],idx={};
 for(let a=lo;a<hi&&!stopFlag;a+=step){
  const b=Math.min(hi,a+step+(typed?1:0));
  st.innerHTML=`Reading pages ${a+1}–${b} of ${N}. ${out.length} recipes found so far. <button class="btn g s" id="pstop">Stop</button>`;
  let inp=IMPORT_PROMPT;const opt={modelTier:'quick'};
  if(typed)inp=IMPORT_PROMPT+`\n\nThe text of pages ${a+1} to ${b} follows. A recipe may be cut off at the start or end of this text: leave out any recipe that is missing its heading or its method.\n\n`+pages.slice(a,b).join('\n\n--- page break ---\n\n');
  else opt.images=await renderPages(doc,a+1,b);
  let j;
  try{j=await ai.json(inp,opt)}catch(e){
   if(e&&e.code==='rate_limited'){badPages.push((a+1)+'–'+N);break}
   if(['invalid_json','empty_completion','refused'].includes(e&&e.code)){badPages.push((a+1)+'–'+b);continue}
   throw e}
  // Keep one copy per recipe name: the one with more ingredients and steps (chunks overlap by a page).
  (Array.isArray(j)?j:j&&j.name?[j]:[]).filter(x=>x&&x.name&&Array.isArray(x.ingredients)).forEach(x=>{const r=toR(x),key=String(r.n).toLowerCase().trim(),o=idx[key];if(o===undefined){idx[key]=out.length;out.push(r)}else if(r.ing.length+r.st.length>out[o].ing.length+out[o].st.length)out[o]=r});
 }
 return out;
}
async function readPhoto(){
 const fo=$('#pf').files[0],st=$('#pst'),btn=$('#pread');
 if(!fo)return;
 btn.disabled=true;st.textContent='Reading the recipe. This can take up to a minute.';
 try{
  if(isPdf(fo)){const rs=await pdfAll(fo,st);if(!rs.length)throw{code:'nr'};if(rs.length>1)pickList(rs);else addForm(rs[0]);return}
  const j=await ai.json(IMPORT_PROMPT,{images:fo});
  const arr=(Array.isArray(j)?j:j&&j.recipes?j.recipes:[j]).filter(x=>x&&x.name&&Array.isArray(x.ingredients||[]));
  if(!arr.length)throw{code:'nr'};
  if(arr.length>1){pickList(arr.map(toR));return}
  addForm(toR(arr[0]));
  const ce=$('#cerr');ce.textContent='Read from your file. Please check the amounts and steps, then save.';ce.style.color='var(--mut)';
 }catch(e){
  btn.disabled=false;
  st.textContent=e&&e.code==='nr'?'No recipe was found in that file. Try a clearer photo, or a PDF with fewer pages.':e&&e.message==='pdfjs'?'The PDF reader could not load. Try a screenshot or photo of the page instead.':ai.errText(e,'Could not read the file. Try a clearer or smaller file, or add the recipe by hand.');
 }
}

// ---- nutrition calculation (built-in table, no AI)
// Fill in recipes that have no nutrition yet; runs at start-up, so foods added to the table are picked up automatically.
function calcMissing(){
 let changed=false;
 S.custom.forEach(r=>{
  if(r.man||r.k>0||!(r.ing||[]).length)return;
  const n=calcNutrition(r.ing);
  r.ing.forEach((a,i)=>{if(a[3]==='Other'&&n.aisles[i]){a[3]=n.aisles[i];changed=true}});
  if(!n.missing.length){r.k=n.k;r.c=n.c;r.p=n.p;r.f=n.f;delete r.miss;changed=true}
  else if(JSON.stringify(r.miss)!==JSON.stringify(n.missing)){r.miss=n.missing;changed=true}
 });
 if(changed)sv();
 return changed;
}

// ---- Runna week import (on-device OCR, no AI)
let runna=null; // {weeks,pace,learned,wi}
function weekForm(){
 $('#dlg').innerHTML=`<h2>Import your week from Runna</h2><p class="note">In Runna, open <b>Calendar</b> and take a screenshot of the week, or up to 4 if you need to scroll. The app reads the text on this device: your screenshots are not uploaded or stored. You can fix anything before it is applied.</p>
 <label>Screenshot(s)<input type="file" id="wf" accept="image/*" multiple></label><p class="note" id="wst"></p>
 <div class="row" style="margin-top:8px"><button class="btn" id="wread" disabled>Read week</button><button class="btn g" data-close>Cancel</button></div>`;
 $('#dlg').showModal();
}
async function readWeek(){
 const files=[...$('#wf').files].slice(0,4),st=$('#wst'),btn=$('#wread');
 if(!files.length)return;
 btn.disabled=true;
 try{
  const imgs=await ocrScreenshots(files,t=>{st.textContent=t});
  let r=parseRunna(imgs);
  if(!r.learned&&S.pace)r=parseRunna(imgs,{pace:S.pace}); // no completed run to learn from: use the pace saved last time
  if(!r.weeks.length){btn.disabled=false;st.textContent='No days of the week were found. Use the Calendar view in Runna, with the day names (MON, TUE…) visible, or set the days by hand on the Week plan.';return}
  runna={...r,wi:pickWeek(r.weeks,view==='next'?new Date(Date.now()+7*864e5):undefined)};
  weekReview();
 }catch(e){
  btn.disabled=false;
  st.textContent=e&&e.message==='tess'?'The text reader could not load. Check your internet connection and try again.':e&&e.message==='image'?'That image could not be opened. Try a PNG or JPEG screenshot.':'Could not read the screenshots. Try again, or set the days by hand.';
 }
}
// Carb-load the two days before a race of 75 minutes or more (when those days are easy or rest).
function withCarbLoad(days){
 const d=days.map(x=>({...x})),ri=d.findIndex(x=>x.type==='race');
 if(ri>0&&d[ri].min>=75)[ri-1,ri-2].forEach(i=>{if(i>=0&&['rest','easy'].includes(d[i].type))d[i].type='load'});
 return d;
}
function weekReview(){
 const w=runna.weeks[runna.wi],days=withCarbLoad(w.days);
 $('#dlg').innerHTML=`<h2>Your Runna week</h2><p class="note">Check each day and fix anything that looks wrong, then apply it to your plan for <b>${view==='next'?'next':'this'} week (${wkRange()})</b>. Days with a strength session are ticked as strength days (more protein, recovery meals); mobility counts as rest. Times marked “est.” come from the distance at your pace. Before a race of 75 minutes or more, the two days before are set to Carb load.</p>
 ${runna.weeks.length>1?`<label>Week<select id="wwk">${runna.weeks.map((x,i)=>`<option value="${i}"${i===runna.wi?' selected':''}>${esc(x.label)}</option>`).join('')}</select></label>`:`<p><b>${esc(w.label)}</b></p>`}
 <div class="row"><label>Training phase<select id="wph">${Object.entries(PH).map(([k,v])=>`<option value="${k}"${W.phase===k?' selected':''}>${v[0]}</option>`).join('')}</select></label>
 <label>Your easy pace (min/km)<input type="number" id="wpace" step="0.1" min="3" max="12" value="${runna.pace}" style="width:90px"></label></div>
 <p class="note" style="margin-top:2px">${runna.learned?`Pace taken from a completed run in your screenshots.`:`No completed run with a time was found, so this is ${S.pace?'the pace you used last time':'a starting estimate'}. Change it to match your easy runs.`}</p>
 ${days.map((d,i)=>`<div class="gi" style="flex-wrap:wrap"><b style="width:44px">${DAYS[i].slice(0,3)}</b><select data-wt="${i}">${Object.entries(DT).map(([k,v])=>`<option value="${k}"${d.type===k?' selected':''}>${v[0]}</option>`).join('')}</select><input type="number" data-wm="${i}" value="${d.min||''}" placeholder="min" style="width:70px;height:auto" aria-label="${DAYS[i]} run minutes"${d.est?' data-est="1"':''}><label class="tg" style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-ws="${i}"${d.str?' checked':''} style="width:18px;height:18px;accent-color:var(--p)"> Strength</label><span class="tg">${d.est?'est. · ':''}${esc(d.note)}</span></div>`).join('')}
 <div class="row" style="margin-top:10px"><button class="btn" id="wapply">Apply and regenerate meals</button><button class="btn g" id="wapply2">Apply sessions only</button><button class="btn g" data-close>Cancel</button></div>`;
}
// New pace: update the estimated times the user has not changed.
function repace(){
 const pace=+$('#wpace').value;if(!(pace>0))return;
 const days=runna.weeks[runna.wi].days;
 document.querySelectorAll('[data-wm][data-est]').forEach(el=>{const d=days[+el.dataset.wm];el.value=estMinutes(d,pace)||''});
}
function applyWeek(regen){
 W.phase=$('#wph').value;
 W.types=DAYS.map((_,i)=>document.querySelector(`[data-wt="${i}"]`).value);
 W.durs=DAYS.map((_,i)=>+document.querySelector(`[data-wm="${i}"]`).value||0);
 W.str=DAYS.map((_,i)=>document.querySelector(`[data-ws="${i}"]`).checked);
 const pace=+$('#wpace').value;if(pace>0)S.pace=pace;
 const ri=W.types.indexOf('race');if(ri>=0&&W.durs[ri])S.dur=W.durs[ri];
 sv();$('#dlg').close();regen?gen():draw();
}

// ---- backup and restore
function backupForm(){
 const data=JSON.stringify({v:2,custom:S.custom,saved:S.saved,types:S.types,durs:S.durs,str:S.str,fix:S.fix,season:S.season,phase:S.phase,wt:S.wt,sex:S.sex,age:S.age,ht:S.ht,goal:S.goal,act:S.act,pset:S.pset,dur:S.dur,diet:S.diet,plan:S.plan,checked:S.checked,wk:S.wk,nx:S.nx});
 $('#dlg').innerHTML=`<h2>Backup and restore</h2><p class="note"><b>Back up:</b> copy the text below and keep it somewhere you can reach from your other device, such as a note, an email to yourself or a message.</p><textarea id="bkt" readonly style="min-height:90px">${esc(data)}</textarea><div class="row" style="margin-top:6px"><button class="btn" id="bkc">Copy backup</button></div><p class="note" style="margin-top:14px"><b>Restore:</b> paste a backup here. Its recipes are added to the ones already on this device. Your plan, profile and settings are replaced by the backup's.</p><textarea id="bki" placeholder="Paste backup text"></textarea><p class="note" id="bkm"></p><div class="row"><button class="btn" id="bkr">Restore</button><button class="btn g" data-close>Close</button></div>`;
 $('#dlg').showModal();
}
function restoreBk(){
 const m=$('#bkm');
 try{
  const d=JSON.parse($('#bki').value.trim());
  if(!d||!Array.isArray(d.custom))throw 0;
  const have=new Set(S.custom.map(r=>r.id));let n=0;
  d.custom.forEach(r=>{if(r&&r.id&&r.n&&!have.has(r.id)){const x={id:String(r.id),n:r.n,t:r.t,k:r.k,c:r.c,p:r.p,f:r.f,d:r.d||'',ing:r.ing||[],st:r.st||[]};['u','s','nt','man','se'].forEach(k=>{if(r[k])x[k]=r[k]});S.custom.push(x);n++}});
  (d.saved||[]).forEach(x=>{if(!S.saved.includes(x))S.saved.push(x)});
  if(Array.isArray(d.types)&&d.types.length===7)S.types=d.types;
  if(Array.isArray(d.durs))S.durs=d.durs;
  if(Array.isArray(d.str))S.str=d.str.map(Boolean);
  if(d.fix&&typeof d.fix==='object')S.fix=d.fix;
  if(Array.isArray(d.plan)&&d.plan.length===7)S.plan=d.plan;
  if(PH[d.phase])S.phase=d.phase;
  if(+d.wt)S.wt=+d.wt;
  if(['','f','m'].includes(d.sex))S.sex=d.sex;
  if(+d.age)S.age=+d.age;
  if(+d.ht)S.ht=+d.ht;
  if(['maintain','lose','gain','build'].includes(d.goal))S.goal=d.goal;
  if([1.3,1.4,1.55].includes(+d.act))S.act=+d.act;
  if(d.pset)S.pset=1;
  if(+d.dur)S.dur=+d.dur;
  if(Array.isArray(d.diet))S.diet=d.diet;
  if(['','s','w'].includes(d.season))S.season=d.season;
  if(d.checked&&typeof d.checked==='object')S.checked=d.checked;
  if(typeof d.wk==='string'&&/^\d{4}-\d\d-\d\d$/.test(d.wk))S.wk=d.wk;
  const nx=d.nx;S.nx=nx&&Array.isArray(nx.plan)&&nx.plan.length===7&&Array.isArray(nx.types)&&nx.types.length===7?{phase:PH[nx.phase]?nx.phase:S.phase,types:nx.types,durs:Array.isArray(nx.durs)?nx.durs:[],str:Array.isArray(nx.str)?nx.str.map(Boolean):[],plan:nx.plan,checked:nx.checked&&typeof nx.checked==='object'?nx.checked:{}}:null;
  rollWeek(S);if(!S.nx)view='this';
  calcMissing();sv();draw();m.textContent='Restored. '+n+' new recipes added.';
 }catch(e){m.textContent='That does not look like a backup. Paste the whole text you copied.'}
}

// ---- events
const TABS=['today','fuel','plan','shop','lib','prof'];
document.addEventListener('click',e=>{
 const t=e.target;
 const tab=t.closest('[data-t]');if(tab){document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-selected',b===tab));TABS.forEach(x=>$('#'+x).classList.toggle('hidden',x!==tab.dataset.t));return}
 const st=t.closest('[data-star]');if(st){e.stopPropagation();const id=st.dataset.star;S.saved=S.saved.includes(id)?S.saved.filter(x=>x!==id):S.saved.concat(id);sv();drawLib();if($('#dlg').open)openRecipe(id);return}
 const svb=t.closest('[data-sv]');if(svb){const[i,k,d]=svb.dataset.sv.split('|');const e2=W.plan[i][k];e2.sv=Math.min(8,Math.max(.5,e2.sv+ +d));e2.m=1;sv();draw();return}
 const o=t.closest('[data-open]');if(o){openRecipe(o.dataset.open);return}
 const f=t.closest('[data-f]');if(f){S.fil=f.dataset.f;sv();drawLib();return}
 const dd=t.closest('[data-d]');if(dd){const k=dd.dataset.d;S.diet=S.diet.includes(k)?S.diet.filter(x=>x!==k):S.diet.concat(k);if(k==='g'&&S.diet.includes('g')&&!S.diet.includes('v'))S.diet.push('v');sv();genBoth();return}
 {const b=t.closest('[data-se]');if(b){S.season=b.dataset.se;sv();draw();return}}
 {const b=t.closest('[data-goto]');if(b){document.querySelector(`nav [data-t="${b.dataset.goto}"]`).click();scrollTo(0,0);return}}
 {const b=t.closest('[data-wv]');if(b){view=b.dataset.wv;if(view==='next'){ensureNext();sv()}draw();return}}
 if(t.closest('[data-close]'))$('#dlg').close();
 {const b=t.closest('[data-rv]');if(b){e.preventDefault();addForm(imported[+b.dataset.rv]);return}}
 {const b=t.closest('[data-edit]');if(b){addForm(rec(b.dataset.edit));return}}
 {const b=t.closest('[data-del]');if(b){if(b.dataset.armed)delRec(b.dataset.del);else{b.dataset.armed=1;b.textContent='Tap again to delete'}return}}
 switch(t.id){
  case'gen':gen();break;
  case'searp':swapSeason();break;
  case'clr':W.plan=DAYS.map(()=>({}));sv();draw();break;
  case'addr':addForm();break;
  case'photo':photoForm();break;
  case'pread':readPhoto();break;
  case'padd':addPicked();break;
  case'rimp':weekForm();break;
  case'wread':readWeek();break;
  case'wapply':applyWeek(true);break;
  case'wapply2':applyWeek(false);break;
  case'bk':backupForm();break;
  case'bkr':restoreBk();break;
  case'cnauto':nutManual=false;updateNut();break;
  case'csave':saveCustom();break;
  case'pstop':stopFlag=true;break;
  case'rst':W.checked={};sv();drawShop();break;
  case'bkc':copyText($('#bkt').value).then(ok=>{$('#bkc').textContent=ok?'Copied':'Select the text and copy it'});break;
  case'cpy':copyText(groceryText).then(ok=>{t.textContent=ok?'Copied':'Copy failed'});break;
 }
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='phase'){W.phase=t.value;W.types=[...PH[t.value][4]];W.durs=[];sv();gen();return}
 if(t.id==='wf'){$('#wread').disabled=!t.files.length;return}
 if(t.id==='wwk'){runna.wi=+t.value;weekReview();return}
 if(t.id==='wpace'){repace();return}
 if(t.id==='pf'){const fo=t.files[0];$('#pread').disabled=!fo;const pdf=fo&&isPdf(fo);$('#pv').style.display='none';$('#pst').textContent=pdf?fo.name:'';if(fo&&!pdf){const fr=new FileReader();fr.onload=()=>{const im=$('#pv');im.src=fr.result;im.style.display='block'};fr.readAsDataURL(fo)}return}
 if(t.id==='tdi'){tdi=+t.value;drawToday();return}
 if(t.id==='dur'){S.dur=Math.max(10,+t.value||90);sv();drawFuel();drawToday();return}
 if(t.dataset.pf){S[t.dataset.pf]=t.dataset.num?(+t.value||0):t.value;S.pset=1;sv();draw();return}
 if(t.dataset.du!==undefined){W.durs[+t.dataset.du]=+t.value||0;sv();draw();return}
 if(t.dataset.fx!==undefined){const[k,part]=t.dataset.fx.split('|');setFixed(k,part,t.value);return}
 if(t.dataset.str!==undefined){const i=+t.dataset.str;W.str=DAYS.map((_,j)=>j===i?t.checked:isStr(W,j));repick(i);sv();draw();return}
 if(t.dataset.dt!==undefined){W.types[+t.dataset.dt]=t.value;sv();draw();return}
 if(t.dataset.sl){const[i,k]=t.dataset.sl.split('|');if(t.value){const r=rec(t.value),fr=SLOTS.find(s=>s[0]===k)[2];W.plan[i][k]={id:t.value,sv:k==='f'||!(r.k>0)?1:servingsFor(tgtW(+i).k*fr,r.k),m:1}}else delete W.plan[i][k];sv();draw();return}
 if(t.dataset.ck!==undefined){W.checked[t.dataset.ck]=t.checked;sv();drawShop()}
});
// Dialogs with fields to fill in (recipe form, Runna review, restore) close only with their own buttons, so a stray tap outside or the back gesture does not lose what was typed.
const hasForm=()=>!!$('#dlg').querySelector('textarea:not([readonly]),input[type=text],input[type=number],select');
$('#dlg').addEventListener('click',e=>{if(e.target===$('#dlg')&&!hasForm())$('#dlg').close()});
$('#dlg').addEventListener('cancel',e=>{if(hasForm())e.preventDefault()});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='ci')updateNut();if(t.dataset&&t.dataset.nut!==undefined&&!nutManual){nutManual=true;updateNut()}if(t.dataset&&t.dataset.wm!==undefined)delete t.dataset.est;if(t.id==='wpace')repace();if(t.id==='rq')drawLib()});

// ---- start
$('#syn').textContent='Saved on this device. Use Backup / restore to move your data.';
calcMissing();
if(rollWeek(S))sv();
// Back to this window: pick up changes made in another window, and a new week if one has started.
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;const a=reload(),b=rollWeek(S);if(b){view='this';tdi=(new Date().getDay()+6)%7;sv()}if((a||b)&&!$('#dlg').open)draw()});
window.addEventListener('storage',e=>{if(e.key==='fuelweek'&&reload()&&!$('#dlg').open)draw()});
// Shared recipes: optional file next to index.html. Any that are already on this device as the user's own are skipped.
async function loadShared(){
 try{
  const res=await fetch('recipes-shared.json',{cache:'no-cache'});if(!res.ok)return;
  const list=(await res.json()).recipes||[],mine=new Set(S.custom.map(r=>'s'+r.id));
  let tagged=false;list.forEach(r=>{const c=r&&r.se&&S.custom.find(x=>'s'+x.id===r.id);if(c&&c.se===undefined){c.se=r.se;tagged=true}});if(tagged)sv();
  list.forEach(r=>{if(!r||!r.id||!r.n||!Array.isArray(r.ing)||mine.has(r.id)||SHARED.some(x=>x.id===r.id))return;
   if(!r.man){const n=calcNutrition(r.ing);if(!n.missing.length&&n.k>0){r.k=n.k;r.c=n.c;r.p=n.p;r.f=n.f}}
   SHARED.push(r)});
 }catch(e){}
}
await loadShared();
if(!S.plan.some(d=>Object.keys(d).length))gen();else draw();
fetch('api/health').then(r=>r.json()).then(h=>{if(h&&h.ai)$('#photo').classList.remove('hidden')}).catch(()=>{});
