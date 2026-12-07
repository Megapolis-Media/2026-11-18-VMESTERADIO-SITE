import {Race,snowHeight,centerSlope,clamp} from '../game/engine.js';
export const STEP=1/120;
export const BEST_KEY='vr-minute-runner-best-v1';
export const HAZARDS={drift:{r:1.04,height:.92,depth:.9},snowball:{r:.88,height:1.55,depth:.85},ice:{r:1.25,height:2.1,depth:1.1},pine:{r:.88,height:2.2,depth:.9}};
export const seeded=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
export {validateSettings} from './settings-core.mjs?v=89';
import {validateSettings} from './settings-core.mjs?v=89';
export function tempo(c,t){return c.stages.reduce((s,n)=>t>=n.at?n:s,c.stages[0])}
// Each row leaves two of three lanes clear. Distances include at least a full
// reaction + lane-change window at the fastest permitted speed.
export function maximumSpeed(c){return c.stages[2].speed*Math.max(1,c.boost.enabled?c.boost.multiplier:1,c.superBoost.enabled?c.superBoost.multiplier:1)}
export function courseLength(c){
  const boostDistance=[c.boost,c.superBoost].reduce((sum,b)=>sum+(b.enabled?b.positions.length*b.seconds*c.stages[2].speed*(b.multiplier-1):0),0);
  return Math.max(c.courseMeters,Math.ceil(c.duration*c.stages[2].speed+boostDistance+160));
}
export function generateCourse(c,seed){
  const rand=seeded(seed),objects=[],rows=[],ramps=c.ramps.enabled?c.ramps.positions.map((d,i)=>({d,u:([0,-1,1][i%3])*c.laneSpacing,lane:[0,-1,1][i%3],...c.ramps})):[];let d=30,time=3,index=0;
  while(d<courseLength(c)){const stage=tempo(c,time),lane=Math.floor(rand()*3)-1,type=c.hazards[Math.floor(rand()*c.hazards.length)];
    const o={kind:'hazard',type,lane,u:lane*c.laneSpacing,d,...HAZARDS[type]};objects.push(o);
    const open=[-1,0,1].filter(l=>l!==lane),rewardLane=open[Math.floor(rand()*open.length)];
    const product=c.products[Math.floor(rand()*c.products.length)];
    objects.push({kind:'food',type:product.type,points:product.points,lane:rewardLane,u:rewardLane*c.laneSpacing,d:d-4,height:1});
    if(index%3===0){const bonus=c.products[Math.floor(rand()*4)];objects.push({kind:'food',type:bonus.type,points:bonus.points,lane:rewardLane,u:rewardLane*c.laneSpacing,d:d+4,height:1});}
    rows.push({d,time,blocked:lane,open});
    const gap=Math.max(stage.speed*stage.rowSeconds, maximumSpeed(c)*(c.laneSeconds*2+.75)+4.2);
    time+=gap/stage.speed;d+=gap;index++;
  }
  const maxSpeed=maximumSpeed(c);
  const boosts=c.boost.enabled?c.boost.positions.map((d,i)=>({kind:'boost',type:'crystal',d,lane:i%3-1,u:(i%3-1)*c.laneSpacing,height:1.25})):[];
  const superBoosts=c.superBoost.enabled?c.superBoost.positions.map((d,i)=>({kind:'superBoost',type:'lightning',d,lane:[1,-1,0][i%3],u:[1,-1,0][i%3]*c.laneSpacing,height:1.25})):[];
  const clockPositions=[];
  if(c.timeBonus.enabled){for(let d=c.timeBonus.interval;d<courseLength(c)-30;d+=c.timeBonus.interval)clockPositions.push(d)}
  const clocks=clockPositions.map((d,i)=>({kind:'timeBonus',type:'clock',d,lane:[-1,1,0][i%3],u:[-1,1,0][i%3]*c.laneSpacing,height:1.25}));
  const bonuses=[...boosts,...superBoosts,...clocks];
  const reserved=d=>ramps.some(r=>d>r.d-14&&d<r.d+r.length+maxSpeed*r.flightSeconds+16)||bonuses.some(b=>Math.abs(d-b.d)<maxSpeed*.65);
  const hazards=objects.filter(o=>o.kind==='hazard'&&!reserved(o.d)),foods=[];
  // Reward paths are independent of obstacle spacing. Keep food beside jump
  // corridors, instead of deleting all rewards for 160 metres after every ramp.
  const spacing=c.rewardSpacing||12,phase=Math.floor(rand()*3);
  for(let n=0,dist=18;dist<courseLength(c)-24;n++,dist+=spacing){
    const preferred=[0,1,0,-1,0,1,-1][(Math.floor(n/5)+phase)%7];
    const choices=[preferred,...[-1,0,1].filter(l=>l!==preferred)];
    const lane=choices.find(l=>hazards.every(o=>Math.abs(o.d-dist)>12||Math.abs(l*c.laneSpacing-o.u)>o.r+1.6)&&ramps.every(r=>l!==r.lane||dist<r.d-8||dist>r.d+r.length+maxSpeed*r.flightSeconds+10));
    if(lane===undefined)continue;
    const product=c.products[Math.floor(rand()*c.products.length)];
    foods.push({kind:'food',type:product.type,points:product.points,lane,u:lane*c.laneSpacing,d:dist,height:1});
    if(n%5===2){const u=(Math.floor(n/5)%2?1:-1)*6.15,bonus=c.products[(n+phase)%4];if(hazards.every(o=>Math.abs(o.d-dist)>12||Math.abs(o.u-u)>o.r+1.6))foods.push({kind:'food',type:bonus.type,points:bonus.points,lane:u/c.laneSpacing,u,d:dist+3,height:1})}
  }
  return {objects:[...hazards,...foods,...bonuses].sort((a,b)=>a.d-b.d),rows:rows.filter(r=>!reserved(r.d)),ramps};
}
export class Runner extends Race{
  constructor(config,seed=Date.now(),mode='timed'){
    super(1);this.config=validateSettings(config);this.runner=true;this.mode=mode;this.endless=mode==='radio';this.seed=seed;const course=generateCourse(config,seed);this.segmentLength=courseLength(config);this.nextSegment=1;this.objects=course.objects.filter(o=>!this.endless||o.kind!=='timeBonus');this.rows=course.rows;this.ramps=course.ramps;this.hitStop=0;this.flipCount=0;this.onRamp=false;this.boostRemaining=0;this.boostCount=0;this.superBoostRemaining=0;this.superBoostCount=0;this.bonusTime=0;this.timeBonusCount=0;this.braking=false;this.brakeUntil=0;this.trickTurns=0;
    this.lane=0;this.targetU=0;this.speed=config.stages[0].speed;this.y=snowHeight(0,0);this.lives=config.lives;this.stage=0;this.jumpTime=0;this.finalCalled=false;this.finishReason=null;this.phase='ready';
  }
  extendCourse(){
    const floor=this.d-180;this.objects=this.objects.filter(o=>o.d>floor);this.ramps=this.ramps.filter(r=>r.d+r.length>floor);this.rows=this.rows.filter(r=>r.d>floor);
    if(this.d+500<this.nextSegment*this.segmentLength)return;
    const offset=this.nextSegment++*this.segmentLength,c=generateCourse(this.config,this.seed+this.nextSegment*7919);
    this.objects.push(...c.objects.filter(o=>!this.endless||o.kind!=='timeBonus').map(o=>({...o,d:o.d+offset})));this.ramps.push(...c.ramps.map(r=>({...r,d:r.d+offset})));this.rows.push(...c.rows.map(r=>({...r,d:r.d+offset})));
  }
  get remaining(){if(this.endless)return Infinity;return Math.max(0,this.config.duration+this.bonusTime-this.elapsed)}
  get turboConfig(){return this.superBoostRemaining>0?this.config.superBoost:this.config.boost}
  get turboRemaining(){return this.superBoostRemaining>0?this.superBoostRemaining:this.boostRemaining}
  begin(){if(this.phase==='ready')this.phase='running'}
  move(direction){if(this.phase!=='running'||this.bankTumble>0)return;this.targetU+=Math.sign(direction)*this.config.laneSpacing;this.lane=Math.round(this.targetU/this.config.laneSpacing)}
  holdSteer(direction){this.heldSteer=direction;this.heldTime=0}
  brake(on=true){if(this.phase==='running')this.braking=on}
  brakePulse(){if(this.phase==='running')this.brakeUntil=this.elapsed+.6}
  rampAt(d=this.d,u=this.u){return this.ramps.find(r=>d>=r.d&&d<r.d+r.length&&Math.abs(u-r.u)<r.width/2)}
  support(d=this.d,u=this.u){const r=this.rampAt(d,u);return r?r.rise*(d-r.d)/r.length:0}
  launch(ramp=null,rise=0){
    const stunt=!!ramp||this.turboRemaining>0;
    this.air=true;this.fromRamp=!!ramp;this.onRamp=false;this.jumpTime=0;this.airTime=0;this.airStart=this.d;this.jumpRise=rise;
    this.trickTurns=stunt?this.config.ramps.turns:0;this.turns=0;
    this.flightEstimate=stunt?this.config.ramps.flightSeconds:this.config.jumpSeconds;
    this.flightHeight=stunt?this.config.ramps.jumpHeight:this.config.jumpHeight;
    this.vertical=(4*this.flightHeight-rise)/this.flightEstimate;this.angle=this.pitch;
    this.emit('takeoff',{ramp:!!ramp,superJump:stunt,turns:this.trickTurns});
  }
  jump(){if(this.phase!=='running'||this.air||this.hitStop>0||this.bankTumble>0)return;this.launch(null,this.support())}
  finish(reason){if(this.phase==='finished')return;this.phase='finished';this.finishReason=reason;if(reason==='time')this.elapsed=this.config.duration+this.bonusTime;this.emit('finish',{reason})}
  abort(){this.phase='aborted';this.events.length=0}
  collide(o){if(this.grace||o.hitAt!==undefined||this.phase!=='running')return;o.hitAt=this.elapsed;this.hits++;this.lives--;this.grace=this.config.invulnerability;this.combo=0;this.hitStop=this.config.hitStopSeconds;this.emit('hit',{object:o,impact:this.speed,breakable:false});if(!this.lives){if(this.endless){this.lives=this.config.lives;this.emit('recovery')}else this.finish('lives')}}
  step(dt){
    if(this.phase!=='running')return;
    if(this.d+500>=this.nextSegment*this.segmentLength)this.extendCourse();
    dt=Math.min(Math.max(0,dt),this.remaining);this.elapsed+=dt;this.grace=Math.max(0,this.grace-dt);this.boostRemaining=Math.max(0,this.boostRemaining-dt);this.superBoostRemaining=Math.max(0,this.superBoostRemaining-dt);
    const desired=tempo(this.config,this.elapsed),stage=this.config.stages.indexOf(desired);if(stage!==this.stage){this.stage=stage;this.emit('tempo',{stage})}
    if(this.remaining>10)this.finalCalled=false;
    if(!this.finalCalled&&this.remaining<=10){this.finalCalled=true;this.emit('final')}
    if(this.hitStop>0){this.hitStop=Math.max(0,this.hitStop-dt);if(this.remaining<=1e-8)this.finish('time');return}
    const oldD=this.d,oldRamp=this.rampAt(),oldRise=this.support();
    const targetSpeed=desired.speed*(this.turboRemaining>0?this.turboConfig.multiplier:1)*((this.braking||this.elapsed<this.brakeUntil)?.62:1);
    this.speed+=(targetSpeed-this.speed)*(1-Math.exp(-dt*(this.turboRemaining>0?3.5:2.4)));
    this.bankTumble=Math.max(0,(this.bankTumble||0)-dt);
    if(this.heldSteer&&!this.bankTumble){this.heldTime+=dt;if(this.heldTime>.22)this.targetU+=this.heldSteer*dt*7.5}
    const shoulder=Math.max(0,Math.abs(this.u)-7.5),side=Math.sign(this.u);
    const downhill=-side*shoulder*(this.config.bank?.returnForce||3.8);
    const delta=clamp(this.targetU-this.u,-this.config.laneSpacing*dt/this.config.laneSeconds,this.config.laneSpacing*dt/this.config.laneSeconds);
    this.bankVelocity=((this.bankVelocity||0)+downhill*dt)*Math.exp(-dt*1.6);
    const motion=delta+(this.air?0:this.bankVelocity*dt);this.u+=motion;this.sideSpeed=dt?motion/dt:0;
    this.bankTilt=-side*Math.min(.85,shoulder*.18);
    this.bankDanger=clamp(shoulder/(this.config.bank?.overturnAt||3),0,1);
    this.rollAngle=this.bankTumble>0?this.rollSide*Math.PI*2*(1-this.bankTumble/1.2):0;
    if(!this.air&&!this.bankTumble&&!this.grace&&shoulder>(this.config.bank?.overturnAt||3)){
      this.bankTumble=1.2;this.rollSide=side;this.heldSteer=0;this.targetU=side*5.5;this.lane=Math.round(this.targetU/this.config.laneSpacing);
      this.collide({kind:'hazard',type:'bank',u:this.u,d:this.d});this.emit('bank',{side});
    }
    this.steer+=(Math.sign(delta)-this.steer)*(1-Math.exp(-dt*9));this.slip=Math.min(5,Math.abs(this.sideSpeed)*.28);this.drifting=Math.abs(delta)>.001&&!this.air;
    this.yaw+=(-Math.atan2(this.sideSpeed,this.speed)*.5-this.yaw)*(1-Math.exp(-dt*8));this.lean+=(-this.steer*.18-this.lean)*(1-Math.exp(-dt*9));this.d+=this.speed*dt;
    this.pitch=Math.atan(.227);this.wind=.4*Math.sin(this.elapsed*.4);this.snowType=shoulder>0?'powder':'packed';
    const ramp=this.rampAt(),rise=this.support();this.onRamp=!!ramp&&!this.air;
    if(!this.air&&oldRamp&&!ramp){
      const crossedLip=oldD<oldRamp.d+oldRamp.length&&this.d>=oldRamp.d+oldRamp.length&&Math.abs(this.u-oldRamp.u)<oldRamp.width/2;
      this.launch(crossedLip?oldRamp:null,crossedLip?oldRamp.rise:oldRise);
    }
    this.contactLoad=this.air?0:1;this.y=snowHeight(this.d,this.u)+rise;
    if(ramp&&!this.air)this.pitch-=Math.atan(ramp.rise/ramp.length);
    if(this.air){this.jumpTime+=dt;this.airTime=this.jumpTime;const fraction=Math.min(1,this.jumpTime/this.flightEstimate),smooth=fraction*fraction*(3-2*fraction);
      this.y=snowHeight(this.d,this.u)+this.jumpRise*(1-fraction)+4*this.flightHeight*fraction*(1-fraction);
      this.vertical=-this.jumpRise/this.flightEstimate+4*this.flightHeight/this.flightEstimate*(1-2*fraction);
      this.angle=Math.atan(.227)+this.trickTurns*Math.PI*2*smooth;this.turns=Math.floor(this.trickTurns*smooth);
      if(fraction>=1||(this.vertical<0&&this.y<=snowHeight(this.d,this.u)+rise)){this.y=snowHeight(this.d,this.u)+rise;const flips=this.trickTurns;this.air=false;this.vertical=0;this.fromRamp=false;this.angle=this.pitch;this.flipCount+=flips;this.trickTurns=0;this.emit('landing',{impactSpeed:Math.abs((4*this.flightHeight+this.jumpRise)/this.flightEstimate),count:flips,rough:false})}
    }
    for(const o of this.objects){if(o.d>this.d+2.6)break;if(o.used||o.hitAt!==undefined||o.d<this.d-2.6)continue;
      const clearance=this.y-snowHeight(this.d,this.u),across=Math.abs(o.u-this.u),along=Math.abs(o.d-this.d);
      if(o.kind==='hazard'&&along<o.depth+.54&&across<o.r+.54&&clearance<o.height){this.collide(o);if(this.phase==='finished')break}
      if(o.kind==='boost'&&along<1.6&&across<1.4&&clearance<3.2){o.used=true;o.pickTime=this.elapsed;this.boostRemaining=this.config.boost.seconds;this.boostCount++;this.emit('boost',{o});}
      if(o.kind==='superBoost'&&along<1.6&&across<1.4&&clearance<3.2){o.used=true;o.pickTime=this.elapsed;this.superBoostRemaining=this.config.superBoost.seconds;this.superBoostCount++;this.emit('superBoost',{o});}
      if(o.kind==='timeBonus'&&along<1.6&&across<1.4&&clearance<3.2){o.used=true;o.pickTime=this.elapsed;const seconds=this.config.timeBonus.seconds;if(seconds>0){this.bonusTime+=seconds;this.timeBonusCount++;if(this.remaining>10)this.finalCalled=false;this.emit('timeBonus',{o,seconds})}}
      if(o.kind==='food'&&along<1.5&&across<1.35&&Math.abs(clearance+.9-o.height)<1.4){o.used=true;o.pickTime=this.elapsed;this.picks++;this.combo=this.elapsed-this.lastPick<5?this.combo+1:1;this.lastPick=this.elapsed;this.score+=o.points;this.emit('food',{o,gain:o.points});}
    }
    if(this.remaining<=1e-8&&this.phase==='running')this.finish('time');
  }
}
export function readBest(storage){try{const n=Number(storage.getItem(BEST_KEY));return Number.isSafeInteger(n)&&n>=0?n:0}catch{return 0}}
export function saveBest(storage,score){const previous=readBest(storage),best=Math.max(previous,score);let saved=true;try{storage.setItem(BEST_KEY,String(best))}catch{saved=false}return {best,newRecord:score>previous,saved}}
