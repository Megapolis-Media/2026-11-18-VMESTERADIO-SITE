import * as THREE from './vendor/three/three.module.min.js';
import {RoomEnvironment} from './vendor/three/RoomEnvironment.js';

// Fit the actual grill bounds, rather than assuming a desktop aspect ratio.
export function fitRestaurantCamera(camera,width,height){
 camera.aspect=width/height;camera.position.set(0,6.4,6.9);camera.lookAt(0,0,0);camera.updateProjectionMatrix();
 for(let pass=0;pass<4;pass++){
  camera.updateMatrixWorld(true);let extent=0;
  for(const x of [-3.05,3.05])for(const y of [-.5,.4])for(const z of [-1.95,2.1]){
   const p=new THREE.Vector3(x,y,z).project(camera);extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
  }
  camera.position.multiplyScalar(extent/.91);camera.lookAt(0,0,0);
 }
 camera.updateMatrixWorld(true);
}

export async function createRestaurantWebGL(host,{reduced=false,onLost}={}){
 const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.domElement.className='grill-canvas';renderer.domElement.setAttribute('aria-hidden','true');host.prepend(renderer.domElement);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.1,80);
 camera.position.set(0,6.4,6.9);camera.lookAt(0,0,0);
 const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.05).texture;room.dispose();pmrem.dispose();
 scene.add(new THREE.HemisphereLight(0xffedc3,0x325c3e,2.1));
 const key=new THREE.DirectionalLight(0xffe6b9,4);key.position.set(-4,7,5);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.normalBias=.03;scene.add(key);
 const rim=new THREE.DirectionalLight(0xb7d8ff,2);rim.position.set(5,3,-4);scene.add(rim);
 const steel=new THREE.MeshPhysicalMaterial({color:0xb8b6a7,metalness:.9,roughness:.27,clearcoat:.4});
 const dark=new THREE.MeshStandardMaterial({color:0x202c25,roughness:.43,metalness:.7});
 const black=new THREE.MeshStandardMaterial({color:0x0d251b,roughness:.6,metalness:.1});
 const orange=new THREE.MeshPhysicalMaterial({color:0xff5118,roughness:.3,clearcoat:.7});
 function box(w,h,d,mat,x=0,y=0,z=0){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);return mesh;}
 box(6,.38,3.8,steel,0,-.28,0);box(5.72,.1,3.48,dark,0,-.025,0);
 box(6,.34,.11,steel,0,.03,-1.88);box(.1,.22,3.8,steel,-2.97,-.02,0);box(.1,.22,3.8,steel,2.97,-.02,0);
 box(5.9,.05,.22,steel,0,-.03,1.76);box(5.94,.28,.05,steel,0,-.32,1.92);
 // Fine grooves, drainage strip, steel screws and thermostat knobs.
 for(let i=0;i<31;i++)box(5.65,.008,.015,black,0,.029,-1.62+i*.106);
 for(let i=0;i<4;i++){const knob=new THREE.Mesh(new THREE.CylinderGeometry(.13,.14,.13,32),i?black:orange);knob.rotation.x=Math.PI/2;knob.position.set(-1.3+i*.85,-.29,1.99);scene.add(knob);box(.022,.08,.025,steel,-1.3+i*.85,-.265,2.07);}
 for(const x of [-2.8,2.8])for(const z of [-1.76,1.76]){const screw=new THREE.Mesh(new THREE.SphereGeometry(.035,10,6),steel);screw.scale.y=.25;screw.position.set(x,.04,z);scene.add(screw);}
 const texCanvas=document.createElement('canvas');texCanvas.width=texCanvas.height=256;const c=texCanvas.getContext('2d');c.fillStyle='#9f6941';c.fillRect(0,0,256,256);
 let seed=381;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<22000;i++){const r=random();c.fillStyle=r>.75?'#dca366':r>.35?'#825237':'#3e2d20';c.globalAlpha=.2+random()*.5;c.fillRect(random()*256,random()*256,1+random()*3,1+random()*3);}c.globalAlpha=.6;c.fillStyle='#302319';for(let i=0;i<5;i++){c.save();c.translate(128,128);c.rotate(-.25);c.fillRect(-170,-120+i*55,340,9);c.restore();}
 const texture=new THREE.CanvasTexture(texCanvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const positions=[[-1.28,-.85],[1.28,-.85],[-1.28,.85],[1.28,.85]],patties=[],flips=new Map();
 positions.forEach(([x,z],i)=>{
  const geometry=new THREE.CylinderGeometry(.7,.74,.19,64,4);const pos=geometry.attributes.position;
  for(let n=0;n<pos.count;n++){let px=pos.getX(n),py=pos.getY(n),pz=pos.getZ(n);const noise=Math.sin(px*23+pz*17)*.018+Math.cos(pz*39-px*13)*.012;pos.setXYZ(n,px*(1+noise),py+noise*.65,pz*(1+noise));}geometry.computeVertexNormals();
  const material=new THREE.MeshPhysicalMaterial({map:texture,bumpMap:texture,bumpScale:.035,roughness:.48,metalness:0,clearcoat:.38,clearcoatRoughness:.35,color:0xefc498});
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,.15,z);mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);patties.push(mesh);
 });
 const steamCanvas=document.createElement('canvas');steamCanvas.width=steamCanvas.height=64;const sc=steamCanvas.getContext('2d'),g=sc.createRadialGradient(32,32,1,32,32,32);g.addColorStop(0,'#fff6d260');g.addColorStop(1,'#fff6d200');sc.fillStyle=g;sc.fillRect(0,0,64,64);const steamTex=new THREE.CanvasTexture(steamCanvas),steam=[];
 positions.forEach(([x,z],i)=>{for(let j=0;j<3;j++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:steamTex,transparent:true,opacity:.2,depthWrite:false}));scene.add(s);steam.push({sprite:s,x,z,i,j});}});
 let w=1,h=1,visible=true,lastGame,lastTime=0,frameKey='';
 function resize(){frameKey='';w=host.clientWidth;h=host.clientHeight;if(!w||!h)return;fitRestaurantCamera(camera,w,h);renderer.setSize(w,h,false);if(lastGame)frame(lastGame,lastTime);}
 const project=i=>{const mesh=patties[i],v=new THREE.Vector3(mesh.position.x,.16,mesh.position.z).project(camera);return{x:(v.x+1)*w/2,y:(1-v.y)*h/2};};
 function frame(game,time){lastGame=game;lastTime=time;if(!visible||!w||!h)return;
  const next=game.status+game.slots.map(s=>s.state).join(',')+(!reduced&&game.status==='playing'?Math.floor(time*30):'');if(frameKey===next)return;frameKey=next;
  patties.forEach((p,i)=>{const s=game.slots[i],state=game.status==='idle'?'done':s.state;p.visible=state!=='empty';p.position.y=.15;p.rotation.x=0;const color=state==='burnt'?0x2d2721:state==='raw'?0xbe8867:state==='ready'?0xc58a49:0x9f6637;p.material.color.setHex(color);p.material.roughness=state==='burnt'?.95:.48;
   const t=time-(flips.get(i)??-10);if(!reduced&&t>=0&&t<.62){p.position.y+=Math.sin(t/.62*Math.PI)*.8;p.rotation.x=t/.62*Math.PI*2;}
  });
  steam.forEach(({sprite:s,x,z,i,j})=>{s.visible=!reduced&&game.status==='playing'&&game.slots[i].state!=='empty';const t=(time*.65+j*.33+i*.17)%1;s.position.set(x+Math.sin(time+j)*.14,.3+t*1.1,z);s.scale.setScalar(.3+t*.65);s.material.opacity=(game.slots[i].state==='burnt'?.32:.17)*(1-t);});
  renderer.render(scene,camera);
 }
 const ro=new ResizeObserver(resize);ro.observe(host);resize();
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost?.();});
 return{canvas:renderer.domElement,kind:'restaurant-webgl',resize,project,setVisible(v){visible=v;frameKey=''},frame,event(e,time){frameKey='';if(e.type==='flip')flips.set(e.slot,time);if(e.type==='start')flips.clear();},destroy(){ro.disconnect();scene.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});scene.environment?.dispose();texture.dispose();steamTex.dispose();renderer.dispose();renderer.domElement.remove();}};
}
