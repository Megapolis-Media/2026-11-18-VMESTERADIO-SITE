import * as T from './vendor/three/three.module.min.js';
import {RoomEnvironment} from './vendor/three/RoomEnvironment.js';
import {createChefAvatar} from './chef-avatar.mjs';
import {createChefKitchen} from './chef-kitchen.mjs';
import {KITCHEN} from './chef-physics.mjs';
const clamp=T.MathUtils.clamp;

export function createChefWorld(){
 const scene=new T.Scene();scene.background=new T.Color('#e9e5d9');scene.fog=new T.Fog('#e9e5d9',13,26);
 const kitchen=createChefKitchen();scene.add(kitchen.group);
 const avatar=createChefAvatar();avatar.group.position.set(0,0,-.45);scene.add(avatar.group);
 scene.add(new T.HemisphereLight(0xe5edff,0x314032,.48));
 const key=new T.DirectionalLight(0xfff8ec,1.65);key.position.set(-3.5,7,5);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.bias=-.0002;key.shadow.normalBias=.018;scene.add(key);
 const rim=new T.DirectionalLight(0xc9dcff,.55);rim.position.set(3.5,4,-3);scene.add(rim);
 const warm=new T.PointLight(0xffbe87,2.2,9,2);warm.position.set(-2.2,3.2,-1);scene.add(warm);
 function mesh(g,m,parent=scene){const o=new T.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 const steel=new T.MeshPhysicalMaterial({color:0xc2c5bd,metalness:.86,roughness:.27,clearcoat:.4});
 const tool=new T.Group();tool.name='PhysicalSpatula';scene.add(tool);
 const shape=new T.Shape();shape.moveTo(-.22,-.28);shape.quadraticCurveTo(-.27,-.28,-.27,-.22);shape.lineTo(-.24,.23);shape.quadraticCurveTo(-.24,.28,-.18,.28);shape.lineTo(.18,.28);shape.quadraticCurveTo(.24,.28,.24,.23);shape.lineTo(.27,-.22);shape.quadraticCurveTo(.27,-.28,.22,-.28);shape.closePath();
 for(let x=-.13;x<=.14;x+=.13){const h=new T.Path();h.moveTo(x-.023,-.15);h.lineTo(x+.023,-.15);h.lineTo(x+.023,.15);h.lineTo(x-.023,.15);h.closePath();shape.holes.push(h)}
 const blade=mesh(new T.ExtrudeGeometry(shape,{depth:.016,bevelEnabled:true,bevelSize:.004,bevelThickness:.004,bevelSegments:2,steps:1}),steel,tool);blade.rotation.x=-Math.PI/2;
 const neckPoints=[[0,.015,-.22],[0,.05,-.38],[0,.14,-.51],[0,.16,-.67]].map(p=>new T.Vector3(...p));mesh(new T.TubeGeometry(new T.CatmullRomCurve3(neckPoints),16,.027,10,false),steel,tool);
 const handle=mesh(new T.CapsuleGeometry(.048,.36,6,16),new T.MeshStandardMaterial({color:0x183f2c,roughness:.68}),tool);handle.rotation.x=Math.PI/2;handle.position.set(0,.16,-.78);
 const handPoint=new T.Vector3(0,.16,-.78);
 const data=new Uint8Array(256*256*4);let seed=410;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){const grain=140+random()*110,o=(y*256+x)*4;data[o]=grain;data[o+1]=grain;data[o+2]=grain;data[o+3]=255;}
 const grain=new T.DataTexture(data,256,256);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(2,2);grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true;
 const patty=new T.Group();patty.name='RigidPatty';scene.add(patty);
 const sideMat=new T.MeshPhysicalMaterial({color:0xa7533e,roughness:.58,bumpMap:grain,bumpScale:.018,clearcoat:.3,clearcoatRoughness:.35});
 const topMat=sideMat.clone(),bottomMat=sideMat.clone();
 const geo=new T.CylinderGeometry(.278,.285,.11,64,5),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=Math.sin(x*63+z*41)*.004+Math.cos(z*79-x*17)*.003;p.setXYZ(i,x*(1+n*2),y+n*.55,z*(1+n*2))}geo.computeVertexNormals();
 const meat=mesh(geo,[sideMat,topMat,bottomMat],patty);
 const marks=[new T.Group(),new T.Group()];marks.forEach((g,i)=>{g.position.y=(i?-.056:.056);g.rotation.y=.3;patty.add(g);for(let n=-2;n<=2;n++){const z=n*.09,len=2*Math.sqrt(Math.max(0,.245**2-z*z));const m=new T.MeshStandardMaterial({color:0x4d291b,roughness:.72,transparent:true,opacity:.01});const stripe=mesh(new T.BoxGeometry(len,.002,.013),m,g);stripe.position.z=z;}});
 const juiceGeo=new T.SphereGeometry(.006,6,5),juiceMat=new T.MeshPhysicalMaterial({color:0xd9a155,roughness:.12,transparent:true,opacity:.65,clearcoat:1});
 for(let i=0;i<32;i++){const a=random()*Math.PI*2,r=Math.sqrt(random())*.235;const j=mesh(juiceGeo,juiceMat,patty);j.position.set(Math.cos(a)*r,.058,Math.sin(a)*r);j.scale.y=.35;}
 const burger=new T.Group();burger.name='BurgerAssembly';burger.position.set(KITCHEN.serve.x,1.07,KITCHEN.serve.z);scene.add(burger);
 const bunMat=new T.MeshPhysicalMaterial({color:0xd69238,roughness:.56,clearcoat:.14,bumpMap:grain,bumpScale:.008});
 const bottomBun=mesh(new T.CylinderGeometry(.32,.3,.095,48,3),bunMat,burger);bottomBun.position.y=.045;
 const lettuceMat=new T.MeshStandardMaterial({color:0x62a533,roughness:.86,side:T.DoubleSide});
 for(let i=0;i<8;i++){const leaf=mesh(new T.SphereGeometry(.14,16,10),lettuceMat,burger);leaf.scale.set(1,.12,.8);leaf.position.set(Math.cos(i*Math.PI/4)*.21,.106,Math.sin(i*Math.PI/4)*.21);leaf.rotation.z=Math.sin(i)*.1;}
 const cheese=mesh(new T.BoxGeometry(.49,.013,.49),new T.MeshPhysicalMaterial({color:0xf9ae29,roughness:.46,clearcoat:.15}),burger);cheese.position.y=.212;cheese.rotation.y=.21;cheese.visible=false;
 const topBun=mesh(new T.SphereGeometry(.325,48,24,0,Math.PI*2,0,Math.PI/2),bunMat,burger);topBun.scale.y=.66;topBun.position.y=.21;topBun.visible=false;
 const sesameMat=new T.MeshStandardMaterial({color:0xffe8b3,roughness:.8}),sesame=new T.InstancedMesh(new T.SphereGeometry(1,6,4),sesameMat,70),dummy=new T.Object3D();topBun.add(sesame);
 for(let i=0;i<70;i++){const a=random()*Math.PI*2,r=Math.sqrt(random())*.3;dummy.position.set(Math.cos(a)*r,Math.sqrt(Math.max(0,.325**2-r*r))+.005,Math.sin(a)*r);dummy.scale.set(.008,.003,.018);dummy.rotation.y=a+random();dummy.updateMatrix();sesame.setMatrixAt(i,dummy.matrix)}
 const steam=[];const fogMat=new T.MeshBasicMaterial({color:0xffedcd,transparent:true,opacity:0,depthWrite:false});
 for(let i=0;i<7;i++){const s=mesh(new T.SphereGeometry(.035,8,6),fogMat.clone());s.castShadow=false;steam.push(s)}
 const hot=new T.PointLight(0xff8a30,0,2,2);hot.position.set(-.2,1.2,1.08);scene.add(hot);
 const localGrip=new T.Vector3(),worldGrip=new T.Vector3(),localRotation=new T.Quaternion();
 function update(game,time,reduced=false){
  const b=game.body,carrying=['carrying','assembling','served'].includes(game.phase);const walk=carrying?clamp((game.tool.x-.3)/1.8,0,1):0;avatar.group.position.x=walk*1.3;avatar.group.rotation.y=walk*.35;
  tool.position.set(game.tool.x,game.tool.y,game.tool.z);tool.rotation.set(game.tool.pitch,Math.PI/4,0);tool.updateMatrixWorld(true);
  worldGrip.copy(handPoint).applyMatrix4(tool.matrixWorld);avatar.group.updateMatrixWorld(true);localGrip.copy(worldGrip);avatar.group.worldToLocal(localGrip);
  const phases={scooping:'scoop',held:'hold',airborne:'flight',settling:'catch',carrying:'serve',assembling:'serving'};
  localRotation.copy(avatar.group.quaternion).invert().multiply(tool.quaternion);
  avatar.update({time,target:localGrip,rotation:localRotation,phase:phases[game.phase]||'idle',effort:game.phase==='airborne'?.7:0,reduced});
  patty.position.set(b.x,b.y,b.z);patty.rotation.set(b.angle,0,0);patty.scale.set(1+b.squash*.35,1-b.squash,1+b.squash*.35);
  const raw=new T.Color(0xbc6253),cooked=new T.Color(0x9a5629);topMat.color.copy(raw).lerp(cooked,game.heat[1]/2.1);bottomMat.color.copy(raw).lerp(cooked,game.heat[0]/2.1);sideMat.color.copy(raw).lerp(cooked,Math.min(1,(game.heat[0]+game.heat[1])/3.8));
  marks.forEach((g,i)=>g.children.forEach(m=>m.material.opacity=clamp(game.heat[1-i]/2.1*.85,.01,.85)));
  const assembly=['assembling','served'].includes(game.phase),a=game.phase==='served'?1:clamp(game.phaseTime/1.1,0,1);cheese.visible=assembly;topBun.visible=assembly;topBun.position.y=.22+(1-a)*.4;topBun.scale.y=.66-(a>.85?Math.sin((a-.85)/.15*Math.PI)*.035:0);
  burger.position.set(KITCHEN.serve.x,1.07,KITCHEN.serve.z);
  steam.forEach((s,i)=>{s.visible=!reduced&&['grilling','second','ready','cooked'].includes(game.phase);const t=(time*.55+i/7)%1;s.position.set(b.x+Math.sin(time+i)*.15,1.15+t*.7,b.z+Math.cos(i)*.13);s.scale.setScalar(.6+t*2);s.material.opacity=.1*(1-t)});
  hot.intensity=['grilling','second'].includes(game.phase)?.3:0;kitchen.update(time,reduced);
 }
 return{scene,kitchen,avatar,patty,tool,burger,burgerParts:{topBun,cheese},update,handPoint,worldGrip,dispose(){kitchen.dispose();avatar.dispose();scene.traverse(o=>{o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose()});grain.dispose()}};
}

