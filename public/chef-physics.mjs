// A single real rigid patty: fixed-step gravity, angular velocity and grill contact.
// Independent of rendering and input devices. No frame/video drives this state.
export const KITCHEN={grillY:1.05,radius:.28,halfHeight:.055,gravity:8,serve:{x:2.1,y:1.14,z:1.1}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
export class ChefPhysics{
 constructor(){this.reset()}
 reset(){this.phase='idle';this.paused=false;this.time=0;this.phaseTime=0;this.heat=[0,0];this.side=0;this.flips=0;this.served=0;this.events=[];this.pendingThrow=null;this.pendingServe=false;this.body={x:-.2,y:KITCHEN.grillY+KITCHEN.halfHeight,z:1.08,vx:0,vy:0,vz:0,angle:0,omega:0,squash:0};this.tool={x:-.72,y:1.22,z:.84,pitch:0};this.aim={x:-.2,z:1.08};this.carryStart=null;this.launchHeight=0;this.maxHeight=0;}
 emit(type,detail={}){this.events.push({type,...detail})}drain(){return this.events.splice(0)}
 setPhase(p){this.phase=p;this.phaseTime=0;this.emit('phase',{phase:p})}
 start(){this.reset();this.setPhase('grilling');this.emit('start')}
 pause(){if(this.phase==='idle'||this.phase==='served')return;this.paused=true;this.emit('pause')}
 resume(){this.paused=false;this.emit('resume')}
 get ready(){return this.phase==='ready'||this.phase==='cooked'}
 get canServe(){return this.heat[0]>=2.1&&this.heat[1]>=2.1}
 scoop(){if(this.paused||!this.ready)return false;this.carryStart={...this.tool};this.aim={x:this.body.x,z:this.body.z};this.setPhase('scooping');this.emit('scrape');return true}
 move(x,z){if(this.paused||!['held','scooping'].includes(this.phase))return;this.aim.x=clamp(x,-.75,.75);this.aim.z=clamp(z,.78,1.42);}
 throw(strength=.5,drift=0){if(this.paused)return false;if(this.phase==='scooping'){this.pendingThrow={strength,drift};return true}if(this.phase!=='held')return false;
  strength=clamp(strength,0,1);const b=this.body;b.vy=3.25+strength*1.7;b.vx=clamp(drift,-1,1)*.35;b.vz=0;b.omega=Math.PI*KITCHEN.gravity/(2*b.vy+.2);this.launchHeight=b.y;this.maxHeight=b.y;this.setPhase('airborne');this.emit('flip',{strength});return true;
 }
 serve(){if(this.paused||!this.canServe||!['cooked','held'].includes(this.phase))return false;
  if(this.phase==='cooked'){this.scoop();this.pendingServe=true;return true}this.carryStart={...this.tool};this.setPhase('carrying');return true;
 }
 advance(dt){if(this.paused||this.phase==='idle'||this.phase==='served'||!Number.isFinite(dt)||dt<=0)return;let left=Math.min(dt,.25);while(left>1e-8){const step=Math.min(left,1/120);this.step(step);left-=step;}}
 step(dt){this.time+=dt;this.phaseTime+=dt;const b=this.body,t=this.tool,k=KITCHEN;b.squash*=Math.exp(-dt*12);
  if(['grilling','second','ready','cooked'].includes(this.phase)){
   this.heat[this.side]=Math.min(2.1,this.heat[this.side]+dt);
   const rest={x:b.x-.52,y:1.21,z:b.z-.18};for(const key of ['x','y','z'])t[key]+=(rest[key]-t[key])*Math.min(1,dt*5);t.pitch*=Math.exp(-dt*8);
   if(this.heat[this.side]>=2.1&&['grilling','second'].includes(this.phase))this.setPhase(this.canServe?'cooked':'ready');
  }else if(this.phase==='scooping'){
   const p=smooth(this.phaseTime/.42),start=this.carryStart;t.x=start.x+(b.x-start.x)*p;t.z=start.z+(b.z-start.z)*p;t.y=start.y+(k.grillY+.018-start.y)*p;t.pitch=0;
   if(p>=1){t.y=k.grillY+.025;this.setPhase('held');if(this.pendingServe){this.pendingServe=false;this.serve()}else if(this.pendingThrow){const q=this.pendingThrow;this.pendingThrow=null;this.throw(q.strength,q.drift)}}
  }else if(this.phase==='held'){
   const response=1-Math.exp(-dt*13);t.x+=(this.aim.x-t.x)*response;t.z+=(this.aim.z-t.z)*response;t.y+=(1.2-t.y)*response;b.x=t.x;b.z=t.z;b.y=t.y+k.halfHeight+.025;b.angle=this.side*Math.PI;
  }else if(this.phase==='airborne'){
   b.vy-=k.gravity*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.angle+=b.omega*dt;this.maxHeight=Math.max(this.maxHeight,b.y);
   t.pitch=-.22*Math.exp(-this.phaseTime*8);t.y+=(1.16-t.y)*Math.min(1,dt*6);
   const extent=k.radius*Math.abs(Math.sin(b.angle))+k.halfHeight*Math.abs(Math.cos(b.angle));
   if(b.vy<0&&b.y-extent<=k.grillY){
    if(Math.abs(b.x)>1.12||b.z<.63||b.z>1.72){this.setPhase('missed');this.emit('miss');return}
    b.y=k.grillY+extent;b.squash=clamp(Math.abs(b.vy)*.055,.06,.24);this.settleFrom=b.angle;this.side=Math.cos(b.angle)<0?1:0;this.settleTo=Math.round(b.angle/Math.PI)*Math.PI;this.flips++;b.vy=0;b.omega=0;this.setPhase('settling');this.emit('land',{impact:b.squash});
   }
  }else if(this.phase==='settling'){
   const p=smooth(this.phaseTime/.24);b.angle=this.settleFrom+(this.settleTo-this.settleFrom)*p;b.y=k.grillY+k.radius*Math.abs(Math.sin(b.angle))+k.halfHeight*Math.abs(Math.cos(b.angle));
   if(p>=1){b.angle=this.side*Math.PI;b.y=k.grillY+k.halfHeight;this.setPhase(this.canServe?'cooked':this.heat[this.side]>=2.1?'ready':'second')}
  }else if(this.phase==='carrying'){
   const p=smooth(this.phaseTime/1.35),from=this.carryStart;t.x=from.x+(k.serve.x-from.x)*p;t.z=from.z+(k.serve.z-from.z)*p;t.y=from.y+(k.serve.y+.13-from.y)*p+Math.sin(p*Math.PI)*.26;
   b.x=t.x;b.z=t.z;b.y=t.y+k.halfHeight+.025;b.angle=this.side*Math.PI;if(p>=1){this.setPhase('assembling');this.emit('place')}
  }else if(this.phase==='assembling'){
   const p=smooth(this.phaseTime/.5);b.y=(k.serve.y+.21)*(1-p)+(k.serve.y+.08)*p;t.x+=dt*.32;t.z-=dt*.35;t.y+=dt*.08;
   if(this.phaseTime>=1.15){this.served=1;this.setPhase('served');this.emit('serve')}
  }else if(this.phase==='missed'){b.vy-=k.gravity*dt;b.y=Math.max(.08,b.y+b.vy*dt);}
 }
}
