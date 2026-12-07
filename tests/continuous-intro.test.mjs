// Native image loading is asynchronous; movie-state fixtures keep artwork pending.
globalThis.Image=class {complete=false;naturalWidth=0};
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {installCinematicIntro} from '../public/cinematic-intro.mjs';
class Element extends EventTarget{
 constructor(tag='div'){super();this.tagName=tag;this.children=[];this.style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};this.dataset={};this.hidden=false;this.paused=true;this.readyState=4;this.duration=10;this._time=0;this.plays=[];this.classList=new Set();this.classList.remove=(...x)=>x.forEach(s=>this.classList.delete(s));}
 setAttribute(k,v){this[k]=v}getAttribute(k){return this[k]||null}append(n){this.children.push(n)}prepend(n){this.children.unshift(n)}
 querySelector(){return this.copy}load(){queueMicrotask(()=>this.dispatchEvent(new Event('loadeddata')))}
 get currentTime(){return this._time}set currentTime(t){this._time=t;this.seeking=true;queueMicrotask(()=>{this.seeking=false;this.dispatchEvent(new Event('seeked'))})}
 // Native playback advances without dispatching a seek operation.
 advance(t){this._time=t}
 play(){this.plays.push({muted:this.muted,time:this.currentTime});this.paused=false;return Promise.resolve()}
 pause(){this.paused=true}
}
let handlers,body,primary,mute,hero,player,header,controls;
function setup({idle=false,continuous=false}={}){
 handlers={};body=new Element();body.classList.add('cinematic-running');primary=new Element();mute=new Element();hero=new Element();hero.copy=new Element();player=new Element();header=new Element();controls=new Element();
 globalThis.document={hidden:false,body,createElement:t=>new Element(t),querySelector:s=>({'#intro-sound':primary,'#effects-mute':mute,'.header':header,'.intro-sound-control':controls}[s]),addEventListener:(n,f)=>(handlers[n]??=[]).push(f)};
 globalThis.addEventListener=document.addEventListener;globalThis.innerWidth=375;globalThis.scrollY=0;globalThis.scrollTo=()=>{globalThis.scrollY=0};
 const extra=continuous?{end:13,continuousIdle:true,idleStart:5,idleEnd:8,scrollStart:9,scrollKnots:[[0,9],[.12,9.5],[1,13]],idleSourceFrames:Array.from({length:73},(_,n)=>216+Math.round(12*Math.sin(Math.PI*n/72)**2))}:idle?{idleStart:241/24,idleEnd:313/24,idleSourceFrames:Array.from({length:73},(_,n)=>120-Math.round(12*Math.sin(Math.PI*n/72)**2))}:{};
 globalThis.fetch=async()=>({ok:true,json:async()=>({portrait:{file:'p.mp4',poster:'p.png',fps:24,join:5,end:10,...extra},landscape:{file:'l.mp4',poster:'l.png',fps:24,join:5,end:10,...extra}})});
}
const settle=()=>new Promise(r=>setImmediate(r));
async function mount(extra={}){
 const sound={enabled:false,onChange(){},enable(){this.enabled=true;this.onChange();return Promise.resolve(true)},disable(){this.enabled=false;this.onChange()},stopAll(){}};
 const c=installCinematicIntro({hero,player,sound,getGeometry:()=>({mobile:true,width:375,heroHeight:690,heroTop:82,prizeTop:772}),disabled:true,...extra});await settle();return{c,sound,movie:body.children[0].children[0],layer:body.children[0]};
}
test('sound replay synchronously calls unmuted native play before cue decoding',async()=>{
 setup();const order=[];const {c,movie}=await mount({onAudioStart:()=>order.push('focus')});const play=movie.play.bind(movie);movie.play=()=>{order.push('play');return play()};primary.onclick();assert.equal(movie.muted,false);assert.equal(movie.plays.at(-1).muted,false);assert.deepEqual(order,['focus','play']);assert.equal(c.active,true);c.finish();
});
test('intro ends on shared frame with the same visible video surface; scroll continues it',async()=>{
 setup();const {c,movie,layer}=await mount();c.start();await settle();movie.advance(5);c.update();await settle();assert.equal(c.active,false);assert.equal(layer.hidden,false);assert.equal(c.ownsScene,true);assert.equal(movie.currentTime,5);assert.equal(body.classList.has('cinematic-running'),false);
 globalThis.scrollY=386;c.update();await settle();assert.equal(movie.currentTime,7.5);assert.equal(body.children[0].children[0],movie);assert.equal(movie.paused,true);
});
test('early scroll skips opening and converges to the correct continuation frame',async()=>{
 setup();const {c,movie}=await mount({disabled:false});globalThis.scrollY=386;c.update();await settle();c.update();await settle();assert.equal(c.active,false);assert.equal(movie.currentTime,7.5);assert.equal(movie.muted,true);
});
test('radio focus ends opening sound without replacing the film or radio element',async()=>{
 setup();const {c,movie,layer}=await mount();primary.onclick();c.finish();await settle();assert.equal(movie.muted,true);assert.equal(movie.paused,true);assert.equal(layer.hidden,false);assert.equal(c.ownsScene,true);
});
test('mute and hidden tab stop audible media',async()=>{
 setup();const {c,movie,sound}=await mount();primary.onclick();mute.onclick();assert.equal(movie.muted,true);assert.equal(sound.enabled,false);document.hidden=true;for(const f of handlers.visibilitychange)f();assert.equal(movie.paused,true);assert.equal(c.active,true);
});
test('hero waits in a silent native idle loop on the same video surface',async()=>{
 setup({idle:true});const {c,movie,layer}=await mount({disabled:false});movie.advance(5);c.update();await settle();
 assert.equal(c.state.phase,'idle');assert.equal(movie.currentTime,241/24);assert.equal(movie.paused,false);assert.equal(movie.muted,true);
 movie.advance(313/24);await settle();c.update();await settle();assert.equal(movie.currentTime,241/24);assert.equal(layer.children.length,1);
 c.update({paused:true});await settle();assert.equal(movie.currentTime,5);assert.equal(movie.paused,true);assert.equal(c.state.phase,'scroll');
 c.update({paused:false});await settle();assert.equal(c.state.phase,'idle');assert.equal(movie.paused,false);
});
test('single-take intro enters its adjacent living range without seek, pause or surface replacement',async()=>{
 setup({continuous:true});const {c,movie,layer}=await mount({disabled:false});
 movie.advance(5.04);await settle();const count=c.state.transport.writes;
 c.update();await settle();
 assert.equal(c.state.phase,'idle');assert.equal(movie.currentTime,5.04);
 assert.equal(movie.paused,false);assert.equal(c.state.transport.writes,count);
 assert.equal(layer.children.length,1);assert.equal(layer.children[0],movie);
});
test('scroll leaves the displayed idle pose and reverse returns to the shared anchor',async()=>{
 setup({idle:true});const {c,movie}=await mount({disabled:false});movie.advance(5);c.update();await settle();
 movie.advance(277/24);await settle();globalThis.scrollY=8;c.update();await settle();
 assert.equal(c.state.phase,'scroll');assert.equal(movie.currentTime,108/24);assert.equal(movie.paused,true);
 globalThis.scrollY=386;c.update();await settle();assert.equal(movie.currentTime,7.5);
 globalThis.scrollY=0;c.update();assert.equal(c.state.phase,'scroll');await settle();c.update();await settle();assert.equal(c.state.phase,'idle');assert.equal(movie.currentTime,241/24);
});
test('sound activation during the opening does not restart the picture',async()=>{
 setup();const {c,movie}=await mount({disabled:false});movie.advance(2.25);await settle();primary.onclick();
 assert.equal(movie.currentTime,2.25);assert.equal(movie.muted,false);assert.equal(movie.plays.at(-1).time,2.25);c.finish();
});


