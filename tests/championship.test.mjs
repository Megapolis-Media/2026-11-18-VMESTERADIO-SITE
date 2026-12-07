import test from 'node:test';
import assert from 'node:assert/strict';
import {Race,DT,TAU,LENGTH,RAMPS,rideHeight,courseObjects,snowAt,windAt,clamp} from '../public/game/engine.js';
import {missionComplete,advanceTour,restoreTour,tourTotals} from '../public/game/tour.js';
import {orbitWeight} from '../public/game/race-camera.js';
import {tubeContact,advanceSnowParticle} from '../public/game/snow-effects.js';
import {makeRacer} from '../public/game/champ-rider.js';
import {makeCrew} from '../public/game/champ-crew.js';
function raceLap(lap,active=true){
  const g=new Race(lap);let steps=0;
  while(g.phase==='running'&&steps++<24000){
    const ramp=RAMPS.find(p=>g.d>p.d-28&&g.d<p.d+p.length+8);
    const food=g.objects.find(o=>o.kind==='food'&&o.d>g.d+1),goal=ramp?ramp.u:(food?.u||0);
    const steer=active?clamp((goal-g.u)*.8-g.sideSpeed*.25,-1,1):0;
    g.step(DT,{steer,drift:active&&lap===2&&Math.abs(steer)>.28,trick:active&&g.air&&g.angle<TAU-.04});
    g.events.length=0
  }
  assert.equal(g.d,LENGTH);return g
}
test('three attainable goals, cumulative points, no double award, failed attempt can be retried',()=>{
  let rows=[];const one=raceLap(1);rows=advanceTour(rows,one);assert.equal(rows.length,1);
  assert.equal(advanceTour(rows,one),rows);
  const failed=raceLap(2,false);assert.equal(missionComplete(failed),false);assert.equal(advanceTour(rows,failed),rows);
  const two=raceLap(2),three=raceLap(3);assert.ok(two.driftMetres>=35&&three.rampFlips>=1);
  assert.equal(advanceTour(rows,three),rows);rows=advanceTour(rows,two);rows=advanceTour(restoreTour(JSON.stringify(rows)),three);
  assert.equal(rows.length,3);assert.equal(tourTotals(rows).score,one.score+two.score+three.score);
  assert.deepEqual(restoreTour('[{"lap":3}]'),[]);assert.deepEqual(restoreTour('bad'),[])
});
test('later rounds add real hazards and re-route food, change grip and expose the rider to more wind',()=>{
  let count=0;const layouts=new Set();
  for(let lap=1;lap<=3;lap++){
    const items=courseObjects(lap),hazards=items.filter(o=>o.kind==='hazard'),food=items.filter(o=>o.kind==='food');
    assert.ok(hazards.length>count);count=hazards.length;layouts.add(food.map(f=>f.u.toFixed(1)).join('/'));
    for(const f of food)for(const h of hazards)if(Math.abs(f.d-h.d)<4)assert.ok(Math.abs(f.u-h.u)>h.r+.55);
  }
  assert.equal(layouts.size,3);assert.equal(snowAt(237,0,2),'ice');assert.notEqual(snowAt(237,0,1),'ice');
  assert.ok(Math.abs(windAt(815,20,3))>Math.abs(windAt(815,20,1)))
});
test('a super-jump shot reaches the face and ends before contact with snow',()=>{
  const g=new Race(3);g.d=801;g.speed=25;g.y=rideHeight(g.d,0);let approach,latest=0,actual=0,peak=0;
  for(let i=0;i<1300;i++){
    g.step(DT,{steer:clamp(-g.u*.8-g.sideSpeed*.25,-1,1)});
    if(g.superJump){approach??=g.flightEstimate;const t=g.airTime,weight=orbitWeight(t,approach,approach-t);peak=Math.max(peak,weight);if(weight>.03)latest=t;actual=t}
    if(approach&&!g.air)break
  }
  assert.ok(peak>.98&&actual-latest>.38);assert.ok(Math.abs(actual-approach)<.15);assert.equal(orbitWeight(.38,.72,.34),0)
});
test('snow is anchored on the landing surface and settles after a single damped bounce',()=>{
  const g=new Race();g.d=840;g.u=0;const left=tubeContact(g,-1),right=tubeContact(g,1);
  assert.ok(left.y< -160);assert.ok(Math.hypot(left.x-right.x,left.z-right.z)>1.4);
  const p={age:0,life:8,drag:.5,x:left.x,y:left.y+1,z:left.z,vx:1,vz:0,vy:-2,clearance:.02,gravity:9.81,restitution:.28,bounces:0};
  for(let i=0;i<400;i++)advanceSnowParticle(p,1/120,2);
  assert.ok(p.settled);assert.equal(p.bounces,1);assert.ok(Number.isFinite(p.y))
});
test('rider and cheering rig keep finite articulated poses and independent per-instance transforms',()=>{
  const a=makeRacer(),b=makeRacer(),crew=makeCrew(3);
  for(let i=0;i<80;i++){a.update(1/60,{speed:29,time:i/60,sideSpeed:4,steer:.6,air:i>30,wind:4,vertical:2,angle:2.1});crew.update(i/60,.8,true)}
  a.object.updateMatrixWorld(true);a.object.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  assert.notDeepEqual(a.object.getObjectByName('left-shoulder').quaternion.toArray(),b.object.getObjectByName('left-shoulder').quaternion.toArray());
  a.dispose();b.dispose()
});
