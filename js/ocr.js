// On-device OCR of Runna screenshots with Tesseract.js (loaded on demand from jsDelivr, pinned version).
// The screenshots never leave the device. The first use downloads the OCR engine and English data (about 10 MB, then cached).
import {prepareImage,PASSES,BAND,scaleFor,ocrLines} from './runna.js';
const SRC='https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';

function loadTesseract(){
 return new Promise((ok,no)=>{
  if(window.Tesseract)return ok(window.Tesseract);
  const s=document.createElement('script');s.src=SRC;
  s.onload=()=>window.Tesseract?ok(window.Tesseract):no(new Error('tess'));
  s.onerror=()=>no(new Error('tess'));document.head.appendChild(s);
 });
}

// Read each screenshot; returns [{lines}] for parseRunna. progress(text) reports what is happening.
export async function ocrScreenshots(files,progress=()=>{}){
 progress('Loading the text reader. The first time this downloads about 10 MB.');
 const T=await loadTesseract();
 let worker;
 try{worker=await T.createWorker('eng')}catch(e){throw new Error('tess')}
 const images=[];
 try{
  await worker.setParameters({tessedit_pageseg_mode:'11',user_defined_dpi:'300'}); // sparse text: short labels spread over the screen
  for(let k=0;k<files.length;k++){
   progress(`Reading screenshot ${k+1} of ${files.length}…`);
   let bmp;try{bmp=await createImageBitmap(files[k])}catch(e){throw new Error('image')}
   const cv=document.createElement('canvas');cv.width=bmp.width;cv.height=bmp.height;
   const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(bmp,0,0);bmp.close&&bmp.close();
   const scale=scaleFor(cv.width),p=prepareImage(ctx.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height,scale);
   const pc=document.createElement('canvas');pc.width=p.w;pc.height=p.h;
   pc.getContext('2d').putImageData(new ImageData(p.data,p.w,p.h),0,0);
   const lines=[];
   for(const pass of PASSES){
    const rectangle={left:Math.round(pass.x0*p.w),top:Math.round(BAND.y0*p.h),width:Math.round((pass.x1-pass.x0)*p.w),height:Math.round((BAND.y1-BAND.y0)*p.h)};
    const {data}=await worker.recognize(pc,{rectangle},{blocks:true});
    lines.push(...ocrLines(data,pass.name,scale));
   }
   images.push({w:cv.width,h:cv.height,lines});
  }
 }finally{await worker.terminate()}
 return images;
}