test('fallback child cannot leak through the film during idle, forward or reverse scroll',async()=>{
 setup({idle:true});const fallback=new Element();fallback.style.visibility='visible';const child=new Element('video');child.style.visibility='visible';fallback.append(child);
 const {c,movie}=await mount({disabled:false,fallbackLayers:[fallback]});
 assert.equal(fallback.hidden,true,'film must remove fallback from layout, not only hide inherited visibility');
 movie.advance(5);c.update();await settle();
 for(const y of [8,386,772,400,0]){globalThis.scrollY=y;c.update();await settle();assert.equal(fallback.hidden,true);}
 movie.dispatchEvent(new Event('error'));assert.equal(fallback.hidden,false,'fallback must return only when film fails');assert.equal(c.ownsScene,false);
});

test('loading does not show the final hero before the intro is ready',async()=>{
 setup();let resolveManifest;globalThis.fetch=()=>new Promise(r=>{resolveManifest=r});
 const pending=mount({disabled:false});await settle();
 assert.equal(hero.copy.style.opacity,'0');assert.equal(player.inert,true);
 resolveManifest({ok:true,json:async()=>({portrait:{file:'p.mp4',poster:'p.png',entry:'first.png',fps:24,join:5,end:10}})});
 const {c,movie}=await pending;await settle();assert.equal(c.active,true);assert.equal(movie.currentTime,0);c.finish();
});

