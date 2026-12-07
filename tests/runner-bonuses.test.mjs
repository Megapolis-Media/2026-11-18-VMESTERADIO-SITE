import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Runner,STEP,courseLength,generateCourse,maximumSpeed,validateSettings} from '../public/runner/engine.js';
import {bonusModel} from '../public/runner/bonus-models.js';
const config=JSON.parse(readFileSync(new URL('../public/runner/settings.json',import.meta.url)));
const make=()=>{const r=new Runner(structuredClone(config),42);r.objects=[];r.ramps=[];r.begin();return r};
function advance(r,s){for(let t=0;t<s-1e-8;t+=STEP)r.step(Math.min(STEP,s-t))}
function pickup(r,kind){const o={kind,type:kind==='superBoost'?'lightning':kind==='timeBonus'?'clock':'crystal',d:r.d,u:r.u,height:1.25};r.objects.push(o);r.step(STEP);return o}
test('light speed is collectible once, exceeds normal turbo, and normal turbo cannot downgrade it',()=>{
 const r=make(),o=pickup(r,'superBoost');advance(r,1);assert(o.used);assert.equal(r.superBoostCount,1);assert(r.speed>config.stages[0].speed*3.2);assert.equal(r.score,0);
 pickup(r,'boost');assert.equal(r.turboConfig.multiplier,3.4);r.jump();assert.equal(r.trickTurns,2);advance(r,7);assert.equal(r.superBoostCount,1);assert.equal(r.turboRemaining,0);assert(Math.abs(r.speed-18)<.2);
});
test('clock extends the real finish deadline, only once, without food points',()=>{
 const r=make();r.elapsed=59.99;const o=pickup(r,'timeBonus');advance(r,.1);assert.equal(r.phase,'running');assert.equal(r.bonusTime,10);assert(o.used);assert.equal(r.timeBonusCount,1);assert.equal(r.score,0);assert(r.remaining>9.8);
 advance(r,10);assert.equal(r.phase,'finished');assert.equal(r.finishReason,'time');assert(Math.abs(r.elapsed-70)<1e-7);assert.equal(r.remaining,0);
});
test('time bonuses accumulate beyond one minute, reset on replay, and cannot revive an ended attempt',()=>{
 const r=make();for(let i=0;i<8;i++)pickup(r,'timeBonus');assert.equal(r.bonusTime,80);assert.equal(r.timeBonusCount,8);assert.equal(r.events.filter(e=>e.kind==='timeBonus').length,8);assert.equal(make().bonusTime,0);
 r.grace=0;r.lives=1;r.collide({kind:'hazard',type:'ice'});const before=r.remaining;pickup(r,'timeBonus');assert.equal(r.phase,'finished');assert.equal(r.finishReason,'lives');assert.equal(r.remaining,before);
});
test('final warning follows remaining time again after a late clock; aborted bonus timers freeze',()=>{
 const r=make();r.elapsed=51;advance(r,.02);assert.equal(r.events.filter(e=>e.kind==='final').length,1);pickup(r,'timeBonus');assert(r.remaining>10);advance(r,9.1);assert.equal(r.events.filter(e=>e.kind==='final').length,2);
 pickup(r,'superBoost');r.abort();const before=[r.elapsed,r.remaining,r.superBoostRemaining];advance(r,3);assert.deepEqual([r.elapsed,r.remaining,r.superBoostRemaining],before);
});
test('generated bonuses have clear approaches at light speed and course covers all additional time and boosts',()=>{
 const upper=config.duration*26+[config.boost,config.superBoost].reduce((n,b)=>n+b.positions.length*b.seconds*26*(b.multiplier-1),0);
 assert(courseLength(config)>upper);
 for(let seed=0;seed<25;seed++){const c=generateCourse(config,seed),hazards=c.objects.filter(o=>o.kind==='hazard');assert.equal(c.objects.filter(o=>o.kind==='superBoost').length,4);assert.equal(c.objects.filter(o=>o.kind==='timeBonus').length,Math.floor((courseLength(config)-31)/config.timeBonus.interval));for(const b of c.objects.filter(o=>['superBoost','timeBonus'].includes(o.kind)))assert(hazards.every(o=>Math.abs(o.d-b.d)>=maximumSpeed(config)*.65));for(let i=1;i<c.rows.length;i++)assert((c.rows[i].d-c.rows[i-1].d)/maximumSpeed(config)>config.laneSeconds*2+.75)}
});
test('bonus settings reject non-finite speed and unbounded extra time; models are original solid geometry',()=>{
 for(const [part,key,value] of [['superBoost','multiplier',Infinity],['timeBonus','interval',0],['superBoost','seconds',0]]){const c=structuredClone(config);c[part][key]=value;assert.throws(()=>validateSettings(c))}
 for(const type of ['lightning','clock']){const g=bonusModel(type);let meshes=0;g.traverse(o=>{if(o.isMesh){meshes++;assert(o.geometry.attributes.position.count>0);assert.equal(o.material.map,null)}});assert(meshes>=3)}
});

test('timed course supplies fresh clocks, ramps and boosts beyond the initial track',()=>{
 const r=make();r.d=r.segmentLength-100;r.extendCourse();
 for(const kind of ['timeBonus','superBoost','boost','food','hazard'])assert(r.objects.some(o=>o.kind===kind && o.d>r.segmentLength));
 assert(r.ramps.some(v=>v.d>r.segmentLength));
});
