import * as T from './vendor/three/three.module.min.js';
import {RoomEnvironment} from './vendor/three/RoomEnvironment.js';
const clamp=T.MathUtils.clamp;

// Original, lightweight geometry. No kitchen, utensils, image planes or downloads.
export function createMinuteWorld(){
 const scene=new T.Scene(),geometries=new Set(),materials=new Set(),textures=new Set();
 const geo=g=>(geometries.add(g),g),mat=m=>(materials.add(m),m);
 const mesh=(g,m,parent=scene)=>{const o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
 const standard=(color,roughness=.65,metalness=0,more={})=>mat(new T.MeshStandardMaterial({color,roughness,metalness,...more}));
 let seed=601;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const cream=standard(0xf4f3e9,.9),green=standard(0x174c36,.4,.14),orange=standard(0xed651b,.33,.2),iron=standard(0x29332c,.82,.22),steel=standard(0x7d8176,.38,.72);
 scene.add(new T.HemisphereLight(0xe4edff,0x405039,.7));
 const key=new T.DirectionalLight(0xfff4e3,2.1);key.position.set(-3,6,4);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-3;key.shadow.camera.right=3;key.shadow.camera.top=3;key.shadow.camera.bottom=-3;key.shadow.bias=-.0002;key.shadow.normalBias=.018;scene.add(key);
 const fill=new T.DirectionalLight(0xe0e9ff,.6);fill.position.set(3,3,-2);scene.add(fill);
 const shadow=mesh(geo(new T.PlaneGeometry(200,200)),mat(new T.ShadowMaterial({opacity:.14})));shadow.rotation.x=-Math.PI/2;shadow.position.y=-.018;shadow.castShadow=false;
 function roundedShape(w,d,r){const s=new T.Shape(),x=-w/2,y=-d/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s}
 function slab(w,d,h,r,m,y){const g=geo(new T.ExtrudeGeometry(roundedShape(w,d,r),{depth:h,bevelEnabled:true,bevelSegments:3,bevelSize:.035,bevelThickness:.025,steps:1,curveSegments:12}));g.rotateX(-Math.PI/2);const o=mesh(g,m);o.position.y=y;return o}
 const grill=slab(2.8,1.94,.18,.27,green,.04);grill.name='single-grill';
 slab(2.73,1.87,.035,.25,orange,.22);slab(2.57,1.71,.035,.2,iron,.258);
 const ribGeo=geo(new T.CapsuleGeometry(.024,1.39,3,7)),ribs=new T.InstancedMesh(ribGeo,steel,15),dummy=new T.Object3D();ribs.name='grill-ridges';ribs.castShadow=ribs.receiveShadow=true;scene.add(ribs);
 for(let i=0;i<15;i++){dummy.position.set(-1.12+i*.16,.313,0);dummy.rotation.set(Math.PI/2,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();ribs.setMatrixAt(i,dummy.matrix)}
 // The food map is created locally: browned variation, grain and discontinuous sear.
 const size=256,color=new Uint8Array(size*size*4),height=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size*2-1,v=y/size*2-1,n=random(),macro=(Math.sin(u*19+v*11)+Math.sin(u*39-v*23))*.09;
  const band=Math.abs(Math.sin((u+v*.28)*14)),sear=band<.16&&Math.sin(v*27+u*7)>-.92? .36+.22*n:1;
  const tone=(.8+n*.32+macro)*sear,o=(y*size+x)*4;
  color[o]=clamp(163*tone,0,255);color[o+1]=clamp(83*tone,0,255);color[o+2]=clamp(37*tone,0,255);color[o+3]=255;
  const h=clamp(90+n*130+macro*90,0,255),r=clamp(145+n*80-(sear<1?15:0),0,255);
  for(let c=0;c<3;c++){height[o+c]=h;rough[o+c]=r}height[o+3]=rough[o+3]=255;
 }
 function texture(data,srgb=false){const t=new T.DataTexture(data,size,size);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;textures.add(t);return t}
 const foodMat=mat(new T.MeshPhysicalMaterial({color:0xffffff,map:texture(color,true),bumpMap:texture(height),bumpScale:.018,roughnessMap:texture(rough),roughness:.85,clearcoat:.22,clearcoatRoughness:.5}));
 const patty=new T.Group();patty.name='single-patty';scene.add(patty);
 const pos=[],uv=[],indices=[],segments=96,rings=22;
 function noise(x,z){return Math.sin(x*39+z*24)*.004+Math.cos(z*51-x*15)*.003+Math.sin(x*87-z*71)*.002}
 function topHeight(r){return .068+.027*clamp((1-r/.78)*8,0,1)+Math.sin(r/.78*Math.PI)*.014}
 for(const side of [1,-1])for(let row=0;row<=rings;row++)for(let j=0;j<=segments;j++){
  const a=j/segments*Math.PI*2,r=row/rings*.78,edge=1+.016*Math.sin(a*11)+.01*Math.cos(a*17),x=Math.cos(a)*r*edge,z=Math.sin(a)*r*edge;
  const y=side*topHeight(r)+noise(x,z);
  pos.push(x,y,z);uv.push(x/1.62+.5,z/1.62+.5);
 }
 const layer=(rings+1)*(segments+1);
 for(let side=0;side<2;side++)for(let row=0;row<rings;row++)for(let j=0;j<segments;j++){
  const a=side*layer+row*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;
  if(side===0)indices.push(a,b,c,b,d,c);else indices.push(a,c,b,b,c,d);
 }
 for(let j=0;j<segments;j++){const a=rings*(segments+1)+j,b=a+1,c=a+layer,d=c+1;indices.push(a,b,c,b,d,c)}
 const foodGeo=geo(new T.BufferGeometry());foodGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3));foodGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));foodGeo.setIndex(indices);foodGeo.computeVertexNormals();
 mesh(foodGeo,foodMat,patty);
 // Small solid toasted crumbs catch the light; texture does most of the detail work.
 const crumbMat=standard(0x8c4a24,.77),crumbs=new T.InstancedMesh(geo(new T.IcosahedronGeometry(.018,0)),crumbMat,160);crumbs.castShadow=false;crumbs.receiveShadow=true;patty.add(crumbs);
 const juiceMat=mat(new T.MeshPhysicalMaterial({color:0xb86f31,roughness:.25,clearcoat:.6})),juice=new T.InstancedMesh(geo(new T.SphereGeometry(.012,6,4)),juiceMat,45);juice.castShadow=false;patty.add(juice);
 for(const [object,count] of [[crumbs,160],[juice,45]])for(let i=0;i<count;i++){
  const a=random()*Math.PI*2,r=Math.sqrt(random())*.73,x=Math.cos(a)*r,z=Math.sin(a)*r;
  dummy.position.set(x,topHeight(r)+.008+noise(x,z),z);dummy.scale.set(1+random(),.35+random()*.2,.7+random());dummy.rotation.set(random(),random()*6.28,random());dummy.updateMatrix();object.setMatrixAt(i,dummy.matrix)
 }
 // Two light strands stay at the far edges of the composition.
 const wire=standard(0x214735,.8),bulbMat=standard(0xffc777,.4,0,{emissive:0xffc06a,emissiveIntensity:.45});
 const bulbs=new T.InstancedMesh(geo(new T.SphereGeometry(.04,8,6)),bulbMat,20);bulbs.castShadow=false;scene.add(bulbs);
 for(const side of [-1,1]){
  const points=[new T.Vector3(side*2.7,1.95,-.65),new T.Vector3(side*2.1,1.62,-.9),new T.Vector3(side*1.65,1.95,-1.15)];
  const curve=new T.CatmullRomCurve3(points);mesh(geo(new T.TubeGeometry(curve,24,.009,5,false)),wire);
  for(let i=0;i<10;i++){dummy.position.copy(curve.getPoint((i+.5)/10));dummy.position.y-=.055;dummy.rotation.set(0,0,0);dummy.scale.set(1,1.3,1);dummy.updateMatrix();bulbs.setMatrixAt((side===-1?0:10)+i,dummy.matrix)}
 }
 // Finish confetti is a single instanced mesh, emitted only on the finish edge.
 const confettiMat=standard(0xffffff,.5,0,{side:T.DoubleSide}),confetti=new T.InstancedMesh(geo(new T.PlaneGeometry(.045,.085)),confettiMat,50);confetti.frustumCulled=false;confetti.castShadow=false;confetti.visible=false;scene.add(confetti);
 const particles=Array.from({length:50},(_,i)=>({x:(random()-.5)*3,vx:(random()-.5)*1.6,y:1.9+random()*.8,vy:1+random(),z:(random()-.5)*1.5,spin:random()*8}));
 for(let i=0;i<50;i++)confetti.setColorAt(i,new T.Color([0xe9601b,0x1e6b45,0xf5c340][i%3]));
 let previousPhase='idle',finishTime=-100,disposed=false;
 function update(state={},time=0,reduced=false){
  const phase=state.phase||'idle',t=Number.isFinite(time)?time:0,result=state.result,transition=Number(state.transition)||0,duration=Number(state.transitionDuration)||.45;
  const p=clamp(transition/duration,0,1),cooking=clamp(Number(state.cooking)||0,0,1);
  patty.position.set(0,.435,0);patty.rotation.set(0,-.15,0);patty.scale.setScalar(1);
  if(result){
   if(result==='miss'){
    foodMat.color.setRGB(.3,.27,.25);crumbMat.color.setHex(0x251d16);juiceMat.color.setHex(0x53351e);
    if(!reduced){patty.position.y=.435-Math.pow(p,3)*.14;patty.scale.setScalar(Math.max(.02,1-Math.pow(p,5)))}
   }else{
    foodMat.color.setHex(0xffffff);crumbMat.color.setHex(0x8c4a24);juiceMat.color.setHex(0xb86f31);
    if(!reduced){patty.position.y=.435+Math.sin(p*Math.PI)*.82;patty.rotation.x=p*Math.PI*2;patty.rotation.z=Math.sin(p*Math.PI)*.12;patty.scale.y=1-Math.max(0,(p-.88)/.12)*.08}
   }
  }else{
   foodMat.color.setRGB(1-cooking*.1,1-cooking*.16,1-cooking*.2);crumbMat.color.setHex(0x8c4a24);juiceMat.color.setHex(0xb86f31);
   if(phase==='idle'&&!reduced){patty.position.y=.67+Math.sin(t*.8)*.04;patty.rotation.x=.16;patty.rotation.z=-.1}
  }
  bulbMat.emissiveIntensity=reduced?.42:.42+Math.sin(t*.9)*.055;
  if(phase==='finished'&&previousPhase!=='finished')finishTime=t;
  const f=t-finishTime;confetti.visible=phase==='finished'&&!reduced&&f>=0&&f<2.8;
  if(confetti.visible)for(let i=0;i<50;i++){const a=particles[i];dummy.position.set(a.x+a.vx*f,a.y+a.vy*f-1.6*f*f,a.z);dummy.rotation.set(f*a.spin,f*(a.spin+1),f*2);dummy.scale.setScalar(1);dummy.updateMatrix();confetti.setMatrixAt(i,dummy.matrix)}
  if(confetti.visible)confetti.instanceMatrix.needsUpdate=true;
  previousPhase=phase;
 }
 update();
 let drawCalls=0,triangles=0;scene.traverse(o=>{if(o.isMesh){drawCalls++;triangles+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)}});
 return{scene,patty,grill,update,stats:{drawCalls,triangles},dispose(){if(disposed)return;disposed=true;for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose()}};
}