test('sound controls present exactly one action and restore it after muting',async()=>{
 setup();const {c,movie}=await mount({disabled:false});
 assert.equal(primary.hidden,false);assert.equal(mute.hidden,true);
 primary.onclick();assert.equal(primary.hidden,true);assert.equal(mute.hidden,false);
 assert.equal(movie.muted,false);
 mute.onclick();assert.equal(primary.hidden,false);assert.equal(mute.hidden,true);assert.equal(movie.muted,true);c.finish();
});

test('recovery after an asset failure again gives the film exclusive scene ownership',async()=>{
 setup();const fallback=new Element();const {c,movie}=await mount({fallbackLayers:[fallback]});
 movie.dispatchEvent(new Event('error'));assert.equal(fallback.hidden,false);
 c.start();await settle();assert.equal(c.ownsScene,true);assert.equal(fallback.hidden,true);c.finish();
});

test('opening hides website chrome until its camera settles, then restores interaction',async()=>{
 setup();const {c,movie}=await mount({disabled:false});
 assert.equal(header.style.opacity,'0');assert.equal(header.inert,true);assert.equal(controls.inert,true);assert.equal(hero.copy.inert,true);
 movie.advance(2);c.update();assert.equal(header.style.opacity,'0');
 movie.advance(4.9);c.update();assert.ok(Number(header.style.opacity)>.95);
 movie.advance(5);c.update();await settle();assert.equal(header.inert,false);assert.equal(controls.inert,false);assert.equal(hero.copy.inert,false);
});
test('tapping snow unlocks audio without rewinding; clicking a functional control cannot steal focus',async()=>{
 setup();let focuses=0;const {c,movie}=await mount({disabled:false,onAudioStart:()=>focuses++});
 movie.advance(2.25);await settle();
 for(const f of handlers.pointerdown)f({target:{closest:()=>true}});
 assert.equal(movie.muted,true);assert.equal(focuses,0);
 for(const f of handlers.pointerdown)f({target:{closest:()=>null}});
 assert.equal(movie.muted,false);assert.equal(movie.currentTime,2.25);assert.equal(focuses,1);c.finish();
});

