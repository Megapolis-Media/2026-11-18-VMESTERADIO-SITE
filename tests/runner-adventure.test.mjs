import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Runner,STEP,generateCourse} from '../public/runner/engine.js';
import {keyAction,applyControl} from '../public/runner/controls.js';
import {cameraRig} from '../public/runner/camera.js';
import * as T from '../public/vendor/three/three.module.min.js';
import {center,snowHeight} from '../public/game/engine.js';
const config=JSON.parse(readFileSync(new URL('../public/runner/settings.json',import.meta.url)));
const make=()=>new Runner(structuredClone(config),42);
const advance=(r,s)=>{for(let t=0;t<s-1e-8;t+=STEP)r.step(Math.min(STEP,s-t))};
test('physical WASD codes duplicate arrows, space jumps, S brakes until released',()=>{
 for(const [a,b] of [['KeyA','ArrowLeft'],['KeyD','ArrowRight'],['KeyW','ArrowUp'],['KeyS','ArrowDown']])assert.equal(keyAction(a),keyAction(b));
 assert.equal(keyAction('Space'),'jump');assert.equal(keyAction('KeyQ'),null);
 const r=make();r.objects=[];r.begin();applyControl(r,keyAction('KeyA'));advance(r,.15);applyControl(r,keyAction('KeyA'),false);advance(r,.15);assert.equal(r.lane,-1);applyControl(r,keyAction('KeyD'));advance(r,.15);applyControl(r,keyAction('KeyD'),false);advance(r,.15);assert.equal(r.lane,0);
 applyControl(r,keyAction('KeyS'));advance(r,1);assert(r.speed<config.stages[0].speed*.7);applyControl(r,keyAction('KeyS'),false);advance(r,1);assert(r.speed>config.stages[0].speed*.9);
 applyControl(r,keyAction('KeyW'));assert(r.air);
});
test('crystal gives temporary acceleration once and no food points; boosted jump lands two turns',()=>{
 const r=make();r.ramps=[];r.objects=[{kind:'boost',type:'crystal',d:0,u:0,height:1.25}];r.begin();advance(r,1);
 assert.equal(r.boostCount,1);assert.equal(r.score,0);assert(r.speed>config.stages[0].speed*1.7);
 r.jump();let maxAngle=0;for(let t=0;t<2.5;t+=STEP){r.step(STEP);maxAngle=Math.max(maxAngle,r.angle)}
 assert(maxAngle>12);assert.equal(r.flipCount,2);assert.equal(r.air,false);assert.equal(r.lives,3);
 advance(r,3);assert.equal(r.boostRemaining,0);assert(r.speed<config.stages[0].speed*1.1);assert.equal(r.boostCount,1);
});
test('all generated rows retain reaction time at maximum boost, with safe ramp runouts',()=>{
 const max=config.stages[2].speed*config.boost.multiplier;
 for(let seed=0;seed<100;seed++){const c=generateCourse(config,seed);assert(c.objects.at(-1).d>1150);
 for(let i=1;i<c.rows.length;i++)assert((c.rows[i].d-c.rows[i-1].d)/max>config.laneSeconds*2+.75);
 for(const ramp of c.ramps)assert(c.objects.filter(o=>o.kind==='hazard').every(o=>o.d<=ramp.d-14||o.d>=ramp.d+ramp.length+max*ramp.flightSeconds+16));
 }
});
test('sport camera orbits on double flip and returns behind before landing; chase mode does not orbit',()=>{
 for(const sport of [true,false]){const r=make();r.objects=[];r.begin();r.boostRemaining=4;r.jump();const camera=new T.PerspectiveCamera(),rig=cameraRig(camera);let peak=0,end=1;
 for(let t=0;t<r.flightEstimate-.1;t+=STEP){r.step(STEP);const blend=rig.update(r,STEP,t,1440,900,true,1,sport,0);peak=Math.max(peak,blend);end=blend;assert(Number.isFinite(camera.position.y));}
 assert(sport?peak>.8:peak===0);assert(end<.1);
 }
});
test('orbit keeps the rider in portrait and wide frames; chase reveals the next obstacle above his head',()=>{
 for(const [w,h] of [[320,740],[390,844],[430,932],[768,1024],[844,390],[1024,768],[1440,900],[1920,1080],[2560,1440]]){
  const r=make();r.objects=[];r.begin();const camera=new T.PerspectiveCamera(),rig=cameraRig(camera);let peak=0;
  for(let t=0;t<10;t+=STEP){r.step(STEP);const blend=rig.update(r,STEP,t,w,h,true,1,true,0);camera.updateMatrixWorld();peak=Math.max(peak,blend);
   if(blend>.6){const subject=new T.Vector3(center(r.d)+r.u,r.y+1,-r.d).project(camera);assert(Math.abs(subject.x)<.38,`${w}×${h}: rider left the orbit frame`);assert(Math.abs(subject.y)<.2)}
   if(!r.air&&t<5){const head=new T.Vector3(center(r.d)+r.u,r.y+2,-r.d).project(camera),ahead=r.d+r.speed,obstacle=new T.Vector3(center(ahead),snowHeight(ahead,0)+.7,-ahead).project(camera);assert(obstacle.y-head.y>.10,`${w}×${h}: head covers a hazard one second ahead`)}
  }assert(peak>.9);
 }
});
