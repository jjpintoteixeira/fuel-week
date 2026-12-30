// Client for the local backend (server.js), which calls Claude with the key kept server-side.
// Same shape as the old claude.ai `sample.json(prompt, {images, modelTier})`; errors are thrown as {code}.
const MAX_EDGE=1568; // longer edges are downscaled by the API anyway; resizing here keeps uploads small

async function toImagePart(blob){
 let bmp;
 try{bmp=await createImageBitmap(blob)}catch(e){throw{code:'bad_image'}}
 const s=Math.min(1,MAX_EDGE/Math.max(bmp.width,bmp.height));
 const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*s);cv.height=Math.round(bmp.height*s);
 cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
 bmp.close&&bmp.close();
 return{media_type:'image/jpeg',data:cv.toDataURL('image/jpeg',.85).split(',')[1]};
}

export async function json(prompt,opt={}){
 const list=opt.images?(Array.isArray(opt.images)?opt.images:[opt.images]):[];
 const images=[];for(const b of list)images.push(await toImagePart(b));
 let res;
 try{res=await fetch('api/json',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({prompt,images,tier:opt.modelTier||'default'})})}
 catch(e){throw{code:'offline'}}
 const j=await res.json().catch(()=>({error:'bad_response'}));
 if(!res.ok)throw{code:j.error||'server_error',message:j.message};
 return j.result;
}

// Plain-language message for an error thrown by json().
export function errText(e,fallback){
 const c=e&&e.code;
 if(c==='offline')return'Cannot reach the Fuel Week server. Start it with "npm start" and open the page from it.';
 if(c==='not_configured')return'The server has no Anthropic credentials yet. See the README to sign in or set an API key.';
 if(c==='rate_limited')return'Usage limit reached. Try again later.';
 if(c==='bad_image')return'That image format could not be opened. Try a JPEG or PNG screenshot.';
 if(c==='refused')return'Claude declined to read that file.';
 return fallback;
}