test('a fast first wheel movement past preparation goes directly to the correct scroll pose',async()=>{
 setup({continuous:true});const {c,movie}=await mount({disabled:false});
 movie.advance(5);c.update();await settle();movie.advance(6.5);await settle();
 globalThis.scrollY=100;c.update();await settle();
 assert.equal(c.state.phase,'scroll');assert.ok(movie.currentTime>9.5,'must not rewind to the sampled idle pose');
});

test('radio audio focus mutes the film without skipping its visual camera movement',async()=>{
 setup();const {c,movie}=await mount({disabled:false});primary.onclick();movie.advance(4.5);await settle();
 c.silence();assert.equal(movie.muted,true);assert.equal(movie.currentTime,4.5);assert.equal(c.active,true);assert.equal(movie.paused,false);c.finish();
});

test('opening exposes a sound gesture without player controls and does not restart the film',async()=>{
 setup({continuous:true});const {c,movie}=await mount({disabled:false});
 const hint=body.children.find(e=>e.className==='intro-audio-hint');
 assert.equal(hint.hidden,false);assert.equal(movie.controls,false);
 movie.advance(2.4);hint.onclick();
 assert.equal(movie.currentTime,2.4);assert.equal(movie.muted,false);assert.equal(hint.hidden,true);
 c.finish();assert.equal(hint.hidden,true);
});

test('skipping a near-camera opening hides that frame until the scroll pose is presented',async()=>{
 setup();const {c,movie,layer}=await mount({disabled:false});
 movie.advance(1.3);c.update();
 globalThis.scrollY=386;c.update();
 assert.equal(layer.style.visibility,'hidden','opening must not flash at a different page position while seek is pending');
 await settle();c.update();await settle();
 assert.equal(layer.style.visibility,'visible');assert.equal(c.state.displayedProgress,.5);
});

test('opening a deep page never plays the introduction over the footer',async()=>{
 setup();globalThis.scrollY=5000;const {c,movie,layer}=await mount({disabled:false});
 c.update();await settle();c.update();
 assert.equal(c.active,false);assert.equal(movie.plays.length,0);assert.equal(layer.hidden,true);
 assert.equal(header.inert,false);assert.equal(player.inert,false);
});


test('backgrounding an intro pauses its exact pose and resumes it on return',async()=>{
 setup({continuous:true});const {c,movie}=await mount({disabled:false});movie.advance(2.25);c.update();
 document.hidden=true;for(const f of handlers.visibilitychange)f();await settle();
 assert.equal(movie.currentTime,2.25,'tab hiding must not seek to the final hero');assert.equal(movie.paused,true);assert.equal(c.active,true);
 document.hidden=false;for(const f of handlers.visibilitychange)f();await settle();
 assert.equal(movie.currentTime,2.25);assert.equal(movie.paused,false);assert.equal(c.active,true);c.finish();
});
test('a page loaded in a background tab waits to show the opening in foreground',async()=>{
 setup({continuous:true});document.hidden=true;const {c,movie}=await mount({disabled:false});
 assert.equal(movie.plays.length,0,'do not spend or skip the intro in a hidden tab');assert.equal(movie.currentTime,0);
 document.hidden=false;for(const f of handlers.visibilitychange)f();await settle();
 assert.equal(c.active,true);assert.equal(movie.paused,false);assert.equal(movie.currentTime,0);c.finish();
});

test('silent Figma intro never requests audio focus and retains the same film on finish',async()=>{
 setup({continuous:true});let focus=0;const {c,movie,layer}=await mount({disabled:false,allowSound:false,sceneClass:'figma-film-active',onAudioStart:()=>focus++});
 primary.onclick();for(const f of handlers.pointerdown)f({target:{closest:()=>false}});
 assert.equal(focus,0);assert.equal(movie.muted,true);assert.equal(body.classList.has('figma-film-active'),true);
 movie.advance(5.04);c.update();await settle();assert.equal(c.state.phase,'idle');assert.equal(layer.children[0],movie);assert.equal(body.style['--intro-paper'],'0');
});
test('pausing idle does not strand a fixed character over later page sections',async()=>{
 setup({continuous:true});const {c,movie,layer}=await mount();c.update({paused:true});await settle();const held=movie.currentTime;globalThis.scrollY=772;c.update({paused:true});await settle();c.update({paused:true});await settle();
 assert.equal(movie.currentTime,held,'disabled motion must not keep seeking the ride');assert.equal(movie.paused,true);assert.equal(layer.style.position,'absolute');assert.equal(layer.hidden,true,'paused figure leaves the viewport with its document section');
 c.update({paused:false});await settle();assert.equal(movie.currentTime,13,'resuming catches up to the current scroll position');
});

