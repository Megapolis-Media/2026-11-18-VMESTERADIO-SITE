import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,DT,TAU,FOODS,LENGTH,RAMPS,SECTORS,rideHeight,snowHeight,surfaceHeight,gripAt,clamp} from '../public/game/engine.js';
function at(d,u=0,speed=22){const g=new Race();g.d=d;g.u=u;g.speed=speed;g.y=rideHeight(d,u);return g}
function aim(g,target){return clamp((target-g.u)*.8-g.sideSpeed*.25,-1,1)}
test('food, breakable and fixed hazards use distinct rules; display toys stay outside collision',()=>{
  const g=new Race(),foods=g.objects.filter(o=>o.kind==='food'),hazards=g.objects.filter(o=>o.kind==='hazard');
  assert.deepEqual(new Set(foods.map(o=>o.type)),new Set(FOODS));
  assert.deepEqual(new Set(hazards.map(o=>o.type)),new Set(['bauble','pine','ice','chalet','log']));
  for(const f of foods)for(const h of hazards)if(Math.abs(f.d-h.d)<4)assert.ok(Math.abs(f.u-h.u)>h.r+1);
});
test('steering is continuous and drift retains side speed when steering is released',()=>{
  const normal=at(30),drift=at(30);for(const g of [normal,drift]){for(let i=0;i<36;i++)g.step(DT,{steer:.6});for(let i=0;i<25;i++)g.step(DT,{drift:g===drift})}
  assert.ok(drift.sideSpeed>normal.sideSpeed);assert.ok(drift.u>normal.u);assert.ok(normal.u>0&&normal.u<2);
  assert.ok(gripAt(575,0)<gripAt(30,0)||[500,540,600].some(d=>gripAt(d,0)<1));
});
test('an ornament breaks once and slows the tube; an ice collision is solid',()=>{
  for(const type of ['ice','bauble']){const o=new Race().objects.find(x=>x.type===type),g=at(o.d-2,o.u);
    for(let i=0;i<50;i++)g.step(DT);const impacts=g.events.filter(e=>e.kind==='hit');assert.equal(impacts.length,1);assert.equal(impacts[0].breakable,type==='bauble');assert.ok(g.speed<20);assert.equal(g.hits,1)}
});
test('an ordinary jump rises above the piste and comes back to the same slope',()=>{
  const g=at(33);g.step(DT,{jump:true});let clearance=0;for(let i=0;i<400&&g.air;i++){g.step(DT);clearance=Math.max(clearance,g.y-rideHeight(g.d,g.u))}assert.ok(clearance>1);assert.ok(!g.air);assert.ok(Math.abs(g.y-rideHeight(g.d,g.u))<1e-8)
});
test('the super ramp clears a real ravine and the aerial food line is collectible at race speed',()=>{
  const g=at(787);let found=0;
  while(g.d<943){g.step(DT,{steer:aim(g,0),trick:g.air&&g.angle<2*TAU-.02});for(const e of g.events.splice(0))if(e.kind==='food'&&e.o.d>=830&&e.o.d<853)found++}
  assert.ok(g.gapCleared);assert.equal(g.bestTrick,2);assert.equal(found,3);assert.ok(g.score>=1650);assert.ok(snowHeight(841)-surfaceHeight(841,0)>10);assert.equal(surfaceHeight(841,6.5),snowHeight(841,6.5))
});
test('an unfinished rotation costs speed on landing and does not earn trick points',()=>{
  const g=at(50);g.launch(5);g.angle=2.78;g.land();assert.equal(g.bestTrick,0);assert.ok(g.events.at(-1).rough);assert.equal(g.score,0)
});
test('an entire race finishes through the regular steering controls and preserves the final result',()=>{
  const g=new Race(),sectors=new Set([0]);let n=0;
  while(g.phase==='running'&&n++<25000){const next=g.objects.find(o=>o.kind==='food'&&o.d>g.d+1),ramp=RAMPS.find(r=>g.d>r.d-12&&g.d<r.d+r.length+6);
    g.step(DT,{steer:aim(g,ramp?ramp.u:next?.u||0),trick:g.air&&g.angle<TAU-.02});sectors.add(g.sector)}
  assert.equal(g.phase,'finished');assert.equal(g.d,LENGTH);assert.equal(sectors.size,SECTORS.length);assert.ok(g.picks>25);assert.equal(g.events.filter(e=>e.kind==='finish').length,1);const t=g.elapsed;g.step(DT);assert.equal(g.elapsed,t);const retry=new Race();assert.equal(retry.score,0);assert.equal(retry.hits,0)
});
