import{test}from'node:test';import assert from'node:assert/strict';
const modulePath='../public/cinematic-intro.mjs';
const{installCinematicIntro}=await import(modulePath);
class Element extends EventTarget{
 constructor(){super();this.style={};this.dataset={};this.children=[];this.readyState=4;this.paused=true;this._time=0;this.autoDecode=true;this.classList=new Set;this.classList.remove=(...items)=>items.forEach(x=>this.classList.delete(x));}
 setAttribute(k,v){this[k]=v}append(x){this.children.push(x)}querySelector(){return this.copy}
 load(){queueMicrotask(()=>this.dispatchEvent(new Event('loadeddata')))}
 get currentTime(){return this._time}set currentTime(t){this._time=t;this.seeking=true;if(this.autoDecode)queueMicrotask(()=>this.decoded())}
 decoded(){this.seeking=false;this.dispatchEvent(new Event('seeked'))}
 play(){this.paused=false;return Promise.resolve()}pause(){this.paused=true}
 requestVideoFrameCallback(fn){this.callback=fn;return 1}present(t){this.callback?.(0,{mediaTime:t})}
}
const settle=()=>new Promise(r=>setImmediate(r));
async function fixture(){
 const body=new Element,hero=new Element,player=new Element;hero.copy=new Element;const button=new Element,mute=new Element;
 globalThis.scrollY=0;globalThis.document={body,hidden:false,createElement:()=>new Element,querySelector:s=>s==='#intro-sound'?button:s==='#effects-mute'?mute:new Element,addEventListener(){}};
 const meta={file:'film.mp4',join:5,idleStart:5,idleEnd:8,scrollStart:9,end:13,fps:24,continuousIdle:true,idleSourceFrames:[216,216],scrollKnots:[[0,9],[.12,9.5],[1,13]],landingBounds:[.15,.51,.83,.89]};
 globalThis.fetch=async()=>({ok:true,json:async()=>({portrait:meta})});
 const c=installCinematicIntro({hero,player,sound:{enabled:false,onChange(){},enable(){},disable(){},stopAll(){}},getGeometry:()=>({mobile:true,width:375,heroHeight:690,heroTop:82,prizeTop:772,viewportHeight:812,landing:{left:210,top:872,width:135,height:148}})});
 await settle();const layer=body.children[0],movie=layer.children[0];movie.currentTime=5;await settle();movie.present(5);c.update();await settle();return{c,movie,layer};
}
test('pending video seek cannot move or resize the previously displayed pose',async()=>{
 const{c,movie,layer}=await fixture();const before={...layer.style};movie.autoDecode=false;
 globalThis.scrollY=386;c.update();assert.deepEqual(layer.style,before,'camera moved before the requested video frame was available');
 const target=movie.currentTime;movie.decoded();c.update();assert.deepEqual(layer.style,before,'seeked alone must not outrun the compositor');
 movie.present(target);c.update();assert.notEqual(layer.style.width,before.width);
});
test('an older decoded frame during a fast swipe is paired with its own camera pose',async()=>{
 const{c,movie}=await fixture();movie.autoDecode=false;globalThis.scrollY=150;c.update();const first=movie.currentTime;
 globalThis.scrollY=500;c.update();movie.decoded();const second=movie.currentTime;assert.ok(second>first);
 movie.present(first);assert.ok(Math.abs(c.state.displayedProgress-150/772)<.001);
 movie.present(second);assert.ok(Math.abs(c.state.displayedProgress-500/772)<.001);
});
test('a pending seek in the middle of the ride cannot move the old frame vertically',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;globalThis.scrollY=250;c.update();
 const first=movie.currentTime;movie.decoded();movie.present(first);c.update();
 const before={...layer.style};globalThis.scrollY=500;c.update();
 assert.deepEqual(layer.style,before,'document scroll moved the old mid-ride pose before decoding');
 const second=movie.currentTime;movie.decoded();movie.present(second);c.update();
 assert.notEqual(layer.style.top,before.top);
});
test('a delayed decoder retains the pose mapping after many coalesced scroll requests',async()=>{
 const{c,movie}=await fixture();movie.autoDecode=false;globalThis.scrollY=150;c.update();const first=movie.currentTime;
 for(let y=160;y<=770;y+=5){globalThis.scrollY=y;c.update()}
 movie.decoded();movie.present(first);
 assert.equal(c.state.displayedProgress,150/772);
});
test('Safari terminal-frame rounding cannot leave the rider attached to the viewport',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;
 globalThis.scrollY=772;c.update();movie.decoded();movie.present(13-1/24);c.update();
 assert.equal(c.state.displayedProgress,1,'the decoded last-frame interval must count as arrival');
 assert.equal(layer.style.position,'absolute','landed rider must belong to document flow');
 const top=layer.style.top;
 for(const y of [950,1400,2400,4000]){globalThis.scrollY=y;c.update();assert.equal(layer.style.top,top)}
 assert.equal(layer.hidden,true,'rider must not cover later sections');
});
test('reverse scroll releases the landed document anchor only when a preceding frame is shown',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;
 globalThis.scrollY=772;c.update();movie.decoded();movie.present(13);c.update();
 globalThis.scrollY=500;c.update();assert.equal(layer.style.position,'absolute');
 const t=movie.currentTime;movie.decoded();movie.present(t);c.update();
 assert.equal(layer.style.position,'fixed');assert.ok(c.state.displayedProgress<1);
});

test('presented final frame can anchor before seeked event arrives',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;globalThis.scrollY=900;c.update();
 assert.equal(movie.seeking,true);movie.present(13-1/24);
 assert.equal(c.state.displayedProgress,1);assert.equal(layer.style.position,'absolute');
});

// Real event-order regression from the phone pass: no terminal rVFC arrives.
test('a missing final video callback cannot leave a fixed snowman over later blocks',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;
 globalThis.scrollY=640;c.update();const t=movie.currentTime;movie.decoded();movie.present(t);c.update();
 const visiblePose=c.state.displayedProgress;assert.ok(visiblePose<1);
 globalThis.scrollY=772;c.update();assert.equal(movie.seeking,true);
 assert.equal(layer.style.position,'absolute');const anchor=layer.style.top;
 for(const y of [1100,1700,4000]){globalThis.scrollY=y;c.update();assert.equal(layer.style.top,anchor);assert.equal(layer.style.position,'absolute')}
 assert.equal(layer.hidden,true);assert.equal(c.state.displayedProgress,visiblePose);
 movie.decoded();movie.present(13);c.update();assert.equal(layer.hidden,true);
});

test('native reverse scroll before animation tick cannot attach an older frame to the next block',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;
 globalThis.scrollY=360;c.update();const mid=movie.currentTime;movie.decoded();movie.present(mid);
 globalThis.scrollY=950;c.update();
 // Native scroll and video presentation can both precede the next app rAF.
 globalThis.scrollY=360;movie.present(mid);
 assert.equal(layer.style.position,'fixed','stale requested progress exposes the cropped film inside the page');
});
test('crossing the stop before animation tick anchors the current presented pose immediately',async()=>{
 const{c,movie,layer}=await fixture();movie.autoDecode=false;
 globalThis.scrollY=360;c.update();const mid=movie.currentTime;movie.decoded();movie.present(mid);
 globalThis.scrollY=950;movie.present(mid);
 assert.equal(layer.style.position,'absolute');
});