test('a browser exposing rVFC without delivering callbacks still finishes intro and scrubs both ways',async()=>{
 setup({continuous:true});
 const create=document.createElement;document.createElement=tag=>{const el=create(tag);if(tag==='video')el.requestVideoFrameCallback=()=>1;return el};
 const {c,movie,layer}=await mount({disabled:false});
 movie.advance(5.04);c.update();await settle();assert.equal(c.state.phase,'idle');
 globalThis.scrollY=386;c.update();await settle();c.update();
 assert.ok(c.state.displayedTime>9.5);assert.equal(c.state.displayedProgress,.5);assert.equal(layer.style.visibility,'visible');
 globalThis.scrollY=772;c.update();await settle();c.update();assert.equal(c.state.displayedProgress,1);
 globalThis.scrollY=386;c.update();await settle();c.update();assert.equal(c.state.displayedProgress,.5);
 globalThis.scrollY=0;c.update();await settle();c.update();await settle();assert.equal(c.state.phase,'idle');
});

test('a stalled decoder cannot pin an opening vortex over later page sections',async()=>{
 setup({continuous:true});const {c,movie,layer}=await mount({disabled:false});
 movie.advance(1);c.update();globalThis.scrollY=5000;c.update();
 assert.equal(layer.style.visibility,'hidden');
 await settle();c.update();assert.equal(layer.hidden,true);assert.equal(c.active,false);
});


test('default audible intro falls back to muted on autoplay denial without skipping or rewinding',async()=>{
 setup({continuous:true});const create=document.createElement;
 document.createElement=tag=>{const el=create(tag);if(tag==='video'){const play=el.play.bind(el);el.play=()=>{const result=play();return el.muted?result:Promise.reject(new Error('NotAllowedError'))}}return el};
 const {c,movie}=await mount({disabled:false,autoplaySound:true});await settle();
 assert.equal(movie.plays[0].muted,false);assert.equal(movie.plays.at(-1).muted,true);
 assert.equal(c.state.phase,'intro');assert.equal(movie.paused,false);
 movie.advance(2.25);await settle();
 // The next actual gesture is allowed, and starts at the displayed timestamp.
 movie.play=Element.prototype.play;
 for(const f of handlers.pointerdown)f({target:{closest:()=>null}});
 assert.equal(movie.muted,false);assert.equal(movie.currentTime,2.25);c.finish();
});
test('explicit intro mute survives later page taps',async()=>{
 setup();const {c,movie}=await mount({disabled:false,autoplaySound:true});
 assert.equal(movie.plays[0].muted,false);mute.onclick();
 for(const f of handlers.pointerdown)f({target:{closest:()=>null}});
 assert.equal(movie.muted,true);c.finish();
});
test('autoplay denial keeps the sound preference ON; only the visitor switches it OFF',async()=>{
 setup();const create=document.createElement;
 document.createElement=tag=>{const el=create(tag);if(tag==='video'){const play=el.play.bind(el);el.play=()=>el.muted?play():Promise.reject(new Error('NotAllowedError'))}return el};
 const {c,movie,layer}=await mount({disabled:false,autoplaySound:true});await settle();
 const toggle=body.children.find(el=>el.className==='intro-audio-hint');
 assert.equal(toggle.getAttribute('aria-pressed'),'true');assert.equal(toggle.dataset.pending,'true');assert.equal(layer.dataset.audioState,'blocked');
 toggle.onclick();assert.equal(toggle.getAttribute('aria-pressed'),'false');assert.equal(layer.dataset.audioState,'muted');
 movie.play=Element.prototype.play;
 for(const f of handlers.click)f({target:{closest:()=>null}});
 assert.equal(movie.muted,true);
 toggle.onclick();assert.equal(movie.muted,false);assert.equal(toggle.getAttribute('aria-pressed'),'true');c.finish();
});
test('default intro sound yields to playing radio and the admin sound switch',async()=>{
 setup();let focuses=0;let x=await mount({disabled:false,autoplaySound:true,isAudioPlaying:()=>true,onAudioStart:()=>focuses++});
 assert.equal(x.movie.muted,true);primary.onclick();assert.equal(focuses,0);x.c.finish();
 setup();globalThis.window={vmesteSettings:{sound:false}};
 try{x=await mount({disabled:false,autoplaySound:true});assert.equal(x.movie.muted,true);x.c.finish()}finally{delete globalThis.window}
});

