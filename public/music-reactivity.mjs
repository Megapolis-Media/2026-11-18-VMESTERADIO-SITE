// Real PCM/spectrum input. Never route an unapproved cross-origin stream through Web Audio.
export const clamp=x=>Math.max(0,Math.min(1,x));
export function bands(time,freq,sampleRate,fftSize){
 let sum=0;for(const x of time)sum+=(x/128-1)**2;
 const energy=clamp(Math.sqrt(sum/time.length)*4);
 const band=(lo,hi)=>{let s=0,n=0;for(let i=Math.max(1,Math.floor(lo*fftSize/sampleRate));i<Math.min(freq.length,Math.ceil(hi*fftSize/sampleRate));i++){s+=freq[i]/255;n++}return n?clamp(s/n*.9):0};
 return{energy,bass:band(30,180),mid:band(180,2200),treble:band(2200,10000)};
}
export function smoothBands(current,target,dt){const out={};for(const k of ['energy','bass','mid','treble']){const tau=target[k]>current[k]?.055:.28;out[k]=current[k]+(target[k]-current[k])*(1-Math.exp(-Math.min(.1,dt)/tau))}return out}
// Slow baseline rejects steady loudness; attack follows actual audio transients.
export class MusicPulse{
 constructor(){this.floor=0;this.pulse=0;this.started=false}
 sample(l,dt){const signal=l.bass*.55+l.mid*.3+l.energy*.15;if(!this.started){this.floor=signal;this.started=true}this.floor+=(signal-this.floor)*(1-Math.exp(-Math.min(.1,dt)/1.1));this.pulse=Math.max(this.pulse*Math.exp(-dt/.16),clamp((signal-this.floor-.018)*7));if(l.energy<.002)this.pulse*=Math.exp(-dt*8);return this.pulse}
}
const zero=()=>({energy:0,bass:0,mid:0,treble:0});
// Only this supplied, CORS-verified station may use cross-origin PCM analysis.
export const stationAnalysisURL='https://m24m128.hostingradio.ru:8074/vkusnoitochkam24m128.mp3';
export const supportsStationAnalysis=url=>url===stationAnalysisURL;
export class RadioAnalysis{
 constructor(media){this.media=media;this.ctx=null;this.source=null;this.analyser=null;this.levels=zero();this.buffering=false;this.error=null;this.pending=null;let position=0;media.addEventListener('timeupdate',()=>{if(media.currentTime!==position&&!media.paused&&media.readyState>=2)this.buffering=false;position=media.currentTime});media.addEventListener('waiting',()=>{this.buffering=true});media.addEventListener('playing',()=>{this.buffering=false;if(this.ctx&&this.ctx.state!=='running')this.ctx.resume().catch(()=>{})})}
 unlock(){
  if(this.pending)return this.pending;
  const url=new URL(this.media.currentSrc||this.media.src,location.href);
  if(url.origin!==location.origin&&!(supportsStationAnalysis(url.href)&&this.media.crossOrigin==='anonymous')){this.error='cross-origin-analysis-disabled';return Promise.resolve(false)}
  try{const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return Promise.resolve(false);this.ctx??=new C();
   // Build the graph in the play gesture, before native media playback starts.
   if(!this.source){this.analyser=this.ctx.createAnalyser();this.analyser.fftSize=1024;this.analyser.smoothingTimeConstant=.35;this.source=this.ctx.createMediaElementSource(this.media);this.source.connect(this.analyser);this.analyser.connect(this.ctx.destination);this.time=new Uint8Array(1024);this.freq=new Uint8Array(512)}
   this.pending=Promise.resolve(this.ctx.resume()).then(()=>this.ctx.state==='running').catch(e=>{this.error=e.message;return false}).finally(()=>{this.pending=null});return this.pending;
  }catch(e){this.error=e.message;return Promise.resolve(false)}
 }
 sample(dt,disabled=false){let next=zero();const m=this.media;
  if(!disabled&&!document.hidden&&!m.paused&&!m.ended&&!m.muted&&m.volume>0&&m.readyState>=2&&!this.buffering&&this.ctx?.state==='running'&&this.analyser){this.analyser.getByteTimeDomainData(this.time);this.analyser.getByteFrequencyData(this.freq);next=bands(this.time,this.freq,this.ctx.sampleRate,1024)}
  this.raw=next;this.levels=smoothBands(this.levels,next,dt);return this.levels;
 }
}
export function objectResponse(name,l,t){
 const wave=Math.sin(t*3.8),beat=l.bass,voice=l.mid,shine=l.treble;
 const specs={radio:[0,-2*beat,beat*.8,1+beat*.009],vinyl:[0,-3*voice,wave*voice*3,1],microphone:[0,0,wave*voice*2,1],medallion:[0,-2*beat,wave*beat*2.5,1],note:[wave*voice*2,-7*beat,wave*voice*3,1],star:[0,-2*shine,wave*shine*3,1+shine*.015],bauble:[wave*beat*3,0,wave*beat*3.5,1],house:[0,0,0,1],snowman:[0,-2*beat,wave*voice,1]};
 const [x,y,angle,scale]=specs[name]||[0,0,0,1];return{x,y,angle,scale,rate:1+l.energy*.8,brightness:1+shine*.045};
}
// Compose the presented native frame, including shared high-resolution artwork.
// Move only isolated object cells; never deform a model or stretch an image.
export function heroMotionStrength(state){
 if(state?.phase!=='idle'||state.seeking||state.progress>.0005)return 0;
 const frame=1/(state.fps||24),time=state.displayedTime;
 // A phase change is only intent: the decoder must actually present idle.
 return Number.isFinite(time)&&time>=state.idleStart-frame*.5&&time<state.idleEnd&&Math.abs(state.time-time)<frame*1.5?1:0;
}
export function paintHeroObjects(ctx,video,regions,l,t,strength){
 const w=ctx.canvas.width,h=ctx.canvas.height;ctx.clearRect(0,0,w,h);
 if(!regions?.length||strength<=0||l.energy<.004||(video.readyState!==undefined&&video.readyState<2))return;
 // Compose the complete visible picture from ONE decoded frame. Transparent
 // moving patches over a separately advancing video produced temporal seams.
 ctx.drawImage(video,0,0,w,h);
 for(const {name,box} of regions){
  const[x0,y0,x1,y1]=box,x=x0*w,y=y0*h,cw=(x1-x0)*w,ch=(y1-y0)*h;
  const r=objectResponse(name,l,t),scale=r.scale;
  ctx.save();ctx.beginPath();ctx.rect(x,y,cw,ch);ctx.clip();ctx.fillStyle='#fff';ctx.fillRect(x,y,cw,ch);
  ctx.translate(x+cw/2+r.x*strength*w/960,y+ch*.72+r.y*strength*h/960);
  ctx.rotate(r.angle*strength*Math.PI/180);ctx.scale(1+(scale-1)*strength,1+(scale-1)*strength);
  ctx.drawImage(video,x*(video.videoWidth||w)/w,y*(video.videoHeight||h)/h,cw*(video.videoWidth||w)/w,ch*(video.videoHeight||h)/h,-cw/2,-ch*.72,cw,ch);ctx.restore();
 }
}
export function installMusicReactivity({radio,getRadio=()=>radio,actors=[],isPaused=()=>false,cinematic=()=>null,onFrame=()=>{}}){
 const analyses=new WeakMap();const analysisFor=m=>{if(!analyses.has(m))analyses.set(m,new RadioAnalysis(m));return analyses.get(m)};let last=performance.now(),lastPaint=0;const pulse=new MusicPulse();
 const house=actors.filter(a=>a.wrapper.dataset.prop==='house').map(a=>{const canvas=document.createElement('canvas');canvas.className='music-window-light';canvas.width=200;canvas.height=200;a.wrapper.querySelector('.prop-surface').append(canvas);const scratch=document.createElement('canvas');scratch.width=scratch.height=200;return{a,canvas,ctx:canvas.getContext('2d'),scratch:scratch.getContext('2d',{willReadFrequently:true})}});
 let heroLight=null,heroMotion=null,lastHeroPaint=0;
 function heroGlow(l,state,now){const film=document.querySelector('#cinematic-intro'),video=document.querySelector('#opening-film');if(!film||!video)return;
  const strength=heroMotionStrength(state),active=strength>0&&l.energy>=.004;
  if(!active&&(!heroMotion||heroMotion.dataset.active==='false'))return;
  if(!heroLight){heroMotion=document.createElement('canvas');heroMotion.className='music-hero-motion';heroMotion.style.zIndex='2';film.append(heroMotion);heroLight=document.createElement('canvas');heroLight.width=960;heroLight.height=960;heroLight.className='music-hero-light';heroLight.style.zIndex='3';film.append(heroLight)}
  const scale=1,width=Math.round(video.videoWidth*scale),height=Math.round(video.videoHeight*scale);if(width&&(heroMotion.width!==width||heroMotion.height!==height)){heroMotion.width=width;heroMotion.height=height}
  // Clear on the very next scroll/reduced-motion frame. Throttle only steady
  // idle compositing, never ownership handoff or portrait/landscape changes.
  if(active&&state?.phase==='idle'&&now-lastHeroPaint<1000/30)return;
  lastHeroPaint=now;
  paintHeroObjects(heroMotion.getContext('2d'),film.querySelector('.film-presented-frame')||video,state?.musicRegions,l,getRadio().currentTime||0,heroMotionStrength(state));
  heroMotion.dataset.active=String(active);
  const c=heroLight.getContext('2d');c.clearRect(0,0,960,960);const idle=strength>0;if(!idle||l.energy<.01)return;
  const mobile=state.variant==='portrait';const spots=mobile?[[.18,.15,l.bass],[.83,.15,l.treble],[.12,.42,l.mid],[.87,.42,l.bass],[.51,.08,l.treble]]:[[.13,.20,l.bass],[.88,.20,l.treble],[.12,.53,l.mid],[.88,.52,l.bass],[.50,.08,l.treble]];
  for(const[x,y,v]of spots){const g=c.createRadialGradient(x*960,y*960,0,x*960,y*960,55);g.addColorStop(0,`rgba(255,188,58,${v*.17})`);g.addColorStop(1,'rgba(255,188,58,0)');c.fillStyle=g;c.fillRect(x*960-55,y*960-55,110,110)}
 }
 function tick(now){const radio=getRadio(),analysis=analysisFor(radio),disabled=isPaused(),l=analysis.sample((now-last)/1000,disabled);l.pulse=pulse.sample(l,(now-last)/1000);last=now;const playing=!radio.paused&&!radio.ended&&!analysis.buffering;
  document.body.classList.toggle('radio-playing',playing);document.body.classList.toggle('music-motion-paused',disabled);document.body.dataset.musicEnergy=l.energy.toFixed(3);document.body.dataset.musicPulse=l.pulse.toFixed(3);document.body.dataset.musicAnalysis=analysis.analyser?'pcm':analysis.error||'locked';document.body.style.setProperty('--music-energy',l.energy.toFixed(3));
  const t=radio.currentTime||0;
  for(const a of actors){const v=a.actor.video;if(a.section.id==='hero'||!a.actor.active)continue;const r=objectResponse(a.wrapper.dataset.prop,l,t);v.style.transform=`translate(${r.x}px,${r.y}px) rotate(${r.angle}deg) scale(${r.scale})`;v.style.transformOrigin='50% 80%';v.style.filter='none';v.playbackRate=r.rate}
  document.body.dataset.musicContext=analysis.ctx?.state||'locked';
  onFrame({...l,raw:analysis.raw||zero()},now,disabled);try{heroGlow(l,cinematic()?.state,now)}catch{heroMotion?.remove();heroLight?.remove();heroMotion=null;heroLight=null}
  if(now-lastPaint>40){lastPaint=now;
   for(const h of house){h.ctx.clearRect(0,0,200,200);if(l.energy<.01||!h.a.actor.active||h.a.actor.video.readyState<2)continue;
    try{h.scratch.drawImage(h.a.actor.video,0,0,200,200);const d=h.scratch.getImageData(0,0,200,200);for(let i=0;i<d.data.length;i+=4){const r=d.data[i],g=d.data[i+1],b=d.data[i+2];const yellow=r>180&&g>145&&b<155&&g>r*.59;d.data[i]=255;d.data[i+1]=204;d.data[i+2]=65;d.data[i+3]=yellow?Math.round((.2*l.bass+.5*l.mid)*150):0}h.ctx.putImageData(d,0,0)}catch{h.canvas.hidden=true}
   }
  }
  requestAnimationFrame(tick);
 }
 const resume=()=>{const m=getRadio(),a=analysisFor(m);if(!m.paused&&a.ctx&&a.ctx.state!=='running')a.unlock()};document.addEventListener('pointerdown',resume,{passive:true});
 requestAnimationFrame(tick);return {unlock:()=>analysisFor(getRadio()).unlock()};
}
