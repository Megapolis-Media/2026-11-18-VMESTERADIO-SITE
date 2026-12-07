import * as T from '../vendor/three/three.module.min.js';
import {center, centerSlope, snowHeight} from '../game/engine.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const floorAt = (x, z) => snowHeight(-z, x - center(-z));
const TAU = Math.PI * 2;

// Contact is on the rear quarter of the torus, projected onto the actual piste or ramp.
// Unit right = (cos heading, 0, sin heading), forward = (sin heading, 0, -cos heading).
export function tubeContact(race, side, out = {}) {
  const heading = Math.atan(centerSlope(race.d)) - (race.yaw || 0);
  const rx = Math.cos(heading), rz = Math.sin(heading);
  out.x = center(race.d) + race.u + side * .74 * rx - .28 * rz;
  out.z = -race.d + side * .74 * rz + .28 * rx;
  out.y = floorAt(out.x, out.z)+(race.support?.(-out.z,out.x-center(-out.z))||0);
  out.rx = rx; out.rz = rz;
  return out;
}

// Wind in m/s towards world +X. Relative velocity is reflected in the local slope normal,
// so a descending grain also bounces correctly on the sloping deck far below world Y=0.
export function advanceSnowParticle(p, dt, wind = 0) {
  p.age += dt;
  if (p.age >= p.life || p.settled) return;
  const drag = p.drag, air = 1 - Math.exp(-drag * dt);
  p.vx += (wind - p.vx) * air;
  p.vz *= 1 - air;
  p.vy = p.vy * (1 - air) - p.gravity * dt;
  p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
  const h = floorAt(p.x, p.z) + p.clearance;
  if (p.y > h) return;
  p.y = h;
  if (!p.restitution || p.bounces >= 1) { p.settled = true; return; }
  const dx = (floorAt(p.x + .08, p.z) - floorAt(p.x - .08, p.z)) / .16;
  const dz = (floorAt(p.x, p.z + .08) - floorAt(p.x, p.z - .08)) / .16;
  const inv = 1 / Math.hypot(dx, 1, dz), nx = -dx * inv, ny = inv, nz = -dz * inv;
  const normalSpeed = p.vx * nx + p.vy * ny + p.vz * nz;
  if (normalSpeed >= -.55) { p.settled = true; return; }
  const bounce = -p.restitution * normalSpeed;
  p.vx = (p.vx - normalSpeed * nx) * .52 + bounce * nx;
  p.vy = (p.vy - normalSpeed * ny) * .52 + bounce * ny;
  p.vz = (p.vz - normalSpeed * nz) * .52 + bounce * nz;
  p.bounces++;
}

function dynamic(array, size) {
  return new T.BufferAttribute(array, size).setUsage(T.DynamicDrawUsage);
}
function polygonBatch(cap, vertices, faces, palette, name) {
  const geom = new T.BufferGeometry(), xyz = dynamic(new Float32Array(cap * vertices * 3), 3);
  const colors = new Float32Array(xyz.array.length), index = [];
  for (let i = 0; i < cap; i++) {
    for (let j = 0; j < vertices; j++) {
      const color = palette(i, j); colors.set([color.r, color.g, color.b], 3*(i*vertices+j));
    }
    for (const v of faces) index.push(i * vertices + v);
  }
  geom.setIndex(index); geom.setAttribute('position', xyz); geom.setAttribute('color', new T.BufferAttribute(colors, 3));
  const mat = new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide});
  const mesh = new T.Mesh(geom, mat); mesh.name = name; mesh.frustumCulled = false; mesh.visible = false;
  return {mesh, xyz, vertices, collapse(slot) {
    xyz.array.fill(0, slot*vertices*3, (slot+1)*vertices*3);
  }};
}
function seeded(seed) { return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296; }
const tetra = [0,2,1,1,2,3,0,1,3,3,2,0];
const swatches = (...values) => values.map(v => new T.Color(v));
function particleSlots(n) { return Array.from({length:n}, () => ({live:false})); }

