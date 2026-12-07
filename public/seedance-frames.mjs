// iOS uses the original Seedance film frames: no autoplay permission, video
// decoder contention or model substitution. A bounded decoded-frame cache.
const actors=new Set(),cache=new Map();let manifestPromise,clockStarted=false;
const manifest=()=>manifestPromise??=fetch('/assets/frames/manifest.json?v=winter-sound-1').then(r=>{if(!r.ok)throw Error('Frame manifest');return r.json()});
const key=(meta,n)=>meta.path+String(n).padStart(3,'0')+'.webp?v=winter-sound-1';
function request(meta,n){
 n=Math.max(0,Math.min(meta.count-1,n));const url=key(meta,n);let item=cache.get(url);
 if(item){item.used=performance.now();return item.promise}
 item={image:null,used:performance.now(),promise:null};cache.set(url,item);
 item.promise=new Promise((resolve,reject)=>{const img=new Image();img.decoding='async';img.onload=async()=>{try{await img.decode()}catch{}item.image=img;resolve(img);trim()};img.onerror=()=>{cache.delete(url);reject(Error('Frame unavailable'))};img.src=url});return item.promise;
}
function trim(){
 const ready=[...cache.entries()].filter(([,v])=>v.image).sort((a,b)=>a[1].used-b[1].used);
 // 64 square frames ~48 MB; fewer when the portrait intro is playing.
 let bytes=ready.reduce((n,[,v])=>n+v.image.naturalWidth*v.image.naturalHeight*4,0);
 while(ready.length>64||bytes>64*1024*1024){const [k,v]=ready.shift();bytes-=v.image.naturalWidth*v.image.naturalHeight*4;cache.delete(k)}
}
function tick(now){for(const actor of actors)actor.update(now);requestAnimationFrame(tick)}
export class FrameActor{
 constructor(video){
  this.video=video;this.canvas=document.createElement('canvas');this.canvas.className='seedance-canvas';this.canvas.setAttribute('aria-hidden','true');this.canvas.hidden=true;video.after(this.canvas);this.ctx=this.canvas.getContext('2d',{alpha:false});this.mode='hold';this.active=true;this.ready=false;this.meta=null;this.time=0;this.target=0;this.lastTick=0;this.lastDrawn=-1;this.loading=null;this.error=null;this.pending=false;this.backend='seedance-frames';actors.add(this);if(!clockStarted){clockStarted=true;requestAnimationFrame(tick)}
 }
 dispose(){actors.delete(this);this.canvas.remove();this.mode='hold';this.active=false;this.onEnded=null}
 get end(){return this.meta?(this.meta.count-1)/this.meta.fps:4}
 get currentTime(){return this.time}
 async load(){
  if(this.loading)return this.loading;
  this.loading=(async()=>{const all=await manifest();const src=this.video.dataset.src||this.video.getAttribute('src');const name=src.split('?')[0].split('/').pop().replace('.mp4','');this.meta=all[name];if(!this.meta)throw Error('Unknown Seedance sequence');this.canvas.width=this.meta.width;this.canvas.height=this.meta.height;await request(this.meta,0);this.ready=true;this.draw(0);this.warm(0);return true})().catch(e=>{this.error=e;this.loading=null;return false});return this.loading;
 }
 warm(n){if(!this.meta)return;for(let d=1;d<=6;d++)request(this.meta,(n+d)%this.meta.count).catch(()=>{})}
 async prepare(){if(!await this.load())return false;await Promise.all([1,2,3,4,5,6].map(n=>request(this.meta,n)));return true}
 draw(n){
  if(!this.meta)return false;n=Math.max(0,Math.min(this.meta.count-1,n));const item=cache.get(key(this.meta,n));
  if(!item?.image){request(this.meta,n).then(()=>{if(this.mode==='scrub'||this.mode==='hold')this.draw(Math.round(this.target*this.meta.fps))}).catch(()=>{});return false}
  item.used=performance.now();if(n!==this.lastDrawn){this.ctx.drawImage(item.image,0,0);this.lastDrawn=n;this.canvas.dataset.frame=String(n)}
  this.video.style.visibility='hidden';this.canvas.hidden=false;this.canvas.style.visibility=this.active?'visible':'hidden';this.canvas.dataset.playback=this.mode;this.warm(n);return true;
 }
 seek(progress){this.mode='scrub';this.target=this.end*Math.max(0,Math.min(1,progress));this.time=this.target;if(this.ready)this.draw(Math.round(this.time*this.meta.fps));else this.load()}
 hold(){this.mode='hold';this.target=this.time;this.lastTick=0}
 loop(){if(this.mode!=='loop'){this.mode='loop';this.lastTick=0}this.load()}
 async playOnce(onEnded){if(!await this.prepare())return false;this.time=0;this.target=0;this.draw(0);this.mode='once';this.onEnded=onEnded;this.lastTick=0;return true}
 visibility(active){this.active=active;this.canvas.style.visibility=active?'visible':'hidden';if(!active)this.lastTick=0}
 update(now){
  if(!this.active||!this.ready||document.hidden||!['loop','once'].includes(this.mode)){this.lastTick=0;return}
  const dt=this.lastTick?Math.min(.05,(now-this.lastTick)/1000):0;this.lastTick=now;let next=this.time+dt;
  if(this.mode==='loop'&&next>this.end)next%=this.end;
  const n=Math.min(this.meta.count-1,Math.floor(next*this.meta.fps));
  if(this.draw(n)){this.time=next;this.target=next}
  if(this.mode==='once'&&this.time>=this.end){this.hold();this.onEnded?.()}
 }
}
export const frameCacheStats=()=>({decoded: [...cache.values()].filter(v=>v.image).length,actors:actors.size});
