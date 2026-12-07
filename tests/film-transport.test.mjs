import {test} from 'node:test';
import{readFileSync}from'node:fs';
import assert from 'node:assert/strict';
import {ScrollFilmTransport,filmTime,worldRect,openingRect,sceneGeometry,departIdleTime,idleTimeForPose,idleSourceTime,riderWidthAt} from '../public/film-transport.mjs';
class Movie extends EventTarget{
 constructor(){super();this.readyState=4;this.seeking=false;this._time=0;this.assignments=[];this.paused=false}
 pause(){this.paused=true}
 get currentTime(){return this._time}
 set currentTime(t){this._time=t;this.seeking=true;this.assignments.push(t)}
 decoded(){this.seeking=false;this.dispatchEvent(new Event('seeked'))}
}
test('fast scroll coalesces seeks and converges to the latest requested frame',()=>{
 const v=new Movie(),t=new ScrollFilmTransport(v);t.seek(5);for(let n=1;n<=100;n++)t.seek(5+n/20);
 assert.deepEqual(v.assignments,[5]);v.decoded();assert.deepEqual(v.assignments,[5,10]);v.decoded();assert.equal(t.inFlight,false);assert.equal(v.paused,true);
});
test('reverse scroll returns through the same media frames without a second surface',()=>{
 const v=new Movie(),t=new ScrollFilmTransport(v);t.seek(9);v.decoded();t.seek(7);t.seek(5);v.decoded();v.decoded();assert.deepEqual(v.assignments,[9,7,5]);assert.equal(t.video,v);
});
test('seek waits for decoded data; latest target survives loading',()=>{
 const v=new Movie();v.readyState=0;const t=new ScrollFilmTransport(v);t.seek(5);t.seek(8);assert.equal(v.assignments.length,0);v.readyState=3;v.dispatchEvent(new Event('loadeddata'));assert.deepEqual(v.assignments,[8]);
});
test('missing seeked event does not permanently lock the latest scroll target',()=>{
 const v=new Movie(),decoded=[],t=new ScrollFilmTransport(v,{onDecoded:f=>decoded.push(f.time)});
 t.seek(5);t.seek(9);v.seeking=false;t.sync();assert.deepEqual(v.assignments,[5,9]);assert.deepEqual(decoded,[5]);
 v.seeking=false;t.sync();assert.equal(t.inFlight,false);assert.deepEqual(decoded,[5,9]);
});
test('wide layouts fit the actual centred hero without enlarging its characters',()=>{
 const g={width:2048,heroLeft:342.5,heroWidth:1363,heroHeight:812,heroTop:100,prizeTop:912,scroll:0,mobile:false};
 const r=worldRect(g);assert.equal(r.w,1363);assert.equal(r.x,342.5);assert.equal(r.w/r.h,16/9);
});
test('descent subtracts page scrolling once and never adds drift into the prize copy',()=>{
 for(const width of [320,390,700,1024,1920]){
  const mobile=width<=700,g={width,mobile,heroHeight:mobile?width*16/9:812,heroTop:72,prizeTop:900,landing:{left:width*.62,top:980,width:width*.28,height:160}};
  const meta={landingBounds:[.5,.6,.9,.9]},start=worldRect({...g,scroll:0},meta),end=worldRect({...g,scroll:900},meta);
  for(const p of [.2,.4,.6,.8]){const r=worldRect({...g,scroll:900*p},meta),t=p*p*(3-2*p),bottom=r.y+900*p+.9*r.h;
   const expected=(start.y+.9*start.h)*(1-t)+(end.y+900+.9*end.h)*t;
   assert.ok(Math.abs(bottom-expected)<.001,'rider drifted below its document-space trajectory');
  }
 }
});
test('film rest and scroll endpoints map to exact encoded frames',()=>{
 const m={join:5,end:10,fps:24};assert.equal(filmTime(0,m),5);assert.equal(filmTime(1,m),10);assert.equal(filmTime(-8,m),5);assert.equal(filmTime(3,m),10);assert.equal(filmTime(.5,m),7.5);
});
test('departure from every living hold phase advances without a rewind or timed drift',()=>{
 const meta={fps:24,join:9,scrollStart:16,end:25,scrollKnots:[[0,16],[.12,18.5],[.38,20.5],[1,25]]};
 for(const from of [16,16.5,17.25,18.5]){
  assert.equal(departIdleTime(.01,from,.01,meta),from);
  let previous=from;
  for(let p=.01;p<=.12;p+=.002){const t=departIdleTime(p,from,.01,meta);assert.ok(t>=previous-1e-8);assert.equal(t,departIdleTime(p,from,.01,meta));previous=t}
  assert.equal(departIdleTime(.12,from,.01,meta),18.5);
 }
 assert.equal(filmTime(0,meta),16);assert.equal(filmTime(.38,meta),20.5);assert.equal(filmTime(1,meta),25);
});
test('return from reverse scroll selects an identical native idle pose',()=>{
 const meta={fps:24,idleStart:9,idleEnd:9.25,idleSourceFrames:[384,385,386,387,386,385,384]};
 for(const frame of [384,385,386,387])assert.equal(idleSourceTime(idleTimeForPose(frame/24,meta),meta),frame/24);
});
test('projection fits phone, tablet and desktop without stretching or horizontal overflow',()=>{
 for(const [w,h,mobile] of [[320,680,true],[375,690,true],[430,850,true],[768,920,false],[1024,670,false],[1920,980,false]]){
  const r=worldRect({width:w,heroHeight:h,heroTop:82,prizeTop:h+82,scroll:0,mobile});assert.ok(r.x>=0);assert.ok(r.x+r.w<=w+.01);assert.ok(r.h<=h+.01);assert.ok(Math.abs(r.w/r.h-(mobile?9/16:16/9))<.0001);
 }
});
test('finished film stays attached to prize section as the rest of the page scrolls',()=>{
 const g={width:375,heroHeight:690,heroTop:82,prizeTop:772,mobile:true};const a=worldRect({...g,scroll:772}),b=worldRect({...g,scroll:972});assert.equal(a.y-b.y,200);assert.equal(a.w,b.w);
});
test('a positioned main does not subtract the header from document-space geometry',()=>{
 for(const width of [320,375,393,430,768,1024,1440,1920]){
  const mobile=width<=700,header=mobile?82:100,height=mobile?690:800;
  for(const scroll of [0,31,header+height,1900]){
   // These are actual CSS offset-parent semantics: section.offsetTop is zero
   // in positioned main, while its document rectangle is below the header.
   const hero={offsetTop:0,getBoundingClientRect:()=>({top:header-scroll,height})};
   const prize={offsetTop:height,getBoundingClientRect:()=>({top:header+height-scroll})};
   const g=sceneGeometry({hero,prize,width,mobile,scroll});
   assert.equal(g.heroTop,header);assert.equal(g.prizeTop,header+height);
   const first=worldRect({...g,scroll:0});assert.ok(first.y>=header,'top objects must not hide behind the header');
   assert.ok(first.x>=0&&first.x+first.w<=width+.01);
   const last=worldRect({...g,scroll:g.prizeTop});const away=worldRect({...g,scroll:g.prizeTop+200});
   assert.equal(last.y-away.y,200);
  }
 }
});