// Dedicated pictures for coarse snow, ornament edges and sparkles. Index order and vertex
// palettes are fixed for the software depth renderer, which caches colours by geometry.
function grains(root, cap, tints, name) {
  const batch = polygonBatch(cap, 4, tetra, (i,j) => tints[(i*3+j)%tints.length], name);
  root.add(batch.mesh);
  const particles = particleSlots(cap); let cursor = 0;
  return {batch, particles, take() { return particles[cursor++ % cap]; }, update(dt, wind, active) {
    let visible = false, changed = false;
    for (let i = 0; i < cap; i++) {
      const p = particles[i]; if (!p.live) continue;
      changed = true; advanceSnowParticle(p, dt, wind);
      if (!active || p.age >= p.life) { batch.collapse(i); p.live = false; continue; }
      visible = true;
      const f = p.age / p.life, r = p.size * (1 - f*f*f), spin = p.turn + p.age * (p.settled ? 1 : p.rot);
      const c = Math.cos(spin)*r, s = Math.sin(spin)*r, flat = p.settled ? .17 : p.flat;
      const a = i*4, pos = batch.xyz;
      pos.setXYZ(a, p.x+c, p.y, p.z+s);
      pos.setXYZ(a+1, p.x-c*.45-s*.5, p.y+r*flat, p.z-s*.45+c*.5);
      pos.setXYZ(a+2, p.x-c*.52+s*.55, p.y-r*flat*.50, p.z-s*.52-c*.55);
      pos.setXYZ(a+3, p.x-c*.54-s*.25, p.y-r*flat*.80, p.z-s*.54+c*.25);
    }
    batch.mesh.visible = visible; if (changed) batch.xyz.needsUpdate = true;
  }};
}

// Only the fine airborne powder uses per-pixel transparency. On the software path a puff
// is a sparse, deterministic spray of small bright crystals instead of an opaque disc.
function clouds(root, cap, software) {
  const particles = particleSlots(cap), flecks = 8, rand = seeded(77261);
  let mesh, batch, pos, attrs, cursor = 0;
  const seeds = Float32Array.from({length:cap}, () => rand());
  const offsets = Float32Array.from({length:cap*flecks*3}, () => 2*rand()-1);
  if (software) {
    const palette = swatches('#c8dce7','#deebf0','#f4f6ee','#bdd5e2');
    batch = polygonBatch(cap*flecks, 4, tetra, (i,j) => palette[(i+j)%4], 'Powder mist · dispersed microcrystals');
    mesh = batch.mesh; pos = batch.xyz;
  } else {
    const geo = new T.BufferGeometry(); pos = dynamic(new Float32Array(cap*3),3);
    attrs = dynamic(new Float32Array(cap*2),2);
    geo.setAttribute('position',pos); geo.setAttribute('mist',attrs); geo.setAttribute('seed',new T.BufferAttribute(seeds,1));
    const mat = new T.ShaderMaterial({transparent:true, depthWrite:false,
      uniforms:{viewportH:{value:640}},
      vertexShader:`attribute vec2 mist; attribute float seed; uniform float viewportH; varying vec2 mistData;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(mist.x*projectionMatrix[1][1]*viewportH/max(.1,-mv.z),1.,168.); mistData=vec2(mist.y,seed);}`,
      fragmentShader:`varying vec2 mistData;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
        void main(){vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); if(r>1.||mistData.x<=.002) discard;
        vec2 s=vec2(mistData.y*53.,mistData.y*19.); float n=.63*noise(q*3.1+s)+.37*noise(q*8.6-s);
        float alpha=mistData.x*(1.-smoothstep(.02,.95,r))*(.20+.82*n);
        gl_FragColor=vec4(mix(vec3(.58,.75,.83),vec3(.98,.99,.97),n*.73+.22),alpha);
        #include <colorspace_fragment>
        }`});
    mesh = new T.Points(geo,mat); mesh.name='Translucent snow mist'; mesh.frustumCulled=false;
    const size=new T.Vector2(); mesh.onBeforeRender=(renderer)=>{mat.uniforms.viewportH.value=renderer.getDrawingBufferSize(size).y;};
  }
  root.add(mesh);
  return {take() { return particles[cursor++ % cap]; }, update(dt,wind,active) {
    let changed=false, visible=false;
    for(let i=0;i<cap;i++){
      const p=particles[i]; if(!p.live)continue; changed=true; advanceSnowParticle(p,dt,wind);
      if(!active || p.age>=p.life){
        p.live=false;
        if(software){for(let j=0;j<flecks;j++)batch.collapse(i*flecks+j);}else attrs.setXY(i,0,0);
        continue;
      }
      visible=true;
      const f=p.age/p.life, radius=p.size*(.42+1.50*f), opacity=p.opacity*(1-f*f)*Math.min(1,.32+f*10);
      if(!software){pos.setXYZ(i,p.x,p.y,p.z); attrs.setXY(i,radius,opacity); continue;}
      for(let j=0;j<flecks;j++){
        const slot=i*flecks+j, k=slot*3;
        const radiusX=offsets[k]*radius, radiusY=offsets[k+1]*radius*.65, radiusZ=offsets[k+2]*radius;
        const x=p.x+radiusX, y=p.y+radiusY, z=p.z+radiusZ;
        // Small whisked flakes, seen from above, behind or from the side.
        const r=(.026+Math.abs(offsets[k+1])*.034)*opacity*1.4;
        pos.setXYZ(slot*4,x-r,y,z);pos.setXYZ(slot*4+1,x+r,y+r*.7,z+r*.45);
        pos.setXYZ(slot*4+2,x+r*.23,y+r*1.1,z-r*.53);pos.setXYZ(slot*4+3,x,y-r*.6,z+r*.6);
      }
    }
    mesh.visible=visible; if(changed){pos.needsUpdate=true;if(attrs)attrs.needsUpdate=true;}
  }};
}