test('native-resolution scene keeps the same pixels and aperture across intro, idle and scroll capture',async()=>{
 setup({continuous:true});const fetchMeta=fetch;
 globalThis.fetch=async()=>{const r=await fetchMeta(),m=await r.json();for(const v of Object.values(m))v.musicRegions=[{name:'vinyl',box:[.69,.025,.98,.29]}];return{ok:true,json:async()=>m}};
 const create=document.createElement;
 document.createElement=tag=>{const el=create(tag);if(tag==='video'){el.videoWidth=1440;el.videoHeight=2560}if(tag==='canvas'){el.calls=[];el.getContext=()=>({drawImage(...args){el.calls.push(args)},clearRect(){}})}return el};
 const {c,movie,layer}=await mount({disabled:false});
 movie.advance(4.999);c.update();const before={...layer.style};
 movie.advance(5.001);c.update();await settle();movie.advance(5.04);c.update();
 const canvas=layer.children.find(e=>e.className==='film-presented-frame');
 assert.equal(c.state.phase,'idle');assert.equal(canvas.width,1440);assert.equal(canvas.height,2560);
 assert(canvas.calls.length>1);assert(canvas.calls.every(([source,x,y,w,h])=>source===movie&&x===0&&y===0&&w===1440&&h===2560),'no still-image replacement or per-object refit at the seam');
 assert(Math.abs(parseFloat(before.width)-parseFloat(layer.style.width))<.01);
 assert(Math.abs(parseFloat(before.top)-parseFloat(layer.style.top))<.01);
 const props=body.children.find(e=>e.className==='film-hero-props');
 assert(props.calls.length>0);assert(props.calls.every(([source])=>source===canvas),'scroll decorations must come from the exact visible native frame');
 globalThis.scrollY=60;c.update();await settle();assert.equal(c.state.phase,'scroll');assert.equal(layer.children.find(e=>e.className==='film-presented-frame'),canvas);
 c.finish();
});

test('audible opening is the initial preference and touch release or keyboard can unlock a browser block',async()=>{
 for(const event of ['pointerup','keydown','click']){
  setup();const create=document.createElement;let initiallyMuted;
  document.createElement=tag=>{const el=create(tag);if(tag==='video'){el.load=function(){initiallyMuted=this.muted;Element.prototype.load.call(this)};el.play=function(){this.plays.push({muted:this.muted,time:this.currentTime});this.paused=false;return this.muted?Promise.resolve():Promise.reject(new Error('NotAllowedError'))}}return el};
  const {c,movie,layer}=await mount({disabled:false,autoplaySound:true});await settle();
  assert.equal(initiallyMuted,false);assert.equal(movie.defaultMuted,false);assert.equal(layer.dataset.audioState,'blocked');
  movie.advance(2.5);movie.play=Element.prototype.play;
  for(const f of handlers[event])f({type:event,key:' ',target:{closest:()=>null}});
  assert.equal(movie.muted,false);assert.equal(movie.currentTime,2.5);assert.equal(layer.dataset.audioState,'playing');
  mute.onclick();for(const f of handlers[event])f({type:event,key:' ',target:{closest:()=>null}});
  assert.equal(movie.muted,true);assert.equal(layer.dataset.audioState,'muted');c.finish();
 }
});

