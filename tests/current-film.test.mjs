import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {scenePlacement,filmTime,idleSourceTime,idleTimeForPose} from '../public/film-transport.mjs';
const current=readFileSync(new URL('../public/cinematic-intro.mjs',import.meta.url),'utf8').match(/assetRoot='\/assets\/film-v(\d+)\/'/)[1];
const root=new URL(`../public/assets/film-v${current}/`,import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',root)));
const report=JSON.parse(readFileSync(new URL("./fixtures/media-verification.json",import.meta.url)));
for(const variant of ['portrait','landscape']){
 const m=manifest[variant];
 test(`${variant}: new Seedance media, sound and frame-matched seams are shipped`,()=>{
  assert.ok(existsSync(new URL(m.file,root)));
  assert.ok(m.join>6&&m.join<8);
  assert.equal(m.source.sharedEndpointImages,true);
  assert.equal(m.source.endpointConformFrames,18);
  assert.ok(report[variant].seams.every(x=>x.subjectMae<4));
  assert.ok(report[variant].borders.every(x=>x.p01>=250));
  assert.deepEqual(report[variant].bottomCrossings,[]);
 });
 test(`${variant}: every idle pose can return without changing frame`,()=>{
  for(const frame of m.idleSourceFrames)assert.equal(idleSourceTime(idleTimeForPose(frame/m.fps,m),m),frame/m.fps);
 });
 test(`${variant}: landing is fixed to block two even after fast scroll and reverse`,()=>{
  for(const width of variant==='portrait'?[320,390,430]:[768,1280,1920]){
   const g={mobile:variant==='portrait',width,heroHeight:800,heroTop:82,prizeTop:882,landing:{left:width*.55,top:982,width:width*.36,height:200}};
   const a=scenePlacement(g,m,{progress:1,displayedProgress:1,scroll:882});
   const b=scenePlacement(g,m,{progress:1,displayedProgress:1,scroll:4000});
   assert.deepEqual(a,b);assert.equal(a.documentAnchored,true);
   assert.equal(filmTime(1,m),m.end);
  }
 });
}

import {filmPaperWhiteByte} from '../public/paper-white.mjs';
test('warm internal studio margins map to white while dark material detail is preserved',()=>{
 for(const value of [242,245,249,253,255])assert.equal(filmPaperWhiteByte(value),255);
 for(const value of [0,30,100,180,220,230])assert.equal(filmPaperWhiteByte(value),value);
});