function tracks(root,cap) {
  const bands=5, perEnd=2*bands, faces=[];
  for(let side=0;side<2;side++)for(let b=0;b<bands-1;b++){
    const a=side*bands+b;faces.push(a,a+1,a+perEnd,a+perEnd,a+1,a+perEnd+1);
  }
  const shades=swatches('#e1ecf0','#c0d3de','#9cbacb','#f4f8f6','#dce9ec');
  const batch=polygonBatch(cap,perEnd*2,faces,(slot,j)=>shades[j%bands],'Twin carved tracks and snow berms');
  const mat=batch.mesh.material;mat.polygonOffset=true;mat.polygonOffsetFactor=-2;mat.polygonOffsetUnits=-2;
  root.add(batch.mesh);let cursor=0,lastD=-Infinity,previousValid=false;
  const last=new Float32Array(perEnd*3), next=new Float32Array(perEnd*3);
  const across=[-.88,-.36,.18,.67,.99],height=[0,.006,.003,.085,.002];
  function write(edge,side,offset,drift,load,type) {
    const width=(.113+drift*.142+.035*load)*(type==='ice'?.71:type==='powder'?1.22:1);
    for(let b=0;b<bands;b++){
      const a=across[b]*width*side,x=edge.x+edge.rx*a,z=edge.z+edge.rz*a;
      const k=(offset+b)*3;next[k]=x;next[k+1]=floorAt(x,z)+.041+height[b]*(.6+drift+.25*load)*(type==='ice'?.35:1);next[k+2]=z;
    }
  }
  return {break(){previousValid=false;lastD=-Infinity;}, clear(){cursor=0;previousValid=false;lastD=-Infinity;batch.xyz.array.fill(0);batch.xyz.needsUpdate=true;batch.mesh.visible=false;},
    sample(d,l,r,slip,load,type){
      if(d-lastD<.34)return;
      write(l,-1,0,slip,load,type);write(r,1,bands,slip,load,type);
      if(previousValid && d-lastD<3.1){
        const offset=(cursor++%cap)*perEnd*6; batch.xyz.array.set(last,offset);batch.xyz.array.set(next,offset+perEnd*3);
        batch.xyz.needsUpdate=true;batch.mesh.visible=true;
      }
      last.set(next);lastD=d;previousValid=true;
    }};
}