test('a delayed autoplay rejection cannot mute a successful visitor sound activation',async()=>{
 setup();const create=document.createElement;let rejectAutoplay;
 document.createElement=tag=>{const el=create(tag);if(tag==='video')el.play=function(){this.paused=false;return new Promise((resolve,reject)=>{rejectAutoplay=reject})};return el};
 const {c,movie,layer}=await mount({disabled:false,autoplaySound:true});movie.play=Element.prototype.play;
 primary.onclick();rejectAutoplay(new Error('NotAllowedError'));await settle();
 assert.equal(movie.muted,false);assert.equal(layer.dataset.audioState,'playing');c.finish();
});

test('replaying from idle clears the previous frame clock instead of immediately finishing the new intro',async()=>{
 setup({continuous:true});const {c,movie}=await mount({disabled:false,autoplaySound:true});
 movie.advance(5.04);c.update();await settle();assert.equal(c.state.phase,'idle');
 movie.advance(7.5);c.update();c.start();c.update();
 assert.equal(c.state.phase,'intro');assert.equal(c.state.displayedTime,0);
 await settle();movie.advance(.1);c.update();assert.equal(c.state.phase,'intro');
 assert.equal(c.state.displayedTime,.1);assert.equal(movie.muted,false);c.finish();
});

test('scroll while manifest is pending cancels the curtain immediately and does not restart intro on return',async()=>{
 setup();let resolveManifest;globalThis.fetch=()=>new Promise(r=>resolveManifest=r);
 const pending=mount({disabled:false});await settle();
 // The controller is installed synchronously, but manifest remains pending.
 const {c}=await pending;globalThis.scrollY=160;c.update();
 assert.equal(body.classList.has('film-loading'),false);assert.equal(header.inert,false);
 globalThis.scrollY=0;c.update();
 resolveManifest({ok:true,json:async()=>({portrait:{file:'p.mp4',poster:'p.png',entry:'first.png',fps:24,join:5,end:10}})});
 await settle();await settle();c.update();assert.notEqual(c.state.phase,'intro');c.finish();
});

test('early scroll captures hero decorations before seeking the rider into the next block',async()=>{
 setup({continuous:true});const fetch=globalThis.fetch;globalThis.fetch=async()=>{const r=await fetch();const m=await r.json();m.portrait.musicRegions=[{box:[0,0,.3,.3]}];return{ok:true,json:async()=>m}};
 const create=document.createElement;document.createElement=tag=>{const e=create(tag);if(tag==='video'){e.videoWidth=1440;e.videoHeight=2560}if(tag==='canvas')e.getContext=()=>({drawImage(){},clearRect(){}});return e};
 const {c,movie,layer}=await mount({disabled:false});movie.advance(1.2);c.update();globalThis.scrollY=386;c.update();
 assert.equal(header.inert,false,'page must be usable while the scene seeks');
 for(let i=0;i<5;i++){await settle();c.update()}
 const props=body.children.find(e=>e.className==='film-hero-props');assert(props,'separate document decorations must exist even with no idle frame before scroll');
 assert.equal(props.hidden,false);assert.equal(c.state.phase,'scroll');assert.equal(layer.style.visibility,'visible');
 globalThis.scrollY=0;for(let i=0;i<5;i++){c.update();await settle()};assert.equal(c.state.phase,'idle');assert.equal(props.hidden,true);c.finish();
});
