import {chatScreens} from './chat-screens.js?v=78';
import {FAR,SNOW_AHEAD,SNOW_BEHIND,nextTileAfter,snowVisible} from './terrain-window.js';
import {bonusModel} from './bonus-models.js?v=75';
import {winterObstacle} from './obstacles.js';
import * as T from '../vendor/three/three.module.min.js';
import {food} from '../game/models.js';
import {chalet,cableTower} from '../game/alpine.js?v=72';
import {resortPine,ridgeFir,bluff} from '../game/resort.js';
import {raceArch,grandstand,gondola,mittGate,rampMesh} from '../game/champ-course.js?v=72';
import {obstacle,spectator,toyCase,banner,damagedBauble} from '../game/champ-props.js?v=72';
import {LENGTH,WIDTH,RAMPS,center,centerSlope,grade,snowAt,windAt,surfaceHeight,snowHeight,rideHeight,clamp} from '../game/engine.js';
import {snowEffects} from './snow-effects.js?v=72';
import {makeRacer} from '../game/champ-rider.js';
import {makeCrew} from '../game/champ-crew.js?v=72';
import {cameraRig} from './camera.js?v=75';
import {windsock,floodlight} from '../game/course-weather.js';
let pisteMaterial;
function snowSurface(){
  if(pisteMaterial)return pisteMaterial;
  const size=256,c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d'),image=ctx.createImageData(size,size);let seed=71;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const r=seed/4294967296;
    const phase=y*Math.PI*2/size,groom=x*Math.PI*2/16+.38*Math.sin(phase)+.17*Math.sin(phase*3);
    const groove=.5+.5*Math.cos(groom),agglomerate=Math.sin(x*Math.PI/16+.7*Math.sin(phase*3))*Math.cos(phase*9);
    const v=Math.round(235+10*groove+7*r+3*agglomerate),i=4*(y*size+x);image.data.set([v-2,v,Math.min(255,v+3),255],i);
  }
  ctx.putImageData(image,0,0);const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  pisteMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,side:T.DoubleSide,map,bumpMap:map,bumpScale:.035});return pisteMaterial;
}
let shadowMap;
function contactShadow(r){
  if(!shadowMap){const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,31);g.addColorStop(0,'rgba(40,70,95,.62)');g.addColorStop(.55,'rgba(48,85,110,.25)');g.addColorStop(1,'rgba(60,100,120,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);shadowMap=new T.CanvasTexture(c)}
  const o=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));o.rotation.x=-Math.PI/2;o.userData.shadow=true;return o
}
const template=new Map();
function copy(key,create){if(!template.has(key))template.set(key,create());return template.get(key).clone(true)}
const groundColor=new T.Color(),skies=new Map();
function skyFor(lap){
  const name='/game/ridge.webp';
  if(!skies.has(name)){const env=new T.TextureLoader().load(name);env.colorSpace=T.SRGBColorSpace;env.mapping=T.EquirectangularReflectionMapping;skies.set(name,env)}
  return skies.get(name)
}
const stripes=[-96,-62,-40,-23,-13,-9.6,-7.7,-7.54,-6.8,-5.75,-4.7,-3.65,-1.85,0,1.85,3.65,4.7,5.75,6.8,7.54,7.7,9.6,13,23,40,62,96];
function terrain(start,lap){
  const vertices=[],colors=[],uv=[],indices=[];
  for(let i=0;i<=12;i++){const d=start+2*i;
    for(const u of stripes){
      const distanceOutside=Math.max(0,Math.abs(u)-27);
      const foothill=distanceOutside*(.15*Math.sin(d/46+u*.026)+.08*Math.sin(d/21)-.30);
      vertices.push(center(d)+u,snowHeight(d,u)+foothill,-d);uv.push(u*.58,d*.21);
      const snow=snowAt(d,u,lap),ice=snow==='ice'&&Math.abs(u)<7.4,abyss=snowHeight(d,u)-snowHeight(d,u)>2;
      groundColor.set(abyss?'#627d90':ice?(lap===3?'#aab0c2':'#9bb7c9'):Math.abs(u)>8?(lap===3?'#d6d5dc':'#c7d4da'):snow==='powder'?'#f1f3f2':lap===3?'#dddce1':'#dde5e9');
      // Cross-course shadows break up the groomed field. All marks use world coordinates.
      const undulation=.5+.5*Math.sin(d*.25+u*.84+1.4*Math.sin(d*.083));
      const shoulder=Math.max(0,Math.min(1,(Math.abs(u)-5)/12));
      const forestShade=shoulder*undulation*(.16+.065*Math.sin(d*.14));
      groundColor.multiplyScalar(1-forestShade);
      groundColor.multiplyScalar(.964+.03*Math.sin(u*.39+d*.15));colors.push(groundColor.r,groundColor.g,groundColor.b)
    }
  }
  for(let i=0;i<12;i++)for(let j=0;j<stripes.length-1;j++){const a=i*stripes.length+j,b=a+stripes.length;indices.push(a,a+1,b,a+1,b+1,b)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();g.userData.piste=true;return new T.Mesh(g,snowSurface())
}
function cullGroup(d){const group=new T.Group();group.userData.d=d;return group}
function marker(side){const g=new T.Group(),pole=new T.Mesh(new T.CylinderGeometry(.035,.045,2.1,6),new T.MeshStandardMaterial({color:'#25695c'}));pole.position.y=1.05;g.add(pole);const flag=new T.Mesh(new T.BoxGeometry(.61,.46,.03),new T.MeshStandardMaterial({color:side>0?'#ec602c':'#15805a'}));flag.position.set(side*.28,1.71,0);flag.rotation.z=side*.09;g.add(flag);return g}
function place(group,obj,d,u,scale=1,yaw=0,dy=0){obj.position.set(center(d)+u,snowHeight(d,u)+dy,-d);obj.scale.setScalar(scale);obj.rotation.y=yaw;group.add(obj);return obj}
function ramp(r){
  const source=rampMesh(r.length,r.width,r.rise,!!r.super),out=new T.Group();
  source.updateMatrixWorld(true);
  source.traverse(m=>{if(!m.isMesh)return;const geom=m.geometry.clone();geom.applyMatrix4(m.matrixWorld);
    const pos=geom.attributes.position;for(let i=0;i<pos.count;i++){
      const d=r.d-pos.getZ(i),u=r.u+pos.getX(i);
      pos.setXYZ(i,center(d)+u,pos.getY(i)+snowHeight(d,u)+.045,-d)
    }
    geom.computeVertexNormals();geom.computeBoundingSphere();out.add(new T.Mesh(geom,m.material))
  });return out
}
function cable(a,b){const delta=b.clone().sub(a);const m=new T.Mesh(new T.CylinderGeometry(.045,.045,delta.length(),5),new T.MeshStandardMaterial({color:'#344a51'}));m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m}
function boostCrystal(){
 const g=new T.Group();g.name='Снежный турбо';
 const core=new T.Mesh(new T.OctahedronGeometry(.47,0),new T.MeshStandardMaterial({color:'#86fbff',emissive:'#27b9db',emissiveIntensity:1.6,metalness:.25,roughness:.18}));core.scale.y=1.65;g.add(core);
 const halo=new T.Mesh(new T.TorusGeometry(.78,.045,6,40),new T.MeshBasicMaterial({color:'#97f8ff'}));halo.rotation.x=Math.PI/2;g.add(halo);
 for(let i=0;i<6;i++){const a=i*Math.PI/3,arm=new T.Mesh(new T.CylinderGeometry(.032,.032,.48,5),new T.MeshBasicMaterial({color:'#e4ffff'}));arm.position.set(Math.cos(a)*.58,.15,Math.sin(a)*.58);arm.rotation.z=Math.PI/2;arm.rotation.y=-a;g.add(arm)}
 return g;
}
const focus=new T.Vector3();
export function createWorld(race,software=false){
  const inScreenZone=(d,side)=>{const slot=Math.round((d-100)/90);return race.endless&&race.chatScreens!==false&&slot>=0&&side===(slot%2?1:-1)&&Math.abs(d-(100+slot*90))<19};
  const routeLength=420;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.17,FAR);
  const director=cameraRig(camera),environment=skyFor(race.lap),sunset=race.lap===3;
  scene.background=new T.Color('#afc2ce');scene.fog=new T.FogExp2(sunset?'#c3acb2':race.lap===2?'#aebfcd':'#b9c9d2',race.lap===2?.0075:.0053);
  scene.add(new T.HemisphereLight(sunset?'#ffe3ce':'#e4edf3',sunset?'#8497ab':'#879eaf',sunset?1.06:1.20));
  const sun=new T.DirectionalLight(sunset?'#ffc498':race.lap===2?'#edf4ff':'#fff0d6',2.50);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-19,right:19,top:21,bottom:-20,near:.5,far:78});sun.shadow.normalBias=.036;sun.shadow.bias=-.0002;scene.add(sun,sun.target);
  const chunks=new Map(),snowTiles=new Map(),owned=new Set(),fans=[],cabins=[],items=[],shadows=[],socks=[],woods=[];
  const chunk=d=>{const n=Math.floor(d/24);if(!chunks.has(n)){const g=cullGroup(24*n+12);chunks.set(n,g);scene.add(g)}return chunks.get(n)};
  const shadowTemplate=contactShadow(1);owned.add(shadowTemplate.geometry);owned.add(shadowTemplate.material);
  function castOnSnow(d,u,radius,stretch=1){
    const o=shadowTemplate.clone();const x=u+.42*radius,dist=d+.25*radius;
    o.position.set(center(dist)+x,snowHeight(dist,x)+.09,-dist);o.rotation.order='ZYX';
    o.rotation.x=-Math.PI*.5-Math.atan(grade(dist));o.rotation.z=0;
    o.scale.set(radius*stretch,radius*.76,1);chunk(d).add(o);return o
  }
  const put=(key,fn,d,u,s=1,yaw=0,dy=0)=>{
    if(software){const tree=key.startsWith('fir')||key==='racepine',building=key==='house'||key==='racechalet'||key==='stands';
      if(tree||building||key==='raceice'||key==='racebauble'||key==='racelog')castOnSnow(d,u,(tree?1.8:building?3.2:1.55)*s,tree?1.5:1.15)}
    return place(chunk(d),copy(key,fn),d,u,s,yaw,dy)
  };
  function addSnow(d){const o=terrain(d,race.lap);o.name='piste-'+d;o.receiveShadow=true;scene.add(o);snowTiles.set(d,o);owned.add(o.geometry)}
  for(let d=-SNOW_BEHIND;d<=routeLength+SNOW_AHEAD;d+=24)addSnow(d);
  const seenRamps=new WeakSet();function addRamp(r){seenRamps.add(r);const o=ramp(r);chunk(r.d).add(o);o.traverse(m=>{if(m.isMesh)owned.add(m.geometry)})}
  for(const r of race.ramps)if(r.d<routeLength)addRamp(r);
  const standsAt=[13,150,374,651,807,867,1126,1228];
  function fan(d,u,index,angle,stand=null,local=null){const variant=index%8;
    const crew=!stand||index%4===0?makeCrew(variant):null;
    const group=crew?.object||copy('fan'+variant,()=>spectator(variant,index%2));
    if(stand){stand.add(group);group.position.set(...local);group.rotation.y=angle}
    else place(chunk(d),group,d,u,1,angle);
    fans.push({d,group,crew,id:index,press:variant===3||variant===7});
  }
  for(let i=0,d=-17;d<routeLength+34;i++,d+=11.7){
    const corridor=standsAt.some(v=>Math.abs(v-d)<11);
    for(const side of [-1,1]){if(inScreenZone(d,side))continue;const n=.5+.5*Math.sin(i*53.1+side*2),off=(corridor?24:11.5)+n*7;
      const close=put('fir'+i%4,()=>resortPine(i%4),d+2*side,side*off,.82+.45*n,i*1.72);
      const far=place(chunk(d+2*side),copy('far'+i%3,()=>ridgeFir(i%3)),d+2*side,side*off,close.scale.x*1.12,i*1.72);
      woods.push({d:d+2*side,close,far});
      if(i%2===0){put('far'+i%3,()=>ridgeFir(i%3),d+4,side*(23+n*9),1.2+n*.55,i);put('marker'+side,()=>marker(side),d,side*8.15,.85,-Math.atan(centerSlope(d)))}
    }
    if(i%11===5&&!corridor&&!inScreenZone(d,-1))put('house',chalet,d,-18,.92,.35);
  }
  for(const [i,d] of standsAt.entries()){
    const side=i%3===0?-1:1,angle=-side*Math.PI/2+.24;
    const stand=put('stands',grandstand,d,side*12.2,1,angle);
    const rows=stand.userData.spectatorRows||[{y:.34,z:1.04},{y:.86,z:.02},{y:1.38,z:-1}];
    for(let j=0;j<(software?7:13);j++){const row=rows[j%3];fan(d,0,i*17+j,.04*Math.sin(j),stand,[-3.4+((j*5+i)%8)*.96,row.y,row.z])}
    fan(d+4,side*12.8,3,angle+.18);fan(d-6,side*13.15,7,angle-.12);
    put('banner'+i%3,()=>banner(i%3),d+9,side*9.6,1,angle);
  }
  for(const [i,d] of [41,220,463,706,936,1170].entries()){
    const s=i%2?1:-1;put('case',toyCase,d,s*14.5,1.45,-s*.85);
    for(let j=0;j<4;j++)fan(d-5+j*2.35,-s*(12.8+.55*(j%2)),i*12+j,s*1.12)
  }
  for(const d of [5,1213]){const side=d<10?1:-1;put('banner0',()=>banner(0),d+4,side*9.2,1,-side*.9)}
  for(const d of [92,325,465,603,752,790,876,1080]){
    const side=d%2?1:-1;const sock=put('windsock',windsock,d,side*13.15);
    socks.push({d,fabric:sock.getObjectByName('fabric')})
  }
  if(sunset)for(const d of [0,132,385,755,877,1118,1203,1236])for(const side of [-1,1])put('stadiumlight',floodlight,d,side*14.5,1.08,-side*.75);
  for(const [type,d] of [])put('arch'+type,()=>raceArch(type),d,0,1,-Math.atan(centerSlope(d))).scale.x=1.42;
  for(const d of [])put('mitt',mittGate,d,0,1,-Math.atan(centerSlope(d))).scale.x=1.42;
  for(const d of [785,815,843,862]){for(const s of [-1,1])put('bluff',bluff,d,s*(15+2*Math.sin(d)),.74,.19*s)}
  for(const d of [185,565,918]){
    const a=new T.Vector3(center(d)-21,snowHeight(d,-21)+10,-d),b=new T.Vector3(center(d+44)+21,snowHeight(d+44,21)+12,-d-44);
    const line=cable(a,b);chunk(d+22).add(line);owned.add(line.geometry);owned.add(line.material);
    for(const [p,dist] of [[a,d],[b,d+44]]){const tower=put('tower',cableTower,dist,p.x-center(dist),1);tower.position.y=p.y-8}
    const car=copy('liftcar',gondola);chunk(d+22).add(car);cabins.push({car,a,b,d});
  }
  const seenItems=new WeakSet();function addItem(o){seenItems.add(o);
    const h=o.kind==='hazard';let fn;
    if(o.kind==='superBoost'||o.kind==='timeBonus')fn=()=>bonusModel(o.type);else if(o.kind==='boost')fn=boostCrystal;else if(!h)fn=()=>food(o.type,{branded:false});else if(o.type==='pine')fn=()=>resortPine(1);else if(o.type==='chalet')fn=chalet;else fn=()=>winterObstacle(o.type);
    const scale=!h?(o.kind==='superBoost'||o.kind==='timeBonus'?1.65:o.kind==='boost'?1.5:1.55):o.type==='chalet'?.82:o.type==='ice'?.86:o.type==='pine'?.45:1.0,ground=snowHeight(o.d,o.u);
    const obj=put('race'+o.type,fn,o.d,o.u,scale,h?(o.type==='chalet'?-.22:.09*Math.sin(o.d)):.1,h?0:o.height-.50+snowHeight(o.d,o.u)-ground);
    const base=obj.position.y;items.push({o,obj,base,scale});
  }
  for(const o of race.objects)if(o.d<routeLength)addItem(o);
  let builtTo=nextTileAfter(routeLength+72),snowBuiltTo=nextTileAfter(routeLength+SNOW_AHEAD);const screens=race.endless&&race.chatScreens!==false?chatScreens(scene,race.config.text):null;
  function extendWorld(){

    while(snowBuiltTo<race.d+SNOW_AHEAD){addSnow(snowBuiltTo);snowBuiltTo+=24}
    for(const [d,o] of snowTiles)if(d+24<race.d-SNOW_BEHIND){scene.remove(o);o.geometry.dispose();owned.delete(o.geometry);snowTiles.delete(d)}
    while(builtTo<race.d+240){const d=builtTo;builtTo+=24;
      for(const side of [-1,1]){if(inScreenZone(d,side))continue;put('fir'+(Math.floor(d/24)%4),()=>resortPine(Math.floor(d/24)%4),d,side*(15+3*Math.sin(d)),.9);put('marker'+side,()=>marker(side),d,side*8.15,.85)}
      if(Math.floor(d/24)%9===0&&!inScreenZone(d,-1))put('house',chalet,d,-24,.9,.3);
    }
    for(const o of race.objects)if(o.d<race.d+210&&!seenItems.has(o))addItem(o);
    for(const r of race.ramps)if(r.d<race.d+210&&!seenRamps.has(r))addRamp(r);
    for(const [id,g] of chunks)if(g.userData.d<race.d-150){scene.remove(g);g.traverse(o=>{if(o.geometry&&owned.has(o.geometry)){o.geometry.dispose();owned.delete(o.geometry)}});chunks.delete(id)}
    for(let i=items.length-1;i>=0;i--)if(items[i].o.d<race.d-150)items.splice(i,1);
    for(const list of [woods,fans,socks,cabins])for(let i=list.length-1;i>=0;i--)if(list[i].d<race.d-150)list.splice(i,1);
  }
  const rider=new T.Group(),body=new T.Group(),rig=makeRacer(),model=rig.object;model.position.y=-.83;body.position.y=.83;body.add(model);rider.add(body);scene.add(rider);
  const shadow=contactShadow(1.43);scene.add(shadow);shadows.push(shadow);
  for(const group of chunks.values()){group.traverse(o=>{if(o.isMesh&&!o.userData.shadow){o.castShadow=!o.receiveShadow;o.receiveShadow=true}})}
  rider.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  const fx=snowEffects(scene,software);let first=true,shake=0,impact=0,landing=0,lastFlash=-2,orbit=0;
  function event(e){const x=center(race.d)+race.u;
    if(e.kind==='hit'){shake=.18;impact=.88;
      if(e.breakable){const part=items.find(i=>i.o===e.object);
        if(part){part.cracked=copy('cracked',damagedBauble);part.cracked.position.copy(part.obj.position);part.cracked.scale.copy(part.obj.scale);part.cracked.rotation.copy(part.obj.rotation);chunk(e.object.d).add(part.cracked)}}
      fx.burst(x,race.y+.25,-race.d,'snow',42);fx.burst(x,race.y+.85,-race.d,e.breakable?'glass':e.object.type==='ice'?'ice':'snow',e.breakable?28:50);fx.towardsCamera(x,race.y+.65,-race.d,camera,e.object.type==='ice'?'ice':'snow')}
    if(e.kind==='landing'){fx.burst(x,race.y+.20,-race.d,'snow',e.count>=2?58:32);landing=clamp((e.impactSpeed||8)/12,.3,1.25);shake=e.rough?.13:.052}
    if(['boost','superBoost','timeBonus'].includes(e.kind))fx.burst(center(e.o.d)+e.o.u,race.y+1,-e.o.d,'ice',28);
    if(e.kind==='landing'&&e.count>=2)fx.towardsCamera(x,race.y+.35,-race.d,camera,'snow',.7);
    if(e.kind==='food')fx.burst(center(e.o.d)+e.o.u,race.y+1,-e.o.d,'pick',9)
  }
  function frame(dt,t,w,h,motion=true,intro=1,broadcast=true){
    extendWorld();screens?.frame(race,dt);
    const {d,u,y}=race,x=center(d)+u;const trackAngle=Math.atan(centerSlope(d)),height=snowHeight(d,u)+race.support();
    if(environment.image?.complete&&environment.image.naturalWidth&&!scene.userData.panorama){scene.background=environment;scene.environment=environment;scene.environmentIntensity=.48;scene.backgroundIntensity=sunset?.84:.88;scene.userData.panorama=environment}
    for(const group of chunks.values()){const ahead=group.userData.d-d;group.visible=ahead> -46&&ahead<(software?88:148)}
    for(const [start,o] of snowTiles)o.visible=snowVisible(start,d);
    for(const tree of woods){const near=Math.abs(tree.d-d)<(software?29:61);tree.close.visible=near;tree.far.visible=!near}
    for(const {d:sd,fabric} of socks)if(Math.abs(sd-d)<120){
      const cross=windAt(sd,t,race.lap);fabric.rotation.y=-Math.atan2(1.0,cross);fabric.rotation.z=-.42+Math.min(.36,Math.abs(cross)*.07)+(motion?.045*Math.sin(t*9+sd):0)
    }
    for(const {o,obj,base,scale,cracked} of items){if(Math.abs(o.d-d)>125)continue;
      if(o.kind!=='hazard'){const age=o.used?t-o.pickTime:0;obj.visible=!o.used||age<.25;
        if(!obj.visible)continue;const f=o.used?clamp(age/.25,0,1):0,ox=center(o.d)+o.u;obj.position.set(ox+(x-ox)*f,base+(motion?.12*Math.sin(t*2.3+o.d):0)+f*.8,-o.d+(o.d-d)*f);obj.rotation.y=motion?(o.kind==='boost'?t*1.8:o.kind==='superBoost'||o.kind==='timeBonus'?.22*Math.sin(t*2+o.d):.42*Math.sin(t*1.5+o.d)):0;obj.scale.setScalar(scale*(1-f))}
      else if(o.type==='bauble'&&o.hitAt!==undefined){
        obj.visible=false;if(cracked){const age=t-o.hitAt;cracked.visible=age<.20;cracked.rotation.z=.09*Math.sin(age*27);
          if(age>=.20&&!o.fragments){o.fragments=true;fx.burst(obj.position.x,base+1.2,obj.position.z,'glass',34)}}
      }
    }
    for(const f of fans){if(Math.abs(f.d-d)>55)continue;const intensity=motion?clamp(1-Math.abs(f.d-d)/29,0,1):0,excited=intensity>.12;
      if(f.crew)f.crew.update(t+f.id*.47,intensity,motion);
      else f.group.rotation.z=excited?.036*Math.sin(t*3.1+f.id):0;
      if(!first&&excited&&f.press&&Math.abs(f.d-d)<14&&t-lastFlash>.82&&Math.sin(f.id*.8+t*4)>.8){f.group.getWorldPosition(focus);fx.flash(focus.x,focus.y+1.38,focus.z);lastFlash=t}
    }
    for(const {car,a,b,d:lineD} of cabins)if(Math.abs(lineD-d)<160){const f=.5+.44*Math.sin(t*.16+lineD);car.position.lerpVectors(a,b,f);car.position.y-=2.74;car.rotation.z=.035*Math.cos(t*.32+lineD)}
    rider.position.set(x,y,-d);rider.rotation.y=Math.PI-trackAngle+race.yaw;
    impact*=Math.exp(-dt*6.8);landing*=Math.exp(-dt*6);
    rig.update(dt,{speed:race.speed,steer:race.steer,sideSpeed:race.sideSpeed,air:race.air,angle:race.angle,yaw:race.yaw,lean:race.lean,slip:race.slip,vertical:race.vertical,wind:race.wind,time:t,impact,landing,turns:race.turns});
    body.rotation.x=-(race.air&&motion?race.angle:race.pitch);body.rotation.z=race.lean*.52+(race.bankTilt||0)+(race.rollAngle||0);
    shadow.position.set(x,height+.075,-d);shadow.rotation.order='ZYX';shadow.rotation.x=-Math.PI*.5-Math.atan(grade(d));shadow.scale.setScalar(clamp(1-(y-height)*.04,.45,1));
    fx.update(dt,t,race,motion,camera);
    shake*=Math.exp(-dt*10);orbit=director.update(race,dt,t,w,h,motion,intro,broadcast,shake);
    sun.target.position.set(x,y,-d-4);sun.position.set(x-(sunset?31:24),y+(sunset?17:24),-d-15);first=false

  }
  return {scene,camera,frame,event,get orbit(){return orbit},get lens(){return fx.lens},get snowCount(){return fx.count},dispose(){screens?.dispose();sun.shadow.dispose();fx.dispose();rig.dispose();for(const m of owned)m.dispose();for(const s of shadows){s.geometry.dispose();s.material.dispose()}}}
}