export function snowEffects(scene,software=false) {
  const root=new T.Group();root.name='Snow physics';scene.add(root);
  const granular=grains(root,software?160:320,swatches('#c9dee8','#ebf1f3','#ffffff','#b0cedd','#f7f7ec'),'Loose snow crystals');
  const chips=grains(root,software?24:56,swatches('#b53f38','#ec9444','#d9ecee','#9de1dc','#b84e49','#338f82'),'Holiday glass edges');
  const ice=grains(root,software?30:42,swatches('#98c8de','#d4edf0','#f7fcff','#bde3ed'),'Ice splinters');
  const shines=grains(root,software?14:22,swatches('#fff5b3','#fff0a1','#efb953','#fffdf0'),'Sparkles');
  const flashes=grains(root,4,swatches('#ffffff','#fffdde','#fffdf3','#f5fbff'),'Camera flashes');
  const fog=clouds(root,software?27:74,software),trail=tracks(root,software?68:150);
  const systems=[granular,chips,ice,shines,flashes,fog];
  const random=seeded(10975), contacts=[{},{}];
  let lens=0;const approaching=[];let grainsDue=0, mistDue=0, airDue=0,prevD=NaN,prevLap=null,wasAir=false,fallSpeed=0;
  function spawn(group,x,y,z,vx,vy,vz,size,lifetime,drag,gravity,restitution=0,flat=.52,opacity=.52) {
    const p=group.take();Object.assign(p,{live:true,x,y,z,vx,vy,vz,size,life:lifetime,age:0,drag,gravity,restitution,
      clearance:group===fog?.035:size*.28,bounces:0,settled:false,opacity,flat,turn:random()*TAU,rot:(.45+random())*5});
  }
  function burst(x,y,z,kind,count=12) {
    const group=kind==='glass'?chips:kind==='ice'?ice:kind==='pick'?shines:granular;
    const glass=kind==='glass',snow=group===granular;
    const total=Math.min(software?52:96,Math.max(0,Math.round(count)));
    for(let i=0;i<total;i++){
      const a=random()*TAU,speed=2.2+random()*(glass?5.8:6.7),scale=snow?.08+random()*.12:glass?.047+random()*.12:.065+random()*.10;
      spawn(group,x+(random()-.5)*.54,y+random()*.30,z+(random()-.5)*.48,
        Math.cos(a)*speed,2.4+random()*4.8,Math.sin(a)*speed,scale,.80+random()*.70,snow?1.4:1,10.4,glass?.23:.16,glass?.26:.49);
    }
    if(snow)for(let i=0;i<Math.ceil(total/8);i++){
      const a=i*2.39+random()*.5;
      spawn(fog,x+.23*Math.cos(a),y+.08,z+.23*Math.sin(a),2.1*Math.cos(a),1.25+random(),2.1*Math.sin(a),.35+random()*.24,.61+random()*.36,2.1,1.4,0,.4,.46);
    }
  }
  function spray(race,side,contact,intensity,speed,load,mist,compression=0) {
    const powder=race.snowType==='powder',frozen=race.snowType==='ice';
    const activeSide = Math.sign(race.sideSpeed || (race.steer || 0));
    const edgeWeight=side===activeSide?1.18:.81;
    const lateral=side*((.7+random()*1.35)+(intensity*4.3+compression*1.65)*edgeWeight);
    const aft=.4+random()*(1.55+intensity*1.55)+compression*.48;
    // The snow is initially stationary on the hill, receives momentum from the moving tube,
    // then separates. Retaining some forward speed keeps the spray close to the back rim.
    const forward=speed*(mist?.27+random()*.13:.37+random()*.22)-aft;
    const vx=contact.rx*lateral+contact.rz*forward;
    const vz=contact.rz*lateral-contact.rx*forward;
    const tangentY=snowHeight(race.d+.4,race.u)-snowHeight(race.d,race.u);
    const vy=1.0+random()*1.0+(intensity*4.0+compression*2.25)*edgeWeight*(.52+random()*.53)+clamp(tangentY/.4,-.54,.55)*forward;
    const x=contact.x+(random()-.5)*.21,z=contact.z+(random()-.5)*.20;
    const y=Math.max(contact.y,floorAt(x,z))+(mist?.13:.10);
    if(mist){
      const r=(.28+intensity*.39+compression*.22)*(.75+random()*.48)*(powder?1.18:1);
      spawn(fog,x,y,z,vx,vy,vz,r,.56+random()*.55+intensity*.22,mist?2.45:2,2.55,0,.50,frozen?.23:.38+intensity*.20);
    }else{
      const scale=(.04+random()*(.065+intensity*.060))*(.91+.14*load);
      spawn(frozen?ice:granular,x,y,z,vx,vy,vz,scale,.61+random()*.65,1.15+random()*.64,10.1+random()*1.4,.15+random()*.11,frozen?.34:.53);
    }
  }
  function landing(race,load,speed) {
    const impulse=clamp(.65+fallSpeed*.09+load*.23,.70,2.15),n=software?13:24;
    for(let i=0;i<n;i++){
      const j=i%2; spray(race,j?1:-1,contacts[j],.63,speed,load,false,impulse);
      if(i%3===0)spray(race,j?1:-1,contacts[j],.78,speed,load,true,impulse);
    }
  }
  function airborne(race,dt,speed,wind){
    const above=race.y-floorAt(center(race.d)+race.u,-race.d);
    const nearApex=clamp(1-Math.abs(race.vertical || 0)/5.7,0,1)*clamp((above-.85)/2.3,0,1);
    if(!nearApex)return;
    airDue+=dt*(software?23:45)*nearApex;
    while(airDue>=1){airDue--;
      const side=random()<.5?-1:1,axis=Math.atan(centerSlope(race.d));
      const rightX=Math.cos(axis),rightZ=Math.sin(axis),ahead=1.0+1.25*random(),lateral=side*(.42+.59*random());
      const x=center(race.d)+race.u+lateral*rightX+ahead*rightZ,z=-race.d+lateral*rightZ-ahead*rightX;
      // Moving air carries grains past either cheek; speed stays far below the rider's speed.
      // They sweep past even with a perfectly straight take-off or a side-on camera.
      const forward=speed*(.16+.15*random());
      spawn(granular,x,race.y+1.0+random()*1.04,z,wind*.72+rightZ*forward, .2+random()*.56,
        -rightX*forward,.023+random()*.031,.26+random()*.20,2.4,1.6,0,.39);
    }
  }
  function towardsCamera(x,y,z,camera,kind='snow',power=1){
    const group=kind==='ice'?ice:granular;
    for(let i=0;i<(software?12:26);i++){
      const p=group.take(),flight=.28+random()*.18;
      // Ballistic path aimed at the lens, in world coordinates. No screen-positioned sprite.
      const tx=camera.position.x+(random()-.5)*1.5,ty=camera.position.y+(random()-.5)*1.0,tz=camera.position.z;
      Object.assign(p,{live:true,x,y,z,vx:(tx-x)/flight,vy:(ty-y)/flight+5.2*flight,vz:(tz-z)/flight,size:(.022+random()*.038)*power,life:.8,age:0,drag:.04,gravity:10.4,restitution:.15,clearance:.02,bounces:0,settled:false,opacity:1,flat:.6,turn:random()*TAU,rot:3});
      approaching.push(p);
    }
  }
  return {burst,towardsCamera,get count(){return granular.particles.filter(p=>p.live).length+ice.particles.filter(p=>p.live).length},get lens(){return lens}, flash(x,y,z){spawn(flashes,x,y,z,0,0,0,.21,.095,0,0,0,.95);},
    update(dt,time,race,motion=true,camera=null){
      dt=clamp(dt,0,.10);lens*=Math.exp(-dt*2.7);
      if(camera)for(let i=approaching.length-1;i>=0;i--){const p=approaching[i];if(!p.live||p.age>p.life){approaching.splice(i,1);continue}if(Math.hypot(p.x-camera.position.x,p.y-camera.position.y,p.z-camera.position.z)<1.15){lens=Math.min(1,lens+.24);p.age=p.life;approaching.splice(i,1)}}
      const lap=race.lap||1,discontinuity=Number.isFinite(prevD)&&(lap!==prevLap||race.d<prevD-.08||race.d-prevD>Math.max(12,(race.speed||0)*.6));
      if(discontinuity){trail.clear();grainsDue=mistDue=airDue=fallSpeed=0;wasAir=false;for(const group of systems)group.update(0,0,false);}
      const advancing=Number.isFinite(prevD)&&race.d>prevD+.0001,wind=race.wind||0;
      const speed=race.speed||0,load=clamp(race.contactLoad??1,0,2);
      if(!motion){trail.break();grainsDue=mistDue=airDue=0;}
      else if(race.air){trail.break();fallSpeed=Math.max(fallSpeed,-(race.vertical||0));if(advancing)airborne(race,dt,speed,wind);}
      else if(advancing && !discontinuity){
        tubeContact(race,-1,contacts[0]);tubeContact(race,1,contacts[1]);
        if(wasAir){landing(race,load,speed);fallSpeed=airDue=0;}
        const skid=clamp(Math.abs(race.sideSpeed||0)*.112+(race.slip||0)*.035+(race.drifting?.13:0),0,1.35);
        const ground=race.snowType==='ice'?.40:race.snowType==='powder'?1.32:1;
        trail.sample(race.d,contacts[0],contacts[1],skid,load,race.snowType);
        const gain=(.26+.74*clamp(load,.0,1.65))*clamp(speed/15,.32,1.52)*(software?.65:1);
        grainsDue+=dt*gain*(48+skid*150)*Math.sqrt(ground);
        mistDue+=dt*gain*(12+skid*48)*ground;
        for(const mist of [false,true]){
          let budget=mist?mistDue:grainsDue;
          while(budget>=1){budget--;
            const outside= Math.sign(race.sideSpeed||race.steer||1),s=random()<(skid>.25?.70:.50)?outside:-outside;
            spray(race,s,contacts[s>0?1:0],skid,speed,load,mist);
          }
          if(mist)mistDue=budget;else grainsDue=budget;
        }
      }
      for(const group of systems)group.update(dt,wind,motion);
      prevD=race.d;prevLap=lap;wasAir=!!race.air;
    },
    dispose(){scene.remove(root);root.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
  };
}
