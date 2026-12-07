import * as T from '../vendor/three/three.module.min.js';
import {racingParts} from './models.js';
import {raceFinish} from './race-surfaces.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), C=c=>new T.Color(c);
const limit=(n,min,max)=>Math.max(min,Math.min(max,n));
const finite=(n,otherwise=0)=>Number.isFinite(n)?n:otherwise;
const snowWhite=C('#f7f6f2'), snowShade=C('#a6bed1'), snowEdge=C('#ffffff'), bronze=C('#eeb77c');
const glassBlue=C('#315094'), glassDark=C('#08172c'), glassPeak=C('#9dbde4'), glassSun=C('#bfe9ff');
let bindPose;

// Colour is baked per vertex as well as physically shaded, so the software renderer keeps
// the cold snow shadows and the front camera can see a mountain line reflected in each lens.
function prepareSurfaces(parts){
  const px=V(),n=V(),rgb=C(0),temp=C(0);
  for(const [part,group] of Object.entries(parts))for(const mesh of group.children){
    const g=mesh.geometry, pos=g.attributes.position, col=g.attributes.color, normals=g.attributes.normal;
    const isLens=part==='head'&&mesh.name==='metal';
    mesh.material=mesh.material.clone();
    if(isLens) {mesh.material.roughness=.15;mesh.material.metalness=.19;mesh.material.envMapIntensity=1.05;}
    else if(mesh.name==='glaze'){mesh.material.roughness=part==='tube'?.35:.26;mesh.material.metalness=.025;}
    const snowPart=(part==='torso'||part==='head')&&mesh.name==='soft';
    if(snowPart)raceFinish(mesh,'snow');
    if(part==='tube')raceFinish(mesh,'ripstop');
    for(let i=0;i<pos.count;i++){
      px.fromBufferAttribute(pos,i);n.fromBufferAttribute(normals,i);rgb.fromBufferAttribute(col,i);
      if((part==='torso'||part==='head')&&mesh.name==='soft'&&rgb.b>.79&&rgb.g>.76&&Math.abs(rgb.g-rgb.r)<.09){
        const rough=.5+.5*Math.sin(53*px.x+18*px.z)*Math.cos(49*px.y-11*px.x);
        const lumps=.007*Math.sin(16*px.x+7*px.y+5*px.z)*Math.cos(14*px.z-11*px.y)+.0045*Math.sin(27*px.y+16*px.z);
        pos.setXYZ(i,px.x+lumps*n.x,px.y+lumps*n.y,px.z+lumps*n.z);
        const underside=limit((1-n.y)*.30+.1*(1-n.z),0,.75);
        rgb.copy(snowWhite).lerp(snowShade,underside).lerp(snowEdge,.050*rough).multiplyScalar(.95+.06*rough);
        const sun=Math.max(0,.63*n.y-.69*n.x+.34*n.z-.45);
        rgb.lerp(bronze,sun*.055);
      }else if(isLens&&rgb.r<.025&&rgb.b>rgb.g*2){
        const side=px.x>=0?1:-1;
        const nx=(px.x-side*.198)/.185,ny=(px.y-1.554)/.18;
        const ridge=-.12+.071*Math.sin(nx*7+side*.8)+.046*Math.sin(nx*13-.3)-.06*nx;
        const thickness=limit((ny-ridge)*10+.35,0,1);
        rgb.copy(glassDark).lerp(glassBlue,.12+.50*thickness+.21*Math.max(0,ny));
        if(ny>ridge-.055&&ny<ridge+.035){temp.copy(glassPeak);rgb.lerp(temp,.49);}
        const highlight=Math.exp(-((nx+.44)**2*17+(ny-.53)**2*28));
        rgb.lerp(glassSun,.41*highlight);mesh.material.roughness=.15;
      }else if(part==='tube' && mesh.name==='glaze' && rgb.r>.47 && rgb.g<.42 && rgb.b<.17){
        const k=.48+.52*(n.x*-.54+n.y*.55+n.z*.38);rgb.multiplyScalar(.81+.24*limit(k,0,1));
      }
      col.setXYZ(i,rgb.r,rgb.g,rgb.b);
    }
    if(snowPart){g.computeVertexNormals();g.computeBoundingSphere()}
  }
  return parts;
}
function partSet(){if(!bindPose)bindPose=prepareSurfaces(racingParts());return Object.fromEntries(Object.entries(bindPose).map(([key,obj])=>[key,obj.clone(true)]));}
function joint(name,at,parent,parentBind,shape){
  const pivot=new T.Group();pivot.name=name;pivot.position.copy(at).sub(parentBind);parent.add(pivot);
  if(shape){shape.position.copy(at).multiplyScalar(-1);pivot.add(shape);}return pivot;
}