test('last-frame silhouette lands inside the measured heading slot on eight widths',()=>{
 for(const width of [320,375,393,430,768,1024,1440,1920]){
  const mobile=width<=700,heroHeight=mobile?690:800,prizeTop=heroHeight+82;
  const landing={left:width*.56,top:prizeTop+100,width:width*.36,height:mobile?148:260};
  const meta={landingBounds:mobile?[.45,.63,.94,.88]:[.65,.57,.94,.93]};
  const g={width,mobile,heroHeight,heroTop:82,prizeTop,landing,scroll:prizeTop};
  const r=worldRect(g,meta),[x0,y0,x1,y1]=meta.landingBounds;
  assert.ok(r.x+x0*r.w>=landing.left-.01);assert.ok(r.x+x1*r.w<=landing.left+landing.width+.01);
  assert.ok(r.y+y0*r.h>=100-.01);assert.ok(Math.abs(r.y+y1*r.h-(100+landing.height))<.01);
  const past=worldRect({...g,scroll:prizeTop+200},meta);assert.ok(Math.abs(r.y-past.y-200)<.01);
  const backward=worldRect({...g,scroll:prizeTop*.45},meta),forward=worldRect({...g,scroll:prizeTop*.45},meta);assert.deepEqual(backward,forward);
 }
});