export async function createMinuteView(host,{reduced=false,onLost}={}){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,1.65));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=.88;renderer.setClearColor(0xffffff,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 const canvas=renderer.domElement;canvas.className='minute-canvas';canvas.setAttribute('aria-label','Объёмная котлета на жарочной поверхности');host.prepend(canvas);
 const world=createMinuteWorld(),pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),environment=pmrem.fromScene(room,.05);world.scene.environment=environment.texture;world.scene.environmentIntensity=.3;room.dispose();pmrem.dispose();
 const camera=new T.PerspectiveCamera(33,1,.1,50);let lastState={},lastTime=0,dead=false;
 function resize(){if(dead)return;const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);camera.aspect=w/h;camera.fov=33;const distance=camera.aspect<1?Math.max(4.5,4.35/camera.aspect):4.5;camera.position.set(.35,distance*.68,distance);camera.lookAt(0,.57,0);camera.updateProjectionMatrix();renderer.setSize(w,h,false);frame(lastState,lastTime)}
 function frame(state,time){if(dead)return;lastState=state;lastTime=time;world.update(state,time,reduced);renderer.render(world.scene,camera)}
 const onContextLost=e=>{e.preventDefault();onLost?.(new Error('WebGLContextLost'))};canvas.addEventListener('webglcontextlost',onContextLost);
 const ro=new ResizeObserver(resize);ro.observe(host);resize();
 return{canvas,kind:'webgl2',frame,setReduced(value){reduced=!!value},dispose(){if(dead)return;dead=true;ro.disconnect();canvas.removeEventListener('webglcontextlost',onContextLost);environment.dispose();renderer.dispose();world.dispose();canvas.remove()}};
}