// Each tail is a double-sided continuous strip. The moving vertices are regular position
// attributes so they are read identically by WebGL and the software depth-buffer path.
const textile=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});
function makeCloth(parent,short){
  const steps=12,seams=4,rows=steps+1,columns=seams+1;
  const g=new T.BufferGeometry(),positions=new Float32Array(rows*columns*3),colors=[],indices=[];
  const orange=C(short?'#da6846':'#ed7444'),oat=C('#f6cb86'),dark=C(short?'#953d32':'#ad4533');
  for(let i=0;i<=steps;i++)for(let j=0;j<=seams;j++){
    const color=(i===steps-2||i===steps-4)?oat:(j===0||j===seams)?dark:orange;
    colors.push(color.r,color.g,color.b);
    if(i&&j){const k=i*columns+j;indices.push(k-columns-1,k-columns,k,k-columns-1,k,k-1);}
  }
  const attr=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);g.setAttribute('position',attr);
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.boundingSphere=new T.Sphere(V(-.06,.02,-.25),.9);
  const mesh=new T.Mesh(g,textile);mesh.name=short?'scarf-short-tail':'scarf-long-tail';mesh.castShadow=true;
  mesh.position.set(short?-.302:-.318,short?.006:.017,short?-.245:-.235);parent.add(mesh);
  const width=short?.092:.119,length=short?.46:.73,sign=short?1:-1;
  function update(clock,speed,breeze,bend,air,landing){
    const moving=limit(speed/25,0,1),wind=limit(breeze/5,-1,1);
    for(let i=0;i<=steps;i++){
      const s=i/steps,e=s*s*(3-2*s),xwave=Math.sin(clock*(4.4+1.9*moving)-s*5.1+sign*.53);
      const ywave=Math.sin(clock*(6.35+2.25*moving)-s*6.6+sign*.7);
      const lateral=s*(-.175+.040*sign)+e*(wind*.27-bend*.13)+e*xwave*(.016+.044*moving);
      const y=s*(-.22+.19*moving+.032*air)+e*(.34*landing+ywave*(.015+.044*moving));
      const z=-(.13+.84*moving)*length*s-.105*s-.06*Math.sin(Math.PI*s)-e*.027*xwave;
      const twist=.34+.34*sign+.46*Math.sin(clock*4.8-s*5)*e*(.20+.80*moving)+.29*wind*s;
      for(let j=0;j<=seams;j++){
        const v=2*j/seams-1,trim=(i===steps)?(.016*(1-Math.abs(v))):0,half=width*(.49-.09*s)*v;
        const fold=(1-v*v)*.014*Math.sin(s*Math.PI*1.3+.3*sign);
        attr.setXYZ(i*columns+j,lateral+Math.cos(twist)*half,y+Math.sin(twist)*half+fold,z+trim+Math.abs(v)*.006);
      }
    }
    attr.needsUpdate=true;g.computeVertexNormals();
  }
  return {update,geometry:g};
}