test('opening snow is centred in the viewport before it settles below the header',()=>{
 for(const [width,viewportHeight] of [[320,568],[393,852],[430,932],[768,1024],[1440,900],[1920,1080]]){
  const mobile=width<=700,g={width,viewportHeight,mobile,heroTop:mobile?82:100,heroHeight:mobile?680:800,prizeTop:900};
  const first=openingRect(g,0);assert.ok(Math.abs(first.x+first.w/2-width/2)<.001);assert.ok(Math.abs(first.y+first.h/2-viewportHeight/2)<.001);
  assert.ok(first.w>=width&&first.h>=viewportHeight);
  assert.deepEqual(openingRect(g,1),worldRect({...g,scroll:0}));
 }
});


test('top exits preserve scale and never enlarge the scene to hide a cropped tube',()=>{
 const manifest=JSON.parse(readFileSync(new URL('./fixtures/film-v28.json',import.meta.url)));
 for(const [width,viewportHeight,mobile] of [[320,568,true],[375,812,true],[393,852,true],[430,932,true],[768,1024,false],[1024,768,false],[1440,900,false],[1920,1080,false]]){
  const heroHeight=mobile?690:800,prizeTop=heroHeight+100;
  const meta=manifest[mobile?'portrait':'landscape'];
  assert.deepEqual(meta.viewportGuard.edges,['top']);
  const g={width,viewportHeight,mobile,heroHeight,heroTop:100,prizeTop,landing:{left:width*.56,top:prizeTop+100,width:width*.36,height:200}};
  const start=worldRect({...g,scroll:0},meta),end=worldRect({...g,scroll:prizeTop},meta);
  let previousProjected=start.w*meta.riderScaleTrack[0][1];
  for(let i=0;i<=100;i++){
   const p=i/100,r=worldRect({...g,scroll:prizeTop*p},meta);
   const unguarded=worldRect({...g,scroll:prizeTop*p},{...meta,viewportGuard:undefined});
   assert.equal(r.w,unguarded.w,'edge protection must never introduce a zoom');
   const projected=r.w*riderWidthAt(p,meta.riderScaleTrack);
   assert.ok(projected<=previousProjected+.01,'the physical tube must not grow during descent');
   previousProjected=projected;
  }
  for(const p of [meta.viewportGuard.start,meta.viewportGuard.end])assert.ok(worldRect({...g,scroll:prizeTop*p},meta).y<=.01);
  const base=worldRect({...g,scroll:prizeTop},{...meta,viewportGuard:undefined});assert.deepEqual(end,base);
 }
});


test('source tracking keeps a growing generated rider constant in projected width',()=>{
 const meta={landingBounds:[.4,.55,.9,.9],riderScaleTrack:[[.38,.2],[.65,.3],[1,.4]]};
 const g={width:390,heroHeight:740,heroTop:82,prizeTop:822,mobile:true,landing:{left:180,top:922,width:180,height:220}};
 for(const p of [.38,.5,.65,.8,1]){const r=worldRect({...g,scroll:822*p,poseProgress:p},meta);assert.ok(Math.abs(r.w*riderWidthAt(p,meta.riderScaleTrack)-78)<.001)}
 const end=worldRect({...g,scroll:822,poseProgress:1},meta);assert.ok(Math.abs(end.y+.9*end.h-320)<.001);
 const reverse=worldRect({...g,scroll:822*.65,poseProgress:.65},meta),forward=worldRect({...g,scroll:822*.65,poseProgress:.65},meta);assert.deepEqual(reverse,forward);
});
