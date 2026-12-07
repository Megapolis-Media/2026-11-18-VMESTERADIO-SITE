import {test} from 'node:test';import assert from 'node:assert/strict';
import{fitCrop,artCrops}from'../public/art-layout.mjs';
import{worldRect}from'../public/film-transport.mjs';
import{propPose}from'../public/figma-music.mjs';
test('all cropped art preserves pixel scale on both axes at every viewport class',()=>{
 for(const width of [320,360,390,430,700,701,768,1024,1366,1440,1920,2560])for(const height of [390,740,844,900,1080])for(const source of [{width:2560,height:1440},{width:1800,height:1344},{width:1024,height:1024},{width:700,height:674}])for(const [,box] of artCrops){
 const slot={width:width*.3,height:height*.4},r=fitCrop(slot,source,box);
 assert(Math.abs(r.width/r.height-source.width/source.height)<1e-8);
 assert(r.width*(box[2]-box[0])<=slot.width+1e-7);assert(r.height*(box[3]-box[1])<=slot.height+1e-7);
 }
});
test('film and music transforms cannot flatten animated silhouettes',()=>{
 for(const width of [320,390,700,701,768,1024,1440,1920,2560]){const mobile=width<=700,ratio=mobile?9/16:16/9;
 for(const scroll of [0,200,500,900]){const r=worldRect({width,heroWidth:Math.min(width,1363),heroHeight:mobile?width/ratio:812,heroTop:100,prizeTop:900,scroll,mobile});assert(Math.abs(r.w/r.h-ratio)<1e-8)}
 }
 for(const name of ['vinyl','bauble','medallion','microphone','house','note','star'])for(const t of [0,1,2,6]){const r=propPose(name,{bass:.9,mid:.7,treble:.5,pulse:.8,energy:.9},t);assert.equal(typeof r.scale,'number');assert(r.scale>0&&r.scale<1.2)}
});
