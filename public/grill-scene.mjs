import * as T from './vendor/three/three.module.min.js';
import {RoomEnvironment} from './vendor/three/RoomEnvironment.js';
import {createSoftwareRenderer} from './grill-software.mjs';
const GREEN=0x005138,ORANGE=0xff4b18;
export async function createGrillScene(host,{onTap,onLost,reduced=false}={}){
 let renderer;try{const probe=document.createElement('canvas'),context=probe.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});renderer=context?new T.WebGLRenderer({canvas:probe,context,alpha:true,antialias:true,powerPreference:'low-power'}):createSoftwareRenderer();}catch{renderer=createSoftwareRenderer();}
 const software=renderer.kind==='software';
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setClearColor(0xffffff,0);if(!software){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;}renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
 const canvas=renderer.domElement;canvas.className='grill-canvas';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,1,.1,60),world=new T.Group();scene.add(world);
 let envRT;if(!software){const env=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);envRT=pmrem.fromScene(env,.05);scene.environment=envRT.texture;env.dispose();pmrem.dispose();}
 scene.add(new T.HemisphereLight(0xfffaf1,0xb9c8bd,2.4));
 const key=new T.DirectionalLight(0xfff1dc,4);key.position.set(-3,9,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-8,right:8,top:8,bottom:-8});key.shadow.bias=-.0003;key.shadow.normalBias=.03;scene.add(key);
 const rim=new T.DirectionalLight(0xdfeaff,2.2);rim.position.set(5,4,-5);scene.add(rim);
 const mat=(color,roughness=.35,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const enamel=new T.MeshPhysicalMaterial({color:GREEN,roughness:.26,metalness:.22,clearcoat:.7,clearcoatRoughness:.2}),steel=mat(0xbec7c8,.29,.9),dark=mat(0x222927,.58,.64),orange=mat(ORANGE,.28,.1),gold=mat(0xe3a94f,.3,.65);
 function mesh(g,m,parent=world){const a=new T.Mesh(g,m);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a;}
 function rounded(w,h,d,r=.1){const s=new T.Shape();s.moveTo(-w/2+r,-d/2);s.lineTo(w/2-r,-d/2);s.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);s.lineTo(w/2,d/2-r);s.quadraticCurveTo(w/2,d/2,w/2-r,d/2);s.lineTo(-w/2+r,d/2);s.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);s.lineTo(-w/2,-d/2+r);s.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);const g=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.045,bevelThickness:.045,curveSegments:7});g.rotateX(-Math.PI/2);g.translate(0,-h/2,0);return g;}
 const shell=mesh(rounded(5.9,.62,3.85,.3),enamel);shell.position.y=.54;
 mesh(rounded(5.65,.09,3.56,.18),steel).position.y=.91;
 mesh(rounded(5.43,.06,3.34,.13),dark).position.y=.99;
 for(let i=0;i<24;i++){const bar=mesh(new T.CylinderGeometry(.025,.025,3.18,8),steel);bar.rotation.x=Math.PI/2;bar.position.set(-2.57+i*.224,1.11,0);}
 for(const x of[-2.6,2.6])for(const z of[-1.52,1.52])mesh(new T.CylinderGeometry(.18,.22,.24,20),dark).position.set(x,.13,z);
 for(const x of[-3.15,3.15]){const h=mesh(new T.TorusGeometry(.3,.07,10,28,Math.PI),steel);h.rotation.y=Math.PI/2;h.position.set(x,.62,0);}
 for(let i=0;i<4;i++){const knob=mesh(new T.CylinderGeometry(.17,.19,.13,32),dark);knob.rotation.x=Math.PI/2;knob.position.set(-1.77+i*1.18,.54,2.02);const mark=mesh(new T.BoxGeometry(.025,.11,.025),orange);mark.position.set(knob.position.x,.6,2.1);}
 const logo=new T.TextureLoader().load('/assets/fonts/brand.svg');logo.colorSpace=T.SRGBColorSpace;const emblem=mesh(new T.PlaneGeometry(.46,.46),new T.MeshBasicMaterial({map:logo,transparent:true}));emblem.position.set(0,.56,2.02);
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;let cx=shadowCanvas.getContext('2d'),grad=cx.createRadialGradient(64,64,2,64,64,62);grad.addColorStop(0,'rgba(29,51,39,.25)');grad.addColorStop(.55,'rgba(29,51,39,.12)');grad.addColorStop(1,'rgba(29,51,39,0)');cx.fillStyle=grad;cx.fillRect(0,0,128,128);
 const shadow=mesh(new T.PlaneGeometry(8.5,6),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.01;shadow.castShadow=false;
 const floor=mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.12}));floor.rotation.x=-Math.PI/2;floor.position.y=.01;floor.castShadow=false;
 let seed=37;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=256;cx=texCanvas.getContext('2d');cx.fillStyle='#c5beb1';cx.fillRect(0,0,256,256);for(let i=0;i<12000;i++){const q=130+rnd()*110;cx.fillStyle=`rgba(${q},${q},${q},${.1+rnd()*.3})`;cx.beginPath();cx.ellipse(rnd()*256,rnd()*256,.6+rnd()*2,.6+rnd()*2,0,0,7);cx.fill();}const grain=new T.CanvasTexture(texCanvas);grain.colorSpace=T.SRGBColorSpace;
 const pattyBase=new T.CylinderGeometry(.58,.61,.18,48,4);const pos=pattyBase.attributes.position;for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),f=1+.014*Math.sin(x*35+z*17);pos.setXYZ(i,x*f,y+(rnd()-.5)*.025,z*f);}pattyBase.computeVertexNormals();
 const spots=[[-1.38,-.8],[1.38,-.8],[-1.38,.8],[1.38,.8]],stations=[],hits=[];
 for(let i=0;i<4;i++){const [x,z]=spots[i],root=new T.Group();root.position.set(x,1.2,z);world.add(root);const body=mesh(pattyBase, new T.MeshStandardMaterial({color:0xa86d45,map:grain,bumpMap:grain,bumpScale:.035,roughness:.8}),root);for(let j=-2;j<=2;j++){const width=Math.sqrt(.56**2-(j*.19)**2)*2;const stripe=mesh(new T.BoxGeometry(width,.009,.045),mat(0x422419,.9),root);stripe.position.set(0,.101,j*.19);stripe.rotation.y=.25;const underside=stripe.clone();underside.position.y=-.101;root.add(underside);}
  const ring=mesh(new T.TorusGeometry(.72,.025,8,48),mat(0x8fa99b,.35,.2));ring.rotation.x=Math.PI/2;ring.position.set(x,1.08,z);
  const hit=mesh(new T.CylinderGeometry(.9,.9,.12,16),new T.MeshBasicMaterial({visible:false}));hit.position.set(x,1.22,z);hit.userData.slot=i;hits.push(hit);
  stations.push({root,body,ring,x,z,flipAt:-10,serveAt:-10,serial:0,oldState:'empty'});
 }
 function burger(){const g=new T.Group();const bunMat=new T.MeshStandardMaterial({color:0xe6a044,roughness:.65,map:grain,bumpMap:grain,bumpScale:.009});const bottom=mesh(new T.SphereGeometry(.44,32,16),bunMat,g);bottom.scale.set(1,.26,1);bottom.position.y=.1;const p=mesh(new T.CylinderGeometry(.42,.42,.12,32),mat(0x623d25,.88),g);p.position.y=.25;const leaf=mesh(new T.CylinderGeometry(.46,.46,.045,12),mat(0x67972c,.68),g);leaf.position.y=.33;const cheese=mesh(new T.BoxGeometry(.72,.025,.72),mat(0xffc333,.65),g);cheese.rotation.y=.3;cheese.position.y=.37;const top=mesh(new T.SphereGeometry(.45,32,20,0,Math.PI*2,0,Math.PI/2),bunMat,g);top.scale.y=.7;top.position.y=.4;
  const seeds=new T.InstancedMesh(new T.SphereGeometry(1,6,4),mat(0xffe4a4,.7),38),dummy=new T.Object3D();for(let i=0;i<38;i++){const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*.4;dummy.position.set(Math.cos(a)*r,.4+Math.sqrt(.45**2-r*r)*.7+.005,Math.sin(a)*r);dummy.scale.set(.033,.012,.016);dummy.rotation.y=a;dummy.updateMatrix();seeds.setMatrixAt(i,dummy.matrix);}g.add(seeds);return g;}
 const trayGroup=new T.Group();world.add(trayGroup);const tray=mesh(rounded(2.1,.1,2.75,.2),enamel,trayGroup);tray.position.y=.2;const paper=mesh(new T.BoxGeometry(1.85,.015,2.5),mat(0xfffaf0,.9),trayGroup);paper.position.y=.31;
 const trayBurgers=Array.from({length:3},(_,i)=>{const b=burger();b.position.set((i%2?1:-1)*.43,.34,i===2?.68:-.56);b.scale.setScalar(.85);trayGroup.add(b);return b;});
 const spatula=new T.Group();const blade=mesh(rounded(.6,.035,.84,.06),steel,spatula);const stem=mesh(new T.BoxGeometry(.07,.055,1.3),steel,spatula);stem.position.z=.85;const grip=mesh(rounded(.16,.13,.72,.07),orange,spatula);grip.position.z=1.45;spatula.rotation.z=-.12;spatula.position.set(-3.6,.25,.4);world.add(spatula);
 const steamTextureCanvas=document.createElement('canvas');steamTextureCanvas.width=steamTextureCanvas.height=32;cx=steamTextureCanvas.getContext('2d');grad=cx.createRadialGradient(16,16,0,16,16,16);grad.addColorStop(0,'rgba(218,227,222,.45)');grad.addColorStop(1,'rgba(218,227,222,0)');cx.fillStyle=grad;cx.fillRect(0,0,32,32);const steamTexture=new T.CanvasTexture(steamTextureCanvas);
 const steam=Array.from({length:28},(_,i)=>{const a=new T.Sprite(new T.SpriteMaterial({map:steamTexture,transparent:true,opacity:0,depthWrite:false}));a.userData={slot:i%4,phase:rnd(),offset:rnd()-.5};world.add(a);return a;});
 const confetti=Array.from({length:32},(_,i)=>{const a=mesh(new T.BoxGeometry(.07,.035,.09),mat([ORANGE,GREEN,0xffb637][i%3]));a.visible=false;a.userData={phase:rnd(),x:(rnd()-.5)*7,z:(rnd()-.5)*3};return a;});
 const flames=Array.from({length:16},(_,i)=>{const f=mesh(new T.ConeGeometry(.16,.9,9),new T.MeshBasicMaterial({color:i%2?0xffa62b:0xff4b18}));f.visible=false;return f;});
 const ray=new T.Raycaster(),pointer=new T.Vector2();let w=0,h=0,mobile=false,tilt=0,targetTilt=0,bonusAt=-100,last=0,visible=true,dirty=true;
 function resize(){dirty=true;w=host.clientWidth;h=host.clientHeight;if(!w||!h)return;mobile=w<620;renderer.setSize(w,h,false);camera.aspect=w/h;camera.position.set(mobile?0:7.5,mobile?10.5:8.9,mobile?12.7:11.3);camera.lookAt(mobile?0:.5,.4,mobile?-.7:0);camera.fov=36;camera.zoom=mobile?1.35:1.65;camera.updateProjectionMatrix();trayGroup.position.set(mobile?0:4,.02,mobile?-3.25:-.2);trayGroup.scale.setScalar(mobile?.82:1);spatula.visible=!mobile;}
 const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(host);resize();
 canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!reduced)targetTilt=(e.offsetX/w-.5)*.075;});canvas.addEventListener('pointerleave',()=>targetTilt=0);
 canvas.addEventListener('click',e=>{const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(hits)[0];if(hit)onTap?.(hit.object.userData.slot);});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost?.();});
 return {canvas,kind:software?'software':'webgl',resize,setVisible(v){visible=v;dirty=true},event(e,now){dirty=true;if(e.type==='start'){bonusAt=-100;stations.forEach(a=>{a.flipAt=a.serveAt=-100;});}if(e.type==='flip')stations[e.slot].flipAt=now;if(e.type==='serve')stations[e.slot].serveAt=now;if(e.type==='bonus'||e.type==='help'||e.type==='finish')bonusAt=now;},
  frame(game,now){if(!visible||(!dirty&&now-last<(software?1/24:1/40)))return;dirty=false;last=now;tilt+=(targetTilt-tilt)*.08;world.rotation.y=tilt;
   for(let i=0;i<4;i++){const a=stations[i],s=game.slots[i],preview=game.status==='idle';a.root.visible=preview||!['empty'].includes(s.state);const f=reduced?1:Math.max(0,Math.min(1,(now-a.flipAt)/.55)),serving=now-a.serveAt<.7;a.root.position.set(a.x,1.2+(f<1?Math.sin(f*Math.PI)*.7:0),a.z);a.root.rotation.z=f<1?Math.sin(f*Math.PI)*.15:0;a.root.rotation.x=f<1?f*Math.PI:['flipped','done'].includes(s.state)?Math.PI:0;
    const cooking=s.state==='raw'?Math.min(1,s.age/1.9):1;a.body.material.color.setHex(s.state==='burnt'?0x211810:s.state==='raw'?0xc19575:0xb58654);a.body.material.color.multiplyScalar(s.state==='raw'?.85+cooking*.15:1);a.ring.material.color.setHex(s.state==='done'?ORANGE:s.state==='ready'?0xffb838:s.state==='burnt'?0xac4335:0x486459);a.ring.material.emissive.copy(a.ring.material.color);a.ring.material.emissiveIntensity=['done','ready'].includes(s.state)?.2+.15*Math.sin(now*5):0;
    if(serving){a.root.visible=true;const q=(now-a.serveAt)/.7;a.root.position.y+=Math.sin(q*Math.PI)*1.4;a.root.scale.setScalar(1-q*.9);}else a.root.scale.setScalar(1);
   }
   trayBurgers.forEach((b,i)=>{b.visible=game.status==='idle'||game.served>i;b.position.y=.34+(game.status==='won'&&!reduced?Math.sin(now*2+i)*.035:0);});
   steam.forEach(a=>{const s=game.slots[a.userData.slot],p=(now*.33+a.userData.phase)%1,[x,z]=spots[a.userData.slot];a.visible=!reduced&&['raw','ready','flipped','done'].includes(s.state);a.position.set(x+a.userData.offset*.5+Math.sin(p*4)*.1,1.3+p*1.35,z+a.userData.offset*.5);a.scale.setScalar(.18+p*.38);a.material.opacity=Math.sin(p*Math.PI)*.26;});
   confetti.forEach(a=>{const p=(now-bonusAt)/2;a.visible=!reduced&&p>=0&&p<1;if(a.visible){a.position.set(a.userData.x*p,1+3*Math.sin(p*Math.PI)+a.userData.phase,a.userData.z*p);a.rotation.set(p*7,p*5,p*4);}});
   flames.forEach((f,i)=>{f.visible=game.fire;if(f.visible){f.position.set(-2.3+(i%8)*.65,1.45+Math.sin(now*7+i)*.12,i<8?-.9:.9);f.scale.set(1,.8+Math.sin(now*9+i)*.25,1);}});
   renderer.render(scene,camera);
  },project(i){const a=stations[i],v=new T.Vector3(a.x,1.55,a.z).applyMatrix4(world.matrixWorld).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};},destroy(){resizeObserver.disconnect();renderer.dispose();envRT?.dispose();scene.traverse(o=>{o.geometry?.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>m.dispose());}});canvas.remove();}
 };
}