// Damped joints use substeps to make loading stalls and 30/60/120 Hz input agree.
function spring(){return {p:0,v:0};}
function advance(s,target,freq,damping,dt){
  s.v+=((target-s.p)*freq*freq-s.v*2*freq*damping)*dt;s.p+=s.v*dt;
}
function pulse(v){if(v===true)return 1;if(!Number.isFinite(v)||v<=0)return 0;return v>1?limit(v/18,.3,1):v;}
export function makeRacer(){
  const p=partSet(),object=new T.Group();object.name='championship-snowman-racer';
  const frame=new T.Group();frame.position.y=-.025;frame.name='bind-floor';object.add(frame);
  const zero=V(),seatAt=V(0,.51,0),neckAt=V(0,1.105,0),tube=joint('rubber-suspension',zero,frame,zero,p.tube);
  const torso=joint('rider-pelvis',seatAt,frame,zero,p.torso),collar=joint('flower-collar',neckAt,torso,seatAt,p.collar);
  const head=joint('neck-and-glasses',neckAt,torso,seatAt,p.head),arms=[];
  for(const side of [-1,1]){
    const name=side<0?'left':'right',shoulderAt=V(side*.42,.91,.005),elbowAt=V(side*.67,.94,.13);
    const shoulder=joint(name+'-shoulder',shoulderAt,torso,seatAt,p[name+'Upper']);
    const elbow=joint(name+'-elbow',elbowAt,shoulder,shoulderAt,p[name+'Lower']);arms.push({side,shoulder,elbow});
  }
  const tails=[makeCloth(collar,false),makeCloth(collar,true)];
  const roll=spring(),pitch=spring(),turn=spring(),headPan=spring(),headTilt=spring(),shoulders=spring(),seat=spring(),breeze=spring();
  const channels=[roll,pitch,turn,headPan,headTilt,shoulders,seat,breeze];
  let t=0,lastTime=null,lastSpeed=null,previousAir=false,previousFall=0,lastImpact=0,lastLand=0,landKick=0,hitKick=0,accel=0;
  function update(delta,state={}){
    const clock=finite(state.time,t+Math.max(0,finite(delta))),speed=limit(finite(state.speed),0,65);
    const steer=limit(finite(state.steer),-1,1),side=limit(finite(state.sideSpeed)/10,-1,1),wind=limit(finite(state.wind),-7,7);
    const lean=limit(finite(state.lean),-.7,.7),yaw=limit(finite(state.yaw),-1.3,1.3),slip=limit(finite(state.slip)/12,0,1);
    const air=Boolean(state.air),vertical=limit(finite(state.vertical),-27,24),angle=finite(state.angle),turns=Math.max(0,finite(state.turns));
    let dt=limit(finite(delta),0,.10);
    if(lastTime===null||clock<lastTime-.000001){
      for(const s of channels){s.p=0;s.v=0;}t=clock;lastSpeed=speed;previousAir=air;previousFall=vertical;
      lastImpact=lastLand=landKick=hitKick=accel=0;
      // A repeated course starts from exactly the same bind pose, even for an existing rig.
      dt=0;
    }
    const hit=pulse(state.impact),land=pulse(state.landing);
    if(hit>lastImpact+.04)hitKick=Math.max(hitKick,hit);
    if(land>lastLand+.035||(!air&&previousAir))landKick=Math.max(landKick,land,limit(-previousFall/14,0,1));
    if(dt>0){const instantaneous=limit((speed-lastSpeed)/dt,-30,18);accel+=(instantaneous-accel)*(1-Math.exp(-dt*7));}
    t=clock;lastTime=clock;lastSpeed=speed;previousAir=air;previousFall=vertical;lastImpact=hit;lastLand=land;
    const pace=limit(speed/28,0,1), carve=limit(.57*steer+.49*side-.31*lean,-1,1);
    const airborne=air?1:0, tuck=air?limit(.38+.45*Math.abs(Math.sin(angle*.50))+.075*Math.min(turns,2),0,1):0;
    const powder=air?0:pace*pace*(.50*Math.sin(t*12.7)+.30*Math.sin(t*19.1+.4)+.20*Math.sin(t*28.3));
    const rollTarget=-.255*carve-.032*wind/5+.055*hitKick*Math.sign(side||steer||1);
    const pitchTarget=.085*pace+.055*accel/12+.15*tuck+.068*landKick-.10*hitKick;
    const turnTarget=-yaw*.205+steer*.047,headLook=-yaw*.43+steer*.22+.06*side;
    const headNod=-.40*pitch.p-.060*landKick-.085*tuck+.054*limit(vertical/14,-1,1);
    const liftArms=air?(.35+.20*tuck):(.14*slip+.18*hitKick);
    const springGoal=.039*airborne-.175*landKick-.082*hitKick+.014*powder;
    const count=Math.ceil(dt*120),h=count?dt/count:0;
    for(let i=0;i<count;i++){
      advance(roll,rollTarget,11.8,.72,h);advance(pitch,pitchTarget,10,.73,h);advance(turn,turnTarget,10.4,.74,h);
      advance(headPan,headLook,9.3,.80,h);advance(headTilt,headNod,12.0,.62,h);advance(shoulders,liftArms,11,.70,h);
      advance(seat,springGoal,22,.55,h);advance(breeze,wind,5.4,.77,h);
    }
    landKick*=Math.exp(-dt*8.6);hitKick*=Math.exp(-dt*7.7);
    const breath=.005*Math.sin(t*3.1)*(1-.65*pace),squash=Math.min(0,seat.p);
    tube.scale.set(1-.12*squash,1+.32*squash,1-.10*squash);
    tube.position.y=.025*(1-tube.scale.y);
    torso.position.set(-roll.p*.11,seatAt.y+seat.p+breath,hitKick*.014);
    torso.rotation.set(pitch.p,turn.p,roll.p,'YXZ');torso.scale.set(1-squash*.13,1+squash*.20,1-squash*.13);
    head.rotation.set(headTilt.p+.014*powder,headPan.p,-roll.p*.39,'YXZ');
    head.position.y=neckAt.y-seatAt.y+.22*seat.p;collar.rotation.set(pitch.p*-.12,headPan.p*.12,roll.p*-.08);
    for(const arm of arms){const s=arm.side,outside=Math.max(0,-s*carve),wobble=.017*Math.sin(t*9.1+s*.8)*pace;
      arm.shoulder.rotation.set(-.05-.13*shoulders.p+.08*landKick+wobble,s*(.09*tuck-.07*outside),s*(shoulders.p+.26*outside-.06*landKick),'ZXY');
      arm.elbow.rotation.set(.16*tuck-.15*landKick-.085*outside,s*(.055*tuck+.10*outside),s*(.045*wobble+.10*shoulders.p),'YXZ');
    }
    for(const tail of tails)tail.update(t,speed,breeze.p,carve,airborne,-squash);
  }
  update(0,{speed:0,time:0});lastTime=null;
  return {object,update,dispose(){for(const tail of tails)tail.geometry.dispose();}};
}
