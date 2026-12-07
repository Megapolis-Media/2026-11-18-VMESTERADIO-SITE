import {test} from 'node:test';
import assert from 'node:assert/strict';
import {heroPropRect,riderClip,isHeroCaptureFrame} from '../public/hero-scroll-layers.mjs';
import {WindowEqualizer} from '../public/figma-music.mjs';
test('hero decoration layout is independent of rider progress and viewport scroll',()=>{
 for(const width of [320,390,430,768,1024,1366,1920]){
  const mobile=width<=700,ratio=mobile?9/16:16/9;
  const g={width,mobile,heroHeight:width/ratio,heroTop:84,heroWidth:width,prizeTop:width/ratio+84};
  const start=heroPropRect(g);
  for(const progress of [0,.15,.4,.7,1,.6,.2,0])assert.deepEqual(heroPropRect({...g,scroll:g.prizeTop*progress,poseProgress:progress}),start);
  assert(Math.abs(start.w/start.h-ratio)<1e-8);
 }
});
test('rider masks exclude upper props and preserve the original aspect ratio',()=>{
 assert.equal(riderClip(17,true),'inset(60% 0 0 0)');
 assert.match(riderClip(15,false),/78.5% 65%/);
 assert.match(riderClip(17,false),/28% 28/);
 assert.match(riderClip(20,false),/98% 38%/);
});
test('compressed steady radio cannot latch the window equalizer at full brightness',()=>{
 const eq=new WindowEqualizer(),steady={energy:.95,bass:.7,mid:.6,treble:.5,pulse:0};
 eq.sample(steady,.016);
 const hit=eq.sample({...steady,raw:{bass:.95,mid:.75,treble:.55}},.016);
 assert(hit[0]>.9);assert(hit[1]>hit[2]);
 for(let i=0;i<60;i++)eq.sample(steady,.016);
 assert(Math.max(...eq.values)<.01,'windows must release between actual audio attacks');
 const next=eq.sample({...steady,raw:{bass:.9,mid:.6,treble:.5}},.016);
 assert(next[0]>.8);assert(next[1]<.01);
});

test('late landing pixels cannot replace hero props when reverse has requested idle',()=>{
 const meta={fps:24,idleStart:7.958,idleEnd:13.958,scrollStart:15};
 assert.equal(isHeroCaptureFrame('idle',21,meta,true),false);
 assert.equal(isHeroCaptureFrame('idle',0,meta,false),false);
 assert.equal(isHeroCaptureFrame('idle',9,meta,true),true);
 assert.equal(isHeroCaptureFrame('scroll',15,meta,false),true);
 assert.equal(isHeroCaptureFrame('scroll',17,meta,true),false);
});
