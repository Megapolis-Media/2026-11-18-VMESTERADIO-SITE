import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {Runner,STEP,generateCourse,courseLength} from '../public/runner/engine.js';
import {WindowEqualizer} from '../public/figma-music.mjs';
const config=JSON.parse(readFileSync(new URL('../public/runner/settings.json',import.meta.url)));
function advance(r,s){for(let t=0;t<s;t+=STEP)r.step(STEP)}
test('both shoulders are reachable, uphill skid rolls once and recovers without a lateral wall',()=>{
 for(const side of [-1,1]){const r=new Runner(config,19);r.objects=[];r.ramps=[];r.begin();r.move(side);r.move(side);advance(r,.65);assert(Math.abs(r.u)>7.4);assert.equal(r.lives,3);r.move(side);let peak=0,tilt=0,roll=0;for(let i=0;i<600;i++){r.step(STEP);peak=Math.max(peak,Math.abs(r.u));tilt=Math.max(tilt,Math.abs(r.bankTilt));roll=Math.max(roll,Math.abs(r.rollAngle))}assert(peak>10.5);assert(tilt>.4);assert(roll>6);assert.equal(r.lives,2);assert(Math.abs(r.u)<6);assert.equal(r.events.filter(e=>e.kind==='bank').length,1);assert.equal(r.score,0)}
});
test('holding steering travels beyond the old right/left lane; release stops extending target',()=>{
 for(const side of [-1,1]){const r=new Runner(config,2);r.objects=[];r.ramps=[];r.begin();r.move(side);r.holdSteer(side);advance(r,.7);assert(Math.abs(r.u)>3.8);r.holdSteer(0);const target=r.targetU;advance(r,.3);assert.equal(r.targetU,target);assert.equal(r.lives,3)}
});
test('dense reward chains stay off hazards, cover both sides and survive ramp corridors',()=>{
 for(let seed=0;seed<100;seed++){const c=generateCourse(config,seed),foods=c.objects.filter(o=>o.kind==='food'),hazards=c.objects.filter(o=>o.kind==='hazard');assert(foods.filter(o=>o.d<1200).length>90);assert(foods.some(o=>o.u>6));assert(foods.some(o=>o.u< -6));assert(courseLength(config)>=3800);for(const p of foods)assert(hazards.every(o=>Math.abs(p.d-o.d)>6||Math.abs(p.u-o.u)>o.r+1.4));for(const r of c.ramps)assert(foods.some(o=>o.d>r.d&&o.d<r.d+100&&o.lane!==r.lane))}
});
test('window equalizer separates bands and visibly responds to transients under compressed radio',()=>{
 const eq=new WindowEqualizer(),steady={energy:.9,bass:.7,mid:.7,treble:.7,pulse:0};let before;for(let i=0;i<120;i++)before=eq.sample(steady,1/60);let hit=eq.sample({...steady,bass:1},.05);assert(hit[0]-before[0]>.6);assert(Math.abs(hit[1]-before[1])<.01);for(let i=0;i<180;i++)hit=eq.sample({energy:0,bass:0,mid:0,treble:0,pulse:0},1/60);assert(hit.every(x=>x<.001));
});
