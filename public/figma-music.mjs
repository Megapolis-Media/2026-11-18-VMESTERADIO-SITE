// Independent decoration transforms: no layout changes, no audio ownership.
export function propPose(name,l,t,phase=0){
 const wave=Math.sin(t*1.35+phase),slow=Math.sin(t*.85+phase),beat=Math.min(1,l.bass*.4+(l.pulse||0)*.8),voice=l.mid;
 const specs={vinyl:[slow*2,wave*5-voice*13,wave*2.5+voice*8,1+beat*.085],bauble:[wave*3,slow*4-beat*12,wave*4+beat*7,1+beat*.07],medallion:[0,wave*4-beat*12,slow*4+voice*7,1+beat*.10],microphone:[slow*2,wave*3,wave*2+voice*3,1+voice*.025],house:[0,0,0,1],note:[slow*3,wave*5-beat*8,wave*3,1+voice*.02],star:[0,wave*3,wave*4,1+l.treble*.06]};
 const [x,y,angle,scale]=specs[name]||specs.note;
 return{x,y,angle,scale,brightness:name==='house'?1:1+l.treble*.09};
}
export function windowGlow(l){return Math.min(1,Math.max(0,l.bass*.12+l.mid*.08+l.energy*.05+(l.pulse||0)*.9))}
export function isWindowPixel(r,g,b,a){return a>100&&r>210&&g>165&&b<170&&g>r*.66}
// Compressed radio has almost constant RMS. Measure changes in each real band
// against its own slow floor, rather than washing already-yellow windows white.
export class WindowEqualizer{
 constructor(){this.floor=[0,0,0];this.previous=[0,0,0];this.values=[0,0,0];this.ready=false}
 sample(l,dt){
  const input=l.raw||l,raw=[input.bass,input.mid,input.treble].map(v=>Number.isFinite(v)?v:0);
  dt=Math.max(.001,Math.min(.25,dt));
  if(!this.ready){this.floor=[...raw];this.previous=[...raw];this.ready=true}
  this.values=raw.map((v,i)=>{
   this.floor[i]+=(v-this.floor[i])*(1-Math.exp(-dt/.45));
   // Positive spectral flux follows attacks, then visibly releases. A slow
   // floor multiplied by 14 pinned compressed broadcasts at full brightness.
   const flux=Math.max(0,v-this.previous[i])*8;
   const accent=Math.max(0,v-this.floor[i])*3;
   const target=l.energy<.004?0:Math.min(1,flux+accent+(l.pulse||0)*.6);
   return Math.max(target,this.values[i]*Math.exp(-dt/.12));
  });
  this.previous=[...raw];return this.values;
 }
}
function imageLight(el){
 const direct=el.tagName==='IMG',img=direct?el:el.querySelector('img'),host=direct?el.parentElement:el;
 const canvas=document.createElement('canvas');canvas.className=direct?'music-prop-light':'music-house-windows';canvas.setAttribute('aria-hidden','true');canvas.width=canvas.height=384;canvas.style.zIndex='2';host.append(canvas);
 const equalizer=new WindowEqualizer(),house=el.classList.contains('family-gift-art');let prepared=false,mask=null;
 const windowPixels=[[],[],[]];
 function prepare(){if(prepared||!img.complete||!img.naturalWidth)return;canvas.height=Math.round(384*img.naturalHeight/img.naturalWidth);const ctx=canvas.getContext('2d',{willReadFrequently:true});
  try{ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=ctx.getImageData(0,0,canvas.width,canvas.height);for(let i=0;i<data.data.length;i+=4){const pixels=data.data;
    const lit=isWindowPixel(pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]);
    pixels[i]=255;pixels[i+1]=230;pixels[i+2]=120;pixels[i+3]=lit?255:0;
    if(house&&lit){
     const x=(i/4)%canvas.width,y=Math.floor(i/4/canvas.width);
     windowPixels[y<canvas.height*.41?1:x<canvas.width*.5?0:2].push(i);
    }
   }mask=data;ctx.putImageData(data,0,0);prepared=true}catch{canvas.hidden=true}
 }
 img.addEventListener('load',prepare);prepare();
 return (level,levels,dt=.016)=>{prepare();canvas.style.opacity=level.toFixed(3);el.dataset.windowLight=level.toFixed(3);
  if(house&&mask){const bands=equalizer.sample(levels,dt);if(levels.energy<=.004){canvas.style.opacity='0';return}
   for(let band=0;band<3;band++){
    const r=Math.round(42+213*bands[band]),g=Math.round(14+234*bands[band]),b=Math.round(2+170*bands[band]);
    for(const i of windowPixels[band]){mask.data[i]=r;mask.data[i+1]=g;mask.data[i+2]=b}
   }
   canvas.getContext('2d').putImageData(mask,0,0);canvas.style.mixBlendMode='normal';canvas.style.opacity=levels.energy>.004?'1':'0';const glow=Math.max(...bands);canvas.style.filter=glow>.025?`drop-shadow(0 0 ${1+glow*9}px rgba(255,184,45,${glow*.85}))`:'none';el.dataset.windowBands=bands.map(x=>x.toFixed(2)).join(',')}
  if(direct){for(const key of ['left','top','width','height','translate','rotate','scale'])canvas.style[key]=img.style[key];canvas.style.transformOrigin=getComputedStyle(img).transformOrigin;}
 };
}
export function installFigmaMusicMotion(){
 const selectors=[['.request-art','vinyl'],['.request-ball','bauble'],['.family-gift-art','house'],['.quiz-headphones','medallion'],['.medal-side','medallion'],['.headphones-art','medallion'],['.programme-microphone','microphone'],['.star-spark','star'],['.prize-note','note'],['.prize-orange','note'],['.chat-note','note'],['.chat-orange','note'],['.chat-chrome','note'],['.participation img','note'],['.figma-letter-art','medallion'],['.journey-standing','medallion'],['.journey-tube','bauble'],['.journey-seated','medallion'],['.hero-radio','vinyl'],['.hero-vinyl','vinyl'],['.hero-microphone','microphone'],['.hero-medallion','medallion'],['.hero-note,.hero-orange-note','note']];
 const props=new Map();
 const visible=new IntersectionObserver(entries=>{for(const e of entries){const p=props.get(e.target);if(p)p.visible=e.isIntersecting}},{rootMargin:'60px'});
 function discover(){for(const [selector,name]of selectors)for(const el of document.querySelectorAll(selector)){if(props.has(el))continue;el.classList.add('music-prop');props.set(el,{name,phase:props.size*1.7,visible:false,light:['house','microphone'].includes(name)?imageLight(el):null,baseFilter:getComputedStyle(el).filter});visible.observe(el)}for(const[el]of props)if(!el.isConnected){visible.unobserve(el);props.delete(el)}}
 discover();new MutationObserver(records=>{
  // Text-only changes (countdown, score and player labels) cannot add artwork.
  if(records.some(record=>[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1)))discover();
 }).observe(document.body,{childList:true,subtree:true});
 let previous=0,time=0;
 return (levels,now,paused)=>{if(!previous)previous=now;const dt=Math.min(.25,(now-previous)/1000);previous=now;if(!paused)time+=dt;
  for(const [el,p]of props){if(!p.visible)continue;if(paused){p.light?.(0,{energy:0,bass:0,mid:0,treble:0,pulse:0},dt);el.style.translate='none';el.style.rotate='none';el.style.scale='none';el.style.filter=p.baseFilter;continue}
   const r=propPose(p.name,levels,time,p.phase);el.style.translate=`${r.x.toFixed(2)}px ${r.y.toFixed(2)}px`;el.style.rotate=r.angle.toFixed(2)+'deg';el.style.scale=r.scale.toFixed(4);el.style.filter=`${p.baseFilter==='none'?'':p.baseFilter} brightness(${r.brightness.toFixed(3)})`;p.light?.(windowGlow(levels),levels,dt);
  }
 };
}
