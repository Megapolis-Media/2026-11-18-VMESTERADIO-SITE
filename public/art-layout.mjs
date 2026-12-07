// A single fit rule for every decorative raster/canvas: uniform scale, never X/Y stretch.
export function fitCrop(slot,source,box=[0,0,1,1]){
 const [x0,y0,x1,y1]=box,cw=source.width*(x1-x0),ch=source.height*(y1-y0);
 const scale=Math.min(slot.width/cw,slot.height/ch);
 return {width:source.width*scale,height:source.height*scale,left:(slot.width-cw*scale)/2-x0*source.width*scale,top:(slot.height-ch*scale)/2-y0*source.height*scale,scale};
}
export const artCrops=[
 ['.chrome-note',[.20724,.28379,.25724,.41515]],
 ['.request-ball',[.26128,.00027,.76143,.90533]],
 ['.prize-figure,.journey-seated',[.585,.548,.895,.918]],
 ['.art-slot:has(.programme-microphone)',[.22,.025,.75,.98]]
];
export function installArtLayout(){
 const seen=new WeakSet();
 function crop(el,box){if(seen.has(el))return;const img=el.querySelector('img');if(!img)return;seen.add(el);el.dataset.artFit='crop';
  const fit=()=>{if(!img.naturalWidth||!el.clientWidth||!el.clientHeight)return;const r=fitCrop({width:el.clientWidth,height:el.clientHeight},{width:img.naturalWidth,height:img.naturalHeight},box);
   img.dataset.artFit='uniform';Object.assign(img.style,{position:'absolute',maxWidth:'none',width:r.width+'px',height:r.height+'px',left:r.left+'px',top:r.top+'px',objectFit:'contain'});
   el.dataset.artRatio=(img.naturalWidth/img.naturalHeight).toFixed(6);
  };new ResizeObserver(fit).observe(el);img.addEventListener('load',fit);fit();
 }
 function discover(){
  for(const [selector,box] of artCrops)document.querySelectorAll(selector).forEach(el=>crop(el,box));
  document.querySelectorAll('.figma-object img,.music-prop img,img.music-prop,.quiz-result-art img,.journey-standing img,.journey-tube img,.radio-crop img').forEach(img=>{img.dataset.artFit='uniform';img.style.objectFit='contain'});
 }
 discover();new MutationObserver(records=>{if(records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1)))discover()}).observe(document.body,{childList:true,subtree:true});
}