export async function createChefView(host,{reduced=false,onLost,worldFactory=createChefWorld}={}){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:false});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.88;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const canvas=renderer.domElement;canvas.className='chef-canvas';canvas.setAttribute('aria-label','Объёмная кухня: снеговик, лопатка и котлета. Для управления можно использовать кнопки под сценой.');host.prepend(canvas);
 const world=worldFactory(),scene=world.scene;const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.05).texture;scene.environmentIntensity=.28;room.dispose();pmrem.dispose();
 const camera=new T.PerspectiveCamera(37,1,.1,45),raycaster=new T.Raycaster(),ndc=new T.Vector2(),plane=new T.Plane(new T.Vector3(0,1,0),-1.16),target=new T.Vector3(),aim=new T.Vector3();
 let width=1,height=1,visible=true,viewAngle=0,currentAngle=0,lastTime=0,lastGame=null,portrait=false,lookX=.25;
 function resize(){width=host.clientWidth;height=host.clientHeight;portrait=width/height<1;camera.aspect=width/height;camera.fov=portrait?50:36;camera.updateProjectionMatrix();renderer.setSize(width,height,false);if(lastGame)frame(lastGame,lastTime,true)}
 function cameraPose(game,dt){currentAngle+=(viewAngle-currentAngle)*Math.min(1,dt*6);const serving=['carrying','assembling','served'].includes(game.phase);const sx=portrait&&serving?1.1:0;lookX+=((portrait?sx:.25)-lookX)*Math.min(1,dt*3);aim.set(lookX,1.38,.35);const distance=portrait?6.2:6.5;const yaw=(portrait?.08:.28)+currentAngle;camera.position.set(lookX+Math.sin(yaw)*distance,portrait?4.1:3.85,.35+Math.cos(yaw)*distance);camera.lookAt(aim);camera.updateMatrixWorld();}
 function frame(game,time,force=false){lastGame=game;lastTime=time;if(!visible&&!force)return;world.update(game,time,reduced);cameraPose(game,1/30);renderer.render(scene,camera)}
 function point(clientX,clientY){const r=canvas.getBoundingClientRect();ndc.set((clientX-r.left)/r.width*2-1,-((clientY-r.top)/r.height)*2+1);raycaster.setFromCamera(ndc,camera);return raycaster.ray.intersectPlane(plane,target)?.clone();}
 function hit(clientX,clientY){point(clientX,clientY);return raycaster.intersectObject(world.patty,true).length>0;}
 function project(){const v=world.patty.position.clone().project(camera);return{x:(v.x+1)*width/2,y:(1-v.y)*height/2};}
 function aimX(clientX){const r=canvas.getBoundingClientRect(),a=new T.Vector3(-1.08,1.16,1.28).project(camera),b=new T.Vector3(1.08,1.16,1.28).project(camera),x=(clientX-r.left)/r.width*2-1;return -1.08+clamp((x-a.x)/(b.x-a.x),0,1)*2.16;}
 const ro=new ResizeObserver(resize);ro.observe(host);resize();canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost?.()});
 return{...world,canvas,kind:'webgl2',setReduced(value){reduced=value},frame,resize,hit,point,project,aimX,setVisible(v){visible=v},orbit(){viewAngle=viewAngle>.1?-.22:viewAngle<-.1?0:.22},react(){world.kitchen.reactToServe(lastTime)},dispose(){ro.disconnect();scene.environment?.dispose();renderer.dispose();world.dispose();canvas.remove()}};
}
