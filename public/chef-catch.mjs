// Assisted arcade physics. Catching requires actual blade/food contact.
export const CATCH={duration:60,goal:40,lanes:[-.86,0,.86],z:1.28,bladeY:1.16,gravity:6.8,radius:.28,maxAirborne:6};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class CatchShift{
 constructor(seed=4101){this.seed=seed;this.reset()}
 reset(){this.phase='idle';this.paused=false;this.time=0;this.remaining=CATCH.duration;this.patties=[];this.deliveries=[];this.events=[];this.aim={x:0,z:CATCH.z};this.tool={x:0,y:CATCH.bladeY,z:CATCH.z,pitch:0};this.caught=0;this.missed=0;this.combo=0;this.bestCombo=0;this.score=0;this.spawned=0;this.nextSpawn=.2;this.nextBurst=0;this.catchKick=0;this.lastLane=-1;this.sequence=0;this.finishSent=false;this.rng=this.seed;this.level=1;this.effects=[];}
 random(){this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0;return this.rng/4294967296}
 emit(type,detail={}){this.events.push({type,...detail})}drain(){return this.events.splice(0)}
 start(){this.reset();this.phase='playing';this.emit('start')}
 pause(){if(this.phase==='playing')this.paused=true}
 resume(){this.paused=false}
 get multiplier(){return Math.min(4,1+Math.floor(this.combo/5))}
 get won(){return this.caught>=CATCH.goal}
 get burstReady(){return this.phase==='playing'&&!this.paused&&this.time>=this.nextBurst&&this.patties.filter(p=>p.state==='flying').length<CATCH.maxAirborne}
 move(x){if(Number.isFinite(x))this.aim.x=clamp(x,-1.08,1.08)}
 lane(index){this.move(CATCH.lanes[clamp(index,0,2)])}
 burst(){if(!this.burstReady)return false;this.launch();this.nextBurst=this.time+1.1;return true}
 launch(){if(this.time>CATCH.duration-1.6||this.patties.filter(p=>p.state==='flying').length>=CATCH.maxAirborne)return false;
  let lane=Math.floor(this.random()*3);if(lane===this.lastLane&&this.random()<.75)lane=(lane+1+Math.floor(this.random()*2))%3;this.lastLane=lane;
  const target=CATCH.lanes[lane],start=target+(this.random()-.5)*.4,vy=4.7+this.random()*.55,y=1.12,catchY=CATCH.bladeY+.075;
  const flight=(vy+Math.sqrt(vy*vy-2*CATCH.gravity*(catchY-y)))/CATCH.gravity;
  const p={id:++this.sequence,x:start,y,z:CATCH.z,vx:(target-start)/flight,vy,angle:0,omega:Math.PI*2/flight,age:0,target,lane,landAt:this.time+flight,state:'flying',gold:(this.spawned+1)%9===0,squash:0};
  this.patties.push(p);this.spawned++;this.emit('launch',{id:p.id,lane,gold:p.gold});return p;
 }
 advance(dt){if(this.paused||this.phase!=='playing'||!Number.isFinite(dt)||dt<=0)return;let left=Math.min(dt,.25);while(left>1e-8){const step=Math.min(left,1/120);this.step(step);left-=step}}
 step(dt){
  this.time=Math.min(CATCH.duration,this.time+dt);if(CATCH.duration-this.time<1e-8)this.time=CATCH.duration;this.remaining=Math.max(0,CATCH.duration-this.time);const level=this.time<18?1:this.time<38?2:3;if(level!==this.level){this.level=level;this.emit('level',{level})}
  const difference=this.aim.x-this.tool.x;this.tool.x+=clamp(difference,-dt*8.5,dt*8.5);this.catchKick*=Math.exp(-dt*13);this.tool.y=CATCH.bladeY-this.catchKick*.055;this.tool.pitch=-this.catchKick*.14;
  if(this.time>=this.nextSpawn){this.launch();this.nextSpawn=this.time+(.84-.47*Math.min(1,this.time/53))}
  for(const p of this.patties){
   p.age+=dt;if(p.state==='flying'){
    const before=p.y;p.vy-=CATCH.gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.omega*dt;
    const surface=this.tool.y+.075;
    if(p.vy<0&&before>=surface&&p.y<=surface){
     if(Math.abs(p.x-this.tool.x)<=.34){this.catch(p);continue}
     p.state='missed';p.age=0;this.missed++;this.combo=0;this.emit('miss',{x:p.x,id:p.id});
    }
   }else if(p.state==='caught'){
    const t=Math.min(1,p.age/.11);p.x=this.tool.x;p.y=this.tool.y+.075;p.angle+=(Math.PI*2-p.angle)*Math.min(1,dt*20);p.squash=Math.sin(t*Math.PI)*.17;
    if(t>=1){p.state='serving';p.age=0;p.from={x:p.x,y:p.y};this.emit('send',{id:p.id})}
   }else if(p.state==='serving'){
    const t=Math.min(1,p.age/.48),q=t*t*(3-2*t);p.x=p.from.x+(2.1-p.from.x)*q;p.y=p.from.y+(1.23-p.from.y)*q+Math.sin(t*Math.PI)*.65;p.z=CATCH.z+(1.1-CATCH.z)*q;p.angle=Math.PI*2+Math.sin(t*Math.PI)*.3;p.squash=0;
    if(t>=1){p.state='done';this.deliveries.push({id:p.id,time:this.time,gold:p.gold});this.emit('serve')}
   }else if(p.state==='missed'){p.vy-=CATCH.gravity*dt;p.y=Math.max(1.11,p.y+p.vy*dt);p.angle+=dt*3;p.squash=.13*Math.exp(-p.age*8);if(p.age>.45)p.state='done'}
  }
  this.patties=this.patties.filter(p=>p.state!=='done');this.deliveries=this.deliveries.filter(d=>this.time-d.time<1.8);
  if(this.time>=CATCH.duration&&!this.finishSent){this.phase='finished';this.finishSent=true;this.emit('finish',{won:this.won});}
 }
 catch(p){p.state='caught';p.age=0;p.y=this.tool.y+.075;this.caught++;this.combo++;this.bestCombo=Math.max(this.bestCombo,this.combo);const points=(p.gold?30:10)*this.multiplier;this.score+=points;this.catchKick=1;this.emit('catch',{id:p.id,x:p.x,points,combo:this.combo,multiplier:this.multiplier,gold:p.gold});}
}
