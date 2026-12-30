// PDF helpers (pdf.js loaded on demand from cdnjs).
const CDN='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
export const isPdf=f=>f.type==='application/pdf'||/\.pdf$/i.test(f.name);

export function loadPdfJs(){
 return new Promise((ok,no)=>{
  if(window.pdfjsLib)return ok(window.pdfjsLib);
  const s=document.createElement('script');s.src=CDN+'pdf.min.js';
  s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc=CDN+'pdf.worker.min.js';ok(window.pdfjsLib)};
  s.onerror=()=>no(new Error('pdfjs'));document.head.appendChild(s);
 });
}

// Render pages a..b (1-based, inclusive) to JPEG blobs, for scanned PDFs.
export async function renderPages(doc,a,b){
 const imgs=[];
 for(let i=a;i<=b;i++){
  const pg=await doc.getPage(i),vp=pg.getViewport({scale:1.5}),cv=document.createElement('canvas');
  cv.width=vp.width;cv.height=vp.height;
  await pg.render({canvasContext:cv.getContext('2d'),viewport:vp}).promise;
  imgs.push(await new Promise(r=>cv.toBlob(r,'image/jpeg',.85)));
 }
 return imgs;
}

// Text of one page in reading order. Two-column pages are read left column first, then right.
export async function pageText(pg){
 const w=pg.getViewport({scale:1}).width,tc=await pg.getTextContent(),it=tc.items.filter(x=>x.str.trim()),cut=w*.48;
 const left=it.filter(x=>x.transform[4]<cut),right=it.filter(x=>x.transform[4]>=cut);
 const lines=a=>{a=[...a].sort((p,q)=>q.transform[5]-p.transform[5]);const g=[];
  a.forEach(x=>{const l=g[g.length-1];if(l&&Math.abs(l.y-x.transform[5])<4)l.i.push(x);else g.push({y:x.transform[5],i:[x]})});
  return g.map(l=>l.i.sort((p,q)=>p.transform[4]-q.transform[4]).map(x=>x.str).join(' ')).join('\n')};
 const two=left.length>it.length*.25&&right.length>it.length*.25;
 return two?lines(left)+'\n\n'+lines(right):lines(it);
}
