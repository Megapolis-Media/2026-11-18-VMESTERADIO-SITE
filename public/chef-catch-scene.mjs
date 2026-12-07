import * as T from './vendor/three/three.module.min.js';
import{createChefWorld,createChefView}from'./chef-scene.mjs?v=41';
import{CATCH}from'./chef-catch.mjs';
import{createChefAtmosphere}from'./chef-atmosphere.mjs?v=43';
const clamp=T.MathUtils.clamp;
export function createCatchWorld(){
 const base=createChefWorld(),scene=base.scene;const seed=base.patty.children[0];
 const atmosphere=createChefAtmosphere({kitchen:base.kitchen});scene.add(atmosphere.group);
 const meat=new T.MeshPhysicalMaterial({color:0x75401f,roughness:.7,clearcoat:.13,clearcoatRoughness:.65,bumpMap:seed.material[0].bumpMap,bumpScale:.023});
 const crust=new T.MeshStandardMaterial({color:0x341e10,roughness:.93});
 const juice=new T.MeshPhysicalMaterial({color:0xb27531,roughness:.29,clearcoat:.5});
 const stripeGeo=new T.BoxGeometry(1,.002,.015),dropGeo=new T.SphereGeometry(.006,5,4),dummy=new T.Object3D();
 function food(){
  const g=new T.Group();g.name='CatchablePatty';const body=new T.Mesh(seed.geometry,meat);body.castShadow=body.receiveShadow=true;g.add(body);
  const marks=new T.InstancedMesh(stripeGeo,crust,10);g.add(marks);let j=0;
  for(const side of [-1,1])for(let n=-2;n<=2;n++){const z=n*.09;dummy.position.set(0,side*.057,z);dummy.scale.set(2*Math.sqrt(.245**2-z*z),1,1);dummy.rotation.set(0,.15,0);dummy.updateMatrix();marks.setMatrixAt(j++,dummy.matrix)}
  const drops=new T.InstancedMesh(dropGeo,juice,16);g.add(drops);for(let i=0;i<16;i++){const a=i*2.399,r=.06+((i*7)%13)/13*.17;dummy.position.set(Math.sin(a)*r,.059,Math.cos(a)*r);dummy.scale.set(1,.4,1);dummy.rotation.set(0,0,0);dummy.updateMatrix();drops.setMatrixAt(i,dummy.matrix)}
  const halo=new T.Mesh(new T.TorusGeometry(.305,.012,6,36),new T.MeshStandardMaterial({color:0xe98b19,emissive:0xa54a09,emissiveIntensity:.2,metalness:.3,roughness:.45}));halo.rotation.x=Math.PI/2;g.add(halo);g.userData.halo=halo;g.visible=false;scene.add(g);return g;
 }
 const pool=Array.from({length:14},food);
 // Landing guides live on the same grill plane. They are geometry, not screen overlays.
 const rings=CATCH.lanes.map((x,i)=>{
  const g=new T.Group();g.name='CatchLane'+i;g.position.set(x,1.059,CATCH.z);scene.add(g);
  const mat=new T.MeshBasicMaterial({color:0x7b9b76,transparent:true,opacity:.22,depthWrite:false});const ring=new T.Mesh(new T.RingGeometry(.305,.33,44),mat);ring.rotation.x=-Math.PI/2;g.add(ring);
  const countdown=new T.Mesh(new T.RingGeometry(.353,.373,48,1,0,Math.PI*2),new T.MeshBasicMaterial({color:0xe8842c,transparent:true,opacity:0,depthWrite:false}));countdown.rotation.x=-Math.PI/2;g.add(countdown);return{g,mat,countdown};
 });
 const toolRing=new T.Mesh(new T.RingGeometry(.325,.35,44),new T.MeshBasicMaterial({color:0xe9a957,transparent:true,opacity:.8,depthWrite:false}));toolRing.rotation.x=-Math.PI/2;scene.add(toolRing);
 const proxy={phase:'held',body:{x:0,y:1,z:1,angle:0,squash:0},heat:[2.1,2.1],tool:{x:0,y:CATCH.bladeY,z:CATCH.z,pitch:0},phaseTime:0};
 let lastCaught=0;
 const originalUpdate=base.update;
 function update(game,time,reduced=false){
  proxy.tool=game.tool;proxy.phase=game.catchKick>.25?'settling':'held';originalUpdate(proxy,time,reduced);base.patty.visible=false;base.burger.visible=false;
  atmosphere.update({time,reduced,radioPlaying:!!game.radioPlaying,playing:game.phase==='playing'&&!game.paused,catchKick:game.catchKick});
  // The hero follows the working hand while retaining the actual IK grip.
  pool.forEach((g,i)=>{const p=game.patties[i];g.visible=!!p;if(!p)return;g.position.set(p.x,p.y,p.z);g.rotation.set(p.angle,.12,0);const vanish=p.state==='missed'?Math.max(.05,1-p.age/.45):1;g.scale.setScalar(vanish);g.scale.y*=1-p.squash;g.scale.x*=1+p.squash*.35;g.userData.halo.visible=p.gold;});
  toolRing.position.set(game.tool.x,1.063,CATCH.z);toolRing.material.opacity=game.phase==='playing'?.7:.3;
  for(let i=0;i<rings.length;i++){const ring=rings[i],incoming=game.patties.filter(p=>p.state==='flying'&&p.lane===i).sort((a,b)=>a.landAt-b.landAt)[0];const urgent=incoming?clamp(1-(incoming.landAt-game.time)/1.5,0,1):0;const selected=Math.abs(game.tool.x-CATCH.lanes[i])<.25;ring.mat.opacity=selected?.6:.18;ring.mat.color.set(selected?0xcbd6b3:0x68816c);ring.countdown.material.opacity=incoming?.25+urgent*.7:0;ring.countdown.scale.setScalar(1+urgent*.13);}
  if(game.caught>lastCaught)base.kitchen.reactToServe(time);lastCaught=game.caught;
  // Each catch flicks to the serving board; a completed stack exits on the tray.
  const newest=game.deliveries.at(-1);if(newest){base.burger.visible=true;base.burger.children.forEach(o=>o.visible=true);base.burgerParts.topBun.position.y=.22;base.burgerParts.topBun.scale.y=.66;const t=clamp((game.time-newest.time)/1.1,0,1);base.burger.position.set(2.1,1.07,1.1-t*.58);base.burger.scale.setScalar(t>.72?1-(t-.72)/.28*.9:1);}
 }
 return{...base,update,pool,rings,atmosphere,dispose(){atmosphere.dispose();base.dispose();meat.dispose();crust.dispose();juice.dispose();stripeGeo.dispose();dropGeo.dispose()}};
}
export function createCatchView(host,options){return createChefView(host,{...options,worldFactory:createCatchWorld})}
