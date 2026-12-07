import {test} from 'node:test';
import assert from 'node:assert/strict';
// No HTMLMediaElement.play exists here: the mobile path must be independent
// of autoplay permissions and retain exact forward/reverse scroll endpoints.
globalThis.requestAnimationFrame=()=>0;
let draws=0;
globalThis.document={hidden:false,createElement:()=>({className:'',hidden:true,style:{},dataset:{},setAttribute(){},getContext(){return{drawImage(){draws++}}}})};
globalThis.Image=class{naturalWidth=432;naturalHeight=432;set src(v){queueMicrotask(()=>this.onload?.())}async decode(){}};
globalThis.fetch=async()=>({ok:true,json:async()=>({'snowman-loop':{fps:24,count:97,width:432,height:432,path:'/frames/snowman-loop/'}})});
const {FrameActor,frameCacheStats}=await import('../public/seedance-frames.mjs');
const video=()=>({dataset:{src:'/assets/video-scroll/snowman-loop.mp4?v=cache-bust'},style:{},after(){},getAttribute(){return null}});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('Seedance frames loop without a media play permission, and freeze offscreen',async()=>{
 const a=new FrameActor(video());await a.prepare();a.loop();
 for(let i=1;i<30;i++){a.update(i*42);await settle()}
 assert.ok(a.currentTime>.9);assert.ok(draws>20);const t=a.currentTime;
 a.visibility(false);a.update(9000);assert.equal(a.currentTime,t);
 a.visibility(true);a.update(10000);assert.equal(a.currentTime,t);
 a.hold();a.update(11000);assert.equal(a.currentTime,t);
});
test('reverse scroll returns to frame zero without reloading or seeking a video',async()=>{
 const a=new FrameActor(video());await a.prepare();a.seek(1);await settle();assert.equal(a.canvas.dataset.frame,'96');
 a.seek(.5);await settle();assert.equal(a.canvas.dataset.frame,'48');
 a.seek(0);await settle();assert.equal(a.canvas.dataset.frame,'0');assert.equal(a.currentTime,0);
});
test('intro reaches its last frame and calls completion exactly once',async()=>{
 const a=new FrameActor(video());let completions=0;await a.playOnce(()=>completions++);
 for(let i=1;i<=200;i++){a.update(i*42);await settle()}
 assert.equal(a.canvas.dataset.frame,'96');assert.equal(completions,1);assert.equal(a.mode,'hold');assert.ok(frameCacheStats().decoded<=64);
});
