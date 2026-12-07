import {roundFor} from './tour.js';
// Coordinates are in metres. d runs down the fall line, u runs across the piste.
export const LENGTH = 1240;
export const WIDTH = 7.5;
export const DT = 1 / 120;
export const TAU = Math.PI * 2;
export const FOODS = ['burger','fries','cola','nuggets','pie','icecream'];
export const FOOD_NAMES = {burger:'Бургер',fries:'Картофель фри',cola:'Кола',nuggets:'Наггетсы',pie:'Пирожок',icecream:'Мороженое'};
export const SECTORS = [
  {d:0, name:'Стартовая поляна'}, {d:214, name:'Пихтовый вираж'},
  {d:476, name:'Ледовое ущелье'}, {d:745, name:'Большой перелёт'}, {d:1000, name:'Финишный стадион'}
];
export const RAMPS = [
  {d:115,u:0,length:11,width:4.8,rise:2.0,lift:7.7},
  {d:351,u:-3.2,length:14,width:4.5,rise:2.8,lift:9.2},
  {d:626,u:3.1,length:13,width:4.8,rise:2.8,lift:9.6},
  {d:804,u:0,length:21,width:7.4,rise:5.5,lift:14.5,super:true},
  {d:1102,u:-1.6,length:14,width:5,rise:3.0,lift:10}
];
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const center=d=>10*Math.sin(d/56)+5*Math.sin(d/31+.7)-3.22;
export const centerSlope=d=>10/56*Math.cos(d/56)+5/31*Math.cos(d/31+.7);
export const curvature=d=>-10/56**2*Math.sin(d/56)-5/31**2*Math.sin(d/31+.7);
function longHeight(d){return -.227*d+1.4*Math.sin(d/38)+.58*Math.sin(d/15)}
export function grade(d){return .227-1.4/38*Math.cos(d/38)-.58/15*Math.cos(d/15)}
export function bankAt(d){return clamp(-curvature(d)*18,-.16,.16)}
export function snowHeight(d,u=0){
  const shoulder=Math.max(0,Math.abs(u)-WIDTH);
  return longHeight(d)+bankAt(d)*clamp(u,-12,12)+.009*Math.min(100,u*u)+Math.min(9,shoulder*(.35+.10*Math.sin(d/13+u*.14)));
}
export function surfaceHeight(d,u){
  // The cut in the central piste can be jumped. A snow road on either side stays open.
  const depth=12*ease(826,833,d)*(1-ease(850,859,d))*(1-ease(3.65,5.75,Math.abs(u)));
  return snowHeight(d,u)-depth;
}
export function snowAt(d,u,lap=1){
  const exposed=d>482&&d<696||(lap>=2&&d>210&&d<470)||(lap===3&&d>938&&d<1155);
  if(exposed&&Math.sin(d/31+u*.26)>.03-(lap-1)*.22)return 'ice';
  return Math.abs(u)>5.0+.65*Math.sin(d/19)||Math.sin(d/26+u*.52)>.81?'powder':'packed';
}
export function gripAt(d,u,lap=1){
  const surface=snowAt(d,u,lap);return surface==='ice'?.50-.044*(lap-1):surface==='powder'?1.16:1
}
export function windAt(d,t,lap){
  const open=.25+.75*ease(420,755,d)*(1-.68*ease(970,1100,d));
  return roundFor(lap).wind*open*(.62*Math.sin(d/89+.15*t)+.38*Math.sin(d/37-.26*t))
}
export function sectorAt(d){return SECTORS.reduce((current,s)=>d>=s.d?s:current,SECTORS[0])}
export function rampAt(d,u){return RAMPS.find(r=>d>=r.d&&d<=r.d+r.length&&Math.abs(u-r.u)<r.width/2)}
export function rideHeight(d,u){const r=rampAt(d,u);return surfaceHeight(d,u)+(r?r.rise*(d-r.d)/r.length:0)}
const placements=[
  [62,-4.7,'pine'],[86,3.8,'ice'],[166,3.9,'bauble'],[195,-2.8,'log'],[240,3.8,'pine'],[264,-4.8,'pine'],[289,.9,'pine'],[318,5.2,'chalet'],[393,-4.2,'ice'],[415,2.1,'bauble'],[444,4.7,'pine'],[458,-3.3,'log'],
  [502,3.9,'ice'],[528,-2.8,'ice'],[554,4.2,'bauble'],[578,-4.7,'ice'],[600,.9,'log'],[677,-3.1,'ice'],[707,4.4,'pine'],[730,-5,'chalet'],[758,.7,'bauble'],[781,-5.7,'ice'],[897,-3.6,'pine'],[921,3.5,'bauble'],[945,-4.3,'ice'],[973,4.8,'chalet'],[1015,-4.2,'log'],[1039,2.8,'ice'],[1064,-3.7,'pine'],[1156,4.2,'bauble'],[1182,-4.3,'pine']
];
const footprint={ice:[1.70,2.1,1.12],pine:[.97,5.3,.97],bauble:[1.50,2.83,1.50],log:[1.62,1.20,.62],chalet:[2.16,3.72,1.72]};
const harder=[
  [104,-4.4,'log'],[145,5.3,'ice'],[220,-4.4,'pine'],[302,3.8,'ice'],[369,5.4,'pine'],[435,-4.2,'bauble'],
  [514,.4,'log'],[565,-4.1,'ice'],[687,4.4,'pine'],[770,3.3,'ice'],[949,4.2,'log'],[1082,.7,'bauble']
];
const summit=[
  [70,4.8,'ice'],[179,-4.8,'bauble'],[255,.6,'ice'],[409,4.6,'pine'],[484,-3.9,'ice'],
  [615,-4.8,'bauble'],[715,-4.3,'log'],[917,4.7,'pine'],[1001,-3.1,'ice'],[1170,-.8,'log']
];
export function courseObjects(lap=1){
  const line=placements.map(([d,u,type])=>[d,lap===1?u:lap===2?-u:clamp(u*.85+1.1*Math.sin(d*.12),-5.8,5.8),type]);
  if(lap>=2)line.push(...harder);
  if(lap===3)line.push(...summit);
  const items=line.map(([d,u,type])=>({kind:'hazard',type,d,u,r:footprint[type][0],height:footprint[type][1],depth:footprint[type][2]}));
  // Pickups draw curved racing lines. They never share the playable space of a hazard.
  let n=0;
  for(let d=19;d<LENGTH-16;d+=19){
    let u=(3.65+.28*(lap-1))*Math.sin(d*.034+.6+(lap-1)*1.24);const r=RAMPS.find(p=>d>p.d-24&&d<p.d+p.length+3);
    if(r)u=lerp(u,r.u,.86);
    const nearby=items.filter(o=>o.kind==='hazard'&&Math.abs(d-o.d)<6);
    if(nearby.some(o=>Math.abs(u-o.u)<o.r+1.7)){
      const candidates=[-6,-4,-2,0,2,4,6].sort((a,b)=>Math.abs(a-u)-Math.abs(b-u));
      u=candidates.find(v=>nearby.every(o=>Math.abs(v-o.u)>o.r+1.7))??u;
    }
    if(d>826&&d<860)continue;
    items.push({kind:'food',type:FOODS[n++%FOODS.length],d,u,height:r?rideHeight(d,u)-snowHeight(d,u)+1:1});
  }
  // A line of food marks the racing line above the ravine, including an apex pickup.
  for(const [d,h,t] of [[833,13.3,'cola'],[842,19,'burger'],[851,22,'fries']])items.push({kind:'food',type:t,d,u:0,height:h});
  return items.sort((a,b)=>a.d-b.d);
}
// Predict descent onto the actual down-slope/ravine, including forward air drag.
export function flightDuration(race){
  let d=race.d,speed=race.speed,y=race.y,v=race.vertical;
  const dt=1/40;
  for(let i=1;i<=240;i++){
    speed-=race.round.drag*speed*speed*dt;d+=speed*dt;v-=12.6*dt;y+=v*dt;
    const u=clamp(race.u+race.sideSpeed*(1-Math.exp(-.68*i*dt))/.68,-WIDTH,WIDTH);
    if(v<0&&y<=rideHeight(d,u))return i*dt;
  }
  return 6
}
export class Race {
  constructor(lap=1){
    this.round=roundFor(lap);this.lap=this.round.lap;this.objects=courseObjects(this.lap);
    this.driftMetres=0;this.rampFlips=0;this.fromRamp=false;this.airTime=0;this.flightEstimate=0;
    this.wind=0;this.snowType='packed';this.drifting=false;this.contactLoad=1;this.pitch=0;this.pitchRate=0;this.leanRate=0;this.yawRate=0;
    this.recovery=0;this.airApproach=0;this.phase='running';this.d=0;this.u=0;this.y=rideHeight(0,0);
    this.speed=this.round.startSpeed;this.sideSpeed=0;this.vertical=0;this.slip=0;this.yaw=0;this.lean=0;this.steer=0;this.air=false;this.angle=0;this.spin=0;this.turns=0;
    this.elapsed=0;this.picks=0;this.score=0;this.bestTrick=0;this.hits=0;this.driftScore=0;this.driftRun=0;this.grace=0;this.combo=0;this.lastPick=-30;this.airStart=0;this.superJump=false;this.events=[];this.sector=0;this.gapCleared=false;this.maxSpeed=0;this.lastRamp=null;
  }
  emit(kind,data={}){this.events.push({kind,...data})}
  launch(lift,fromRamp=false,superJump=false){
    if(this.air||this.phase!=='running')return;
    this.air=true;this.airTime=0;this.fromRamp=fromRamp;this.airStart=this.d;this.vertical=lift;this.spin=0;this.angle=0;this.turns=0;this.superJump=superJump;
    this.flightEstimate=flightDuration(this);
    this.emit('takeoff',{ramp:fromRamp,superJump});
  }
  land(){
    const nearest=Math.round(this.angle/TAU),error=Math.abs(this.angle-nearest*TAU),rough=this.angle>.55&&error>.93;
    const impactSpeed=Math.max(0,-this.vertical-grade(this.d)*this.speed);
    const count=rough?0:nearest,span=Math.round(this.d-this.airStart);this.air=false;this.angle=0;this.spin=0;this.vertical=0;
    if(rough){this.speed=Math.max(8,this.speed*.78);this.combo=0}
    if(count&&this.fromRamp)this.rampFlips+=count;
    if(count){this.bestTrick=Math.max(this.bestTrick,count);this.score+=count*count*250}
    if(this.superJump&&this.d>=858){this.gapCleared=true;this.score+=350}
    this.recovery=clamp(impactSpeed/13,.14,1.3);this.contactLoad=1+this.recovery*.7;
    this.pitchRate+=this.recovery*.9;this.emit('landing',{rough,count,span,impactSpeed,superJump:this.superJump});this.superJump=false;this.fromRamp=false;this.airTime=0;
  }
  collide(o){
    o.hitAt=this.elapsed;this.hits++;this.combo=0;this.grace=1.05;
    const impact=this.speed;const breakable=o.type==='bauble';
    this.speed=Math.max(8,this.speed*(breakable?.72:.51));this.sideSpeed=(this.u>=o.u?1:-1)*(breakable?1.7:4.3);
    this.yaw+=this.sideSpeed*.08;this.emit('hit',{object:o,impact,breakable});
  }
  step(dt,input={}){
    if(this.phase!=='running')return;
    this.elapsed+=dt;this.grace=Math.max(0,this.grace-dt);
    const preD=this.d,preU=this.u,preFloor=rideHeight(preD,preU),target=clamp(input.steer||0,-1,1);
    this.steer=lerp(this.steer,target,1-Math.exp(-dt*12));this.wind=windAt(this.d,this.elapsed,this.lap);
    this.snowType=snowAt(this.d,this.u,this.lap);const grip=gripAt(this.d,this.u,this.lap),drift=!!input.drift&&!this.air;
    const edge=ease(WIDTH-1.1,WIDTH,Math.abs(this.u));this.recovery*=Math.exp(-dt*6.8);
    const lateralDrag=this.air?.68:(drift?.78:3.25)*grip*(1+.12*this.recovery);
    const steering=this.steer*(this.air?4.65:drift?14.0:22.5)*(.72+this.speed*.017);
    const cornering=curvature(this.d)*this.speed*this.speed*(this.air?1:.64);
    const sideForce=steering-cornering-this.sideSpeed*lateralDrag+this.wind*(this.air?.65:.17)-(!this.air?bankAt(this.d)*4:0);
    this.sideSpeed=clamp(this.sideSpeed+(sideForce-Math.sign(this.u)*edge*(this.air?0:7.8))*dt,-12,12);
    this.u+=this.sideSpeed*dt;
    if(Math.abs(this.u)>WIDTH){this.u=Math.sign(this.u)*WIDTH;if(this.sideSpeed*this.u>0)this.sideSpeed*=-.23;this.speed-=dt*2}
    const powderDrag=this.snowType==='powder'?.45+edge*.85:0;
    const skidDrag=(drift?.053:.018)*Math.abs(this.sideSpeed);
    const acceleration=(this.air?0:9.81*grade(this.d)+1.08-powderDrag-skidDrag)-this.round.drag*this.speed*this.speed;
    this.speed=clamp(this.speed+acceleration*dt,7,this.round.maxSpeed);this.maxSpeed=Math.max(this.maxSpeed,this.speed);
    this.d=Math.min(LENGTH,this.d+this.speed*dt);
    this.slip=lerp(this.slip,Math.abs(this.sideSpeed)*(drift?1.4:.46),1-Math.exp(-7*dt));
    this.drifting=drift&&this.slip>2.3&&Math.abs(this.sideSpeed)>1.3&&edge<.93;
    // The inflated ring yaws into the skid, then damps out its angular momentum as grip returns.
    const targetYaw=clamp(-Math.atan2(this.sideSpeed,this.speed)*(drift?2.55:1),-1.2,1.2);
    this.yawRate+=((targetYaw-this.yaw)*37-this.yawRate*(drift?6.6:10.4))*dt;this.yaw+=this.yawRate*dt;
    const targetLean=clamp(-this.steer*.17-this.sideSpeed*.014-sideForce*.0055,-.46,.46);
    this.leanRate+=((targetLean-this.lean)*76-this.leanRate*12)*dt;this.lean+=this.leanRate*dt;
    const targetPitch=this.air?0:Math.atan((preFloor-rideHeight(this.d,this.u))/Math.max(.02,this.d-preD));
    this.pitchRate+=((clamp(targetPitch,-.46,.46)-this.pitch)*62-this.pitchRate*10)*dt;this.pitch+=this.pitchRate*dt;
    this.contactLoad=this.air?0:clamp(1+.60*this.recovery+.011*Math.abs(sideForce)-.20*edge,.65,1.95);
    const floor=rideHeight(this.d,this.u),r=this.lastRamp;
    if(!this.air){
      if(r&&preD<=r.d+r.length&&this.d>=r.d+r.length-.001&&Math.abs(preU-r.u)<=r.width/2+.1){
        this.y=Math.max(preFloor,snowHeight(r.d+r.length,preU)+r.rise);this.launch(r.lift+this.speed*.055,true,!!r.super);
      }else if(input.jump){this.launch(5.1,false,false)}
      else if(preFloor-floor>dt*this.speed*.8+.06){this.launch(-grade(this.d)*this.speed)}
      if(!this.air)this.y=floor;
    }
    this.lastRamp=rampAt(this.d,this.u)||null;
    if(this.air){
      this.airTime+=dt;this.vertical-=12.6*dt;this.y+=this.vertical*dt;
      if(input.trick){this.spin=lerp(this.spin,5.6,1-Math.exp(-5.3*dt));this.angle+=this.spin*dt}
      else if(this.angle>.02){const snap=Math.round(this.angle/TAU)*TAU;this.angle=lerp(this.angle,snap,1-Math.exp(-5*dt));this.spin=0}
      this.turns=Math.floor((this.angle+.12)/TAU);
      if(this.vertical<0&&this.y<=floor){this.y=floor;this.land()}
    }
    if(this.drifting&&!this.air){this.driftMetres+=Math.hypot(this.speed,this.sideSpeed)*dt;this.driftRun+=this.speed*dt;const gained=Math.floor(this.driftRun/3);if(gained){this.driftScore+=gained*5;this.score+=gained*5;this.driftRun-=gained*3}}else this.driftRun=0;
    for(const o of this.objects){if(o.d>this.d+2.55)break;if(o.d<this.d-2.55||o.used||o.hitAt!==undefined)continue;
      const delta=Math.abs(o.u-this.u),above=this.y-snowHeight(o.d,o.u);
      if(o.kind==='hazard'&&!this.grace&&delta<o.r+.54&&Math.abs(o.d-this.d)<o.depth+.54&&this.y-surfaceHeight(this.d,this.u)<o.height&&above> -1){this.collide(o)}
      if(o.kind==='food'&&delta<1.53&&Math.abs(o.d-this.d)<1.75&&Math.abs(above+.95-o.height)<1.72){
        o.used=true;o.pickTime=this.elapsed;this.combo=this.elapsed-this.lastPick<3.6?Math.min(5,this.combo+1):1;
        this.picks++;this.lastPick=this.elapsed;const gain=100+25*(this.combo-1);this.score+=gain;this.emit('food',{o,gain});
      }
    }
    const s=SECTORS.indexOf(sectorAt(this.d));if(this.sector!==s){this.sector=s;this.emit('sector',{sector:s})}
    if(this.d>=LENGTH){this.phase='finished';this.emit('finish')}
  }
}
