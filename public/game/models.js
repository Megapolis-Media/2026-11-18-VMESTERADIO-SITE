import * as THREE from '../vendor/three/three.module.min.js';

// Static, shared meshes. Instances have independent transforms and share geometry and materials.
const TAU = Math.PI * 2;
const pieces = new Map();
const palette = {
  green: '#137347', darkGreen: '#064f37', orange: '#ff6624', yellow: '#ffcc51',
  blue: '#174bc2', lens: '#173682', sky: '#7fd4ff', snow: '#fafaff', ice: '#e1ecff',
  caramel: '#b46b33', bark: '#934d25', peach: '#ffb168', black: '#292b30',
};
const materials = {
  soft: new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.74}),
  glaze: new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.30, metalness:0.035}),
  metal: new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.23, metalness:0.38}),
};
const sphereGeom = new THREE.SphereGeometry(1, 24, 16);
const smallSphere = new THREE.SphereGeometry(1, 10, 7);
const boxGeom = new THREE.BoxGeometry(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);
const ident = new THREE.Quaternion();
const V = (x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const rotation = (x=0,y=0,z=0)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));
function rng(seed) { return () => {seed = (Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}; }

// Joining by surface finish keeps a whole multilayer burger at two draw calls.
class Model {
  constructor(){this.batches = new Map();this.branded=true;}
  add(g,color,at=V(),scale=V(1,1,1),quat=ident,finish='soft',shade=null) {
    if (!this.batches.has(finish)) this.batches.set(finish,{p:[],n:[],c:[],i:[]});
    const b=this.batches.get(finish), offset=b.p.length/3, p=g.getAttribute('position'), n=g.getAttribute('normal');
    const m=new THREE.Matrix4().compose(at,quat,scale), normal=new THREE.Matrix3().getNormalMatrix(m);
    const v=V(),nv=V(), rgb=new THREE.Color(color);
    for(let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i);
      const tint=shade ? shade(v) : 1;
      v.applyMatrix4(m); nv.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      b.p.push(v.x,v.y,v.z); b.n.push(nv.x,nv.y,nv.z); b.c.push(rgb.r*tint,rgb.g*tint,rgb.b*tint);
    }
    if(g.index){for(let i=0;i<g.index.count;i++)b.i.push(offset+g.index.getX(i));}
    else for(let i=0;i<p.count;i++)b.i.push(offset+i);
  }
  ball(at,scale,color,finish='soft',rot=ident,small=false,shade=null){this.add(small?smallSphere:sphereGeom,color,at,scale,rot,finish,shade);}
  box(at,scale,color,rot=ident,finish='soft'){this.add(boxGeom,color,at,scale,rot,finish);}
  bar(a,b,r,color,r2=r,finish='soft',sides=12) {
    const d=b.clone().sub(a); this.add(new THREE.CylinderGeometry(r2,r,d.length(),sides),color,a.clone().add(b).multiplyScalar(.5),V(1,1,1),new THREE.Quaternion().setFromUnitVectors(up,d.normalize()),finish);
  }
  lathe(rows,color,at=V(),finish='soft',steps=40,warp=null,shade=null){
    const g=new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),steps);
    if(warp){const p=g.getAttribute('position');for(let i=0;i<p.count;i++) {let x=p.getX(i), y=p.getY(i),z=p.getZ(i);let a=Math.atan2(x,z);const [r,dy]=warp(a,y);p.setXYZ(i,x*r,y+dy,z*r);}g.computeVertexNormals();}
    this.add(g,color,at,V(1,1,1),ident,finish,shade);
  }
  loop(at,r,t,color,rot=rotation(Math.PI/2),finish='soft',arc=TAU,stretch=V(1,1,1)){
    this.add(new THREE.TorusGeometry(r,t,8,Math.max(14,Math.ceil(44*arc/TAU)),arc),color,at,stretch,rot,finish);
  }
  line(points,r,color,finish='soft',segments=null){
    this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),segments||Math.max(7,points.length*3),r,6,false),color,V(),V(1,1,1),ident,finish);
  }
  profile(points,at,depth,color,rot=ident,bevel=.035,finish='soft'){
    const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    const geom=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:2,steps:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:5});geom.translate(0,0,-depth/2);
    this.add(geom,color,at,V(1,1,1),rot,finish);
  }
  finish(name,keepWorldCoordinates=false){const root=new THREE.Group();root.name=name;
    for(const [finish,b] of this.batches){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);g.computeBoundingSphere(); const mesh=new THREE.Mesh(g,materials[finish]);mesh.name=finish;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);}
    if(keepWorldCoordinates)return root;
    const box=new THREE.Box3().setFromObject(root);
    const width=box.max.x-box.min.x;
    const factor=name.startsWith('food-') ? Math.max(1,1.42/width) : 1;
    for (const mesh of root.children) {
      mesh.geometry.translate(0,-box.min.y,0);
      if (factor!==1) mesh.geometry.scale(factor,factor,factor);
      mesh.geometry.computeBoundingSphere();
    }
    return root;
  }
}
function shared(name,build){if(!pieces.has(name)){const m=new Model();build(m);pieces.set(name,m.finish(name));}return pieces.get(name).clone();}
const warmBun=v=>.83+.18*Math.min(1,Math.max(0,(v.y-.56)*2.9));
const snowTone=v=>.94+.08*(v.y+1)/2;
function logo(m,x,y,z,s){
  if(!m.branded)return;
  const o=palette.orange;
  m.ball(V(x-.22*s,y-.11*s,z),V(.122*s,.122*s,.034*s),'#f15230','glaze',ident,true);
  for(const k of [0,.275])m.box(V(x+k*s,y+.025*s,z),V(.12*s,.43*s,.045*s),o,rotation(0,0,-.52),'glaze');
}
function flower(m,at,r,petal,phase,azimuth=0){
  const orient=rotation(0,azimuth,0);
  function local(x,y,z){return V(x,y,z).applyQuaternion(orient).add(at);}
  for(let i=0;i<5;i++){let a=phase+i*TAU/5;m.ball(local(r*.49*Math.cos(a),r*.49*Math.sin(a),0),V(r*.54,r*.49,r*.36),petal,'glaze',orient,true);}
  m.ball(local(0,0,r*.26),V(r*.37,r*.37,r*.34),palette.yellow,'glaze',orient,true);
}
function tube(m){
  m.lathe([[.43,.04],[.74,.025],[.91,.065],[1.02,.16],[1.055,.27],[1.035,.34],[.51,.34],[.43,.24],[.43,.04]],'#282d30',V(),'soft',60);
  m.lathe([[.48,.29],[1.028,.29],[1.05,.34],[1.04,.39],[.49,.38],[.48,.29]],'#dba644',V(),'glaze',60);
  m.lathe([[.48,.35],[1.041,.35],[1.047,.39],[1.032,.42],[.48,.41],[.48,.35]],'#30764a',V(),'glaze',72,(a,y)=>[1,.021*Math.sin(a*8)+.012*Math.cos(a*4)]);
  m.lathe([[.44,.36],[.9,.37],[1.04,.39],[1.025,.46],[.96,.55],[.84,.605],[.69,.62],[.57,.58],[.46,.50],[.44,.36]],'#d26b34',V(),'glaze',60);
  // The sewn sectors end at the rubber welt, as on a loaded tube cover.
  for(let seam=0;seam<10;seam++){
    const angle=seam*TAU/10+.11;
    const points=[[.56,.576],[.70,.618],[.82,.612],[.946,.56],[1.017,.465],[1.037,.405]]
      .map(([r,h])=>V(Math.sin(angle)*r,h,Math.cos(angle)*r));
    m.line(points,.0055,'#98502f','soft',9);
  }
  const rand=rng(1827);
  for(let i=0;i<30;i++){const a=i*TAU/30+rand()*.05,rad=.77+.16*rand();m.ball(V(rad*Math.sin(a),.628-Math.max(0,rad-.77)*.42,rad*Math.cos(a)),V(.046,.015,.013),i%4?'#fee39a':'#b74226','soft',rotation(0,a+rand(),0),true);}
  for(const sign of [-1,1]){m.line([V(sign*.73,.53,-.34),V(sign*.87,.69,-.27),V(sign*.9,.70,-.06),V(sign*.87,.55,.06)],.044,'#262b31','soft');}
}
function racingBib(m,y,front=false){
  // Number 17 appears on both sides, with the same reading direction in both cameras.
  const facing=front?1:-1;
  const point=(x,dy,extra=.014)=>V(-facing*x,y+dy,facing*(.51*Math.sqrt(Math.max(.02,1-(x/.55)**2-(dy/.53)**2))+extra));
  const panel=(xl,xr,yb,yt,color,depth=.014)=>{
    const pts=[],idx=[];
    for(let row=0;row<5;row++)for(let col=0;col<7;col++){
      const v=point(xl+(xr-xl)*col/6,yb+(yt-yb)*row/4,depth);pts.push(v.x,v.y,v.z);
      if(row&&col){const a=row*7+col;idx.push(a-8,a-1,a-7,a-1,a,a-7)}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();m.add(g,color)
  };
  panel(-.292,.292,-.20,.214,'#d7d4c6');panel(-.29,.29,.16,.201,'#57756c',.023);
  const stitch=(a,b,r=.010,col='#ffddb7')=>m.line([point(...a,.032),point(...b,.032)],r,col,'soft',5);
  for(const x of [-.27,.27])stitch([x,-.17],[x,.15],.006);
  const yb=-.119,yt=.116;
  for(const [a,b] of [[[.15,.064],[.09,yt]],[[.09,yt],[.09,yb]],[[-.03,yt],[-.17,yt]],[[-.17,yt],[-.075,yb]]])stitch(a,b,.021,'#202e34');
}
function buildSnowman(model,riding,part=null){
  const choose=name=>part?part(name):model;
  let m=choose('tube');
  if(riding)tube(m);
  else for(const s of [-1,1]){m.ball(V(s*.22,.125,.095),V(.205,.125,.26),palette.ice);}
  const h=riding?1.49:1.55, bodyY=riding?.79:.69;
  m=choose('torso');
  m.ball(V(0,bodyY,0),V(riding?.55:.54,riding?.53:.60,.51),palette.snow,'soft',ident,false,snowTone);
  if(riding){racingBib(m,bodyY);racingBib(m,bodyY,true)}
  m=choose('head');
  m.ball(V(0,h,0),V(.485,.495,.455),palette.snow,'soft',ident,false,snowTone);
  for (const sign of [-1,1]){
    const waving=!riding && sign===-1;
    const armStart=V(sign*.42,bodyY+.12,.005),armMid=V(sign*.67,bodyY+(waving?.28:.15),.13), palm=V(sign*(riding?.79:.72),bodyY+(waving?.45:.06),riding?.37:.25);
    const arm=sign<0?'left':'right';
    m=choose(arm+'Upper');m.bar(armStart,armMid,.057,palette.bark,.049);
    m=choose(arm+'Lower');m.bar(armMid,palm,.049,palette.bark,.037);m.ball(palm,V(.053,.056,.055),palette.bark,'soft',ident,true);
    for(let i=0;i<3;i++){const tip=V(palm.x+sign*(.055+i*.015),palm.y+(waving?.12-i*.024:-.055+i*.028),palm.z+.043+i*.04);m.bar(palm,tip,.030,palette.bark,.017);m.ball(tip,V(.017,.017,.017),palette.bark,'soft',ident,true);}
  }
  m=choose('head');
  // The hero's original sunglasses are ultramarine, with a circular frame and dark blue lenses.
  m.line([V(-.39,h+.03,.29),V(-.478,h+.03,.1),V(-.451,h-.015,-.17),V(-.25,h-.08,-.39),V(.15,h-.08,-.43),V(.41,h-.015,-.20),V(.478,h+.03,.1),V(.39,h+.03,.29)],.033,'#2246af','glaze',26);
  for(const s of [-1,1]){
    const q=rotation(.03,s*.29,0), x=s*.198;
    m.ball(V(x,h+.064,.381),V(.183,.18,.066),palette.lens,'metal',q);
    m.loop(V(x,h+.064,.41),.177,.021,'#2559d9',q,'glaze');
    m.ball(V(x-.042,h+.129,.447),V(.056,.018,.009),'#7dabf7','metal',rotation(0,s*.28,-.85),true);
    m.ball(V(x-.056,h+.09,.454),V(.018,.012,.008),'#c4e7ff','glaze',q,true);
  }
  m.line([V(-.047,h+.085,.422),V(0,h+.098,.449),V(.047,h+.085,.422)],.025,'#2654c0','glaze',8);
  const noseA=V(0,h-.019,.426),noseB=V(.055,h-.045,.69);
  m.bar(noseA,noseB,.082,'#ff7d24',.008,'glaze',14);
  for(let i=-2;i<=2;i++) {const x=i*.076;m.ball(V(x,h-.202+.018*i*i,.429-.013*i*i),V(.026,.028,.022),'#333452','soft',ident,true);}
  m=choose('collar');
  const collarY=h-.405;
  m.loop(V(0,collarY,0),.315,.042,palette.darkGreen,rotation(Math.PI/2),'soft',TAU,V(1,.97,1));
  for(let i=0;i<9;i++){
    const a=TAU*i/9, front=Math.cos(a), at=V(.410*Math.sin(a),collarY+.07-.075*Math.max(front,0),.455*front);
    flower(m,at,.122,i%2?'#ffb176':'#407de4',a,a);
    m.ball(V(at.x*.88,at.y+.039,at.z*.93),V(.053,.044,.055),'#3b9851','soft',ident,true);
  }
  if(!riding){
    const y=h+.33;
    m.lathe([[0,0],[.387,0],[.401,.049],[.36,.095],[.315,.16],[.235,.225],[.16,.259],[.07,.277],[0,.27]],palette.orange,V(0,y,-.012),'soft',36);
    m.lathe([[.35,0],[.402,.012],[.404,.06],[.393,.079],[.35,.067]],'#14774e',V(0,y,-.012),'soft',36);
    for (let i=0;i<24;i++){let a=TAU*i/24;m.ball(V(.4*Math.sin(a),y+.041,.4*Math.cos(a)-.012),V(.012,.029,.012),'#34a46b','soft',ident,true);}
    m.ball(V(.07,y+.299,-.01),V(.093,.087,.089),'#ffd159','soft',ident,true);
    m.profile([[-.05,.19],[.07,.19],[.11,-.16],[.015,-.24],[-.07,-.19]],V(-.235,collarY-.24,-.34),.034,'#e65927',rotation(0,-.2,-.25));
  }
  m=choose('torso');
  if(!riding)for(let i=0;i<2;i++)m.ball(V(0,bodyY+.135-i*.16,.492),V(.035,.035,.023),'#305495','glaze',ident,true);
}
export function snowman({riding=false}={}){return shared(riding?'snowman-tube':'snowman-walking',m=>buildSnowman(m,riding));}
// The race rig uses the exact same source geometry as the still hero and the landing page.
// This pass preserves bind-pose coordinates for joint placement and emits each surface once.
export function racingParts(){
  const batches=new Map();
  function part(name){if(!batches.has(name))batches.set(name,new Model());return batches.get(name);}
  buildSnowman(null,true,part);
  return Object.fromEntries([...batches].map(([name,batch])=>[name,batch.finish(name,true)]));
}

function burger(m){
  m.lathe([[0,0],[.54,0],[.69,.035],[.76,.10],[.76,.17],[.72,.218],[.55,.23],[0,.23]],'#e69b4c',V(),'soft',48);
  m.lathe([[.15,.202],[.68,.20],[.75,.226],[.77,.25],[.72,.278],[.18,.27]],'#e89543',V(),'glaze',46,(a)=>[1+.012*Math.sin(7*a),.008*Math.sin(4*a)]);
  // Smoothed but irregular natural edges distinguish the patty, lettuce and pickle layers.
  m.lathe([[.1,.24],[.68,.23],[.764,.253],[.792,.30],[.775,.36],[.722,.393],[.3,.393],[0,.39]],'#633124',V(),'soft',64,(a,y)=>[1+.025*Math.cos(9*a+y*9)+.014*Math.cos(a*17),.007*Math.sin(a*7)],v=>.88+.12*Math.sin(v.x*15+v.z*13)**2);
  m.profile([[-.52,-.52],[.52,-.52],[.55,.40],[.46,.57],[-.5,.51]],V(0,.387,0),.021,'#ffb820',rotation(-Math.PI/2,0,.24),.03,'glaze');
  for(const [a,dy] of [[.25,0],[2.5,.015],[-2.25,.01]]){
    const x=.46*Math.sin(a),z=.46*Math.cos(a),r=.322;m.lathe([[0,0],[r*.92,0],[r,.019],[r,.075],[r*.94,.088],[0,.088]],'#9ba740',V(x,.395+dy,z),'glaze',30,(ang)=>[1+.025*Math.cos(12*ang),0]);
    m.loop(V(x,.443+dy,z),r,.013,'#64823d',rotation(Math.PI/2),'glaze');
  }
  m.lathe([[0,.468],[.67,.473],[.752,.491],[.76,.543],[.71,.56],[0,.56]],'#da4632',V(),'glaze',48,(a)=>[1+.018*Math.sin(6*a),.004*Math.cos(3*a)]);
  m.lathe([[.34,.54],[.73,.54],[.81,.558],[.838,.58],[.792,.607],[.63,.589],[.3,.578]],'#69a847',V(),'soft',88,(a)=>[1+.045*Math.cos(8*a)+.02*Math.sin(17*a),.028*Math.sin(9*a)+.013*Math.sin(15*a)]);
  m.lathe([[.18,.582],[.70,.57],[.748,.598],[.732,.628],[.63,.648],[.18,.642]],'#f7ce87',V(),'glaze',44,(a)=>[1+.013*Math.sin(7*a),.009*Math.cos(5*a)]);
  m.lathe([[0,.617],[.62,.601],[.72,.607],[.786,.64],[.79,.697],[.756,.777],[.68,.861],[.57,.938],[.41,.997],[.25,1.027],[.12,1.037],[0,1.04]],'#e99c49',V(),'soft',54,null,warmBun);
  const rand=rng(14);
  for(let i=0;i<34;i++){const a=i*2.39996;const radial=.11+.60*Math.sqrt((i+.5)/34);const y=.67+.374*Math.sqrt(1-(radial/.795)**2);const s=.047+rand()*.015;m.ball(V(radial*Math.sin(a),y,radial*Math.cos(a)),V(s,.011,.021),'#ffdf96','soft',rotation(radial*.56*Math.cos(a),a+rand()*2,-radial*.56*Math.sin(a)),true);}
}
function cola(m){
  m.lathe([[0,0],[.37,0],[.405,.04],[.52,1.15],[.525,1.21],[.48,1.23],[0,1.23]],'#f9efe0',V(),'soft',48);
  m.lathe([[.436,.23],[.439,.25],[.521,1.018],[.522,1.06],[.513,1.06],[.433,.23]],'#177852',V(),'soft',48);
  for(const y of [.185,1.08])m.loop(V(0,y,0),.404+y*.102,.016,'#ffc056',rotation(Math.PI/2),'glaze');
  logo(m,0,.669,.49,1.04);
  if(m.branded)for(const [x,z] of [[0,-.483],[.485,0],[-.485,0]]){ const q=rotation(0,Math.atan2(x,z),0);m.ball(V(x,.655,z),V(.059,.061,.041),'#ff7a31','glaze',q,true);}
  m.lathe([[0,1.185],[.473,1.185],[.554,1.20],[.563,1.232],[.535,1.255],[.486,1.258],[.483,1.294],[.443,1.32],[.36,1.326],[0,1.32]],'#fffaf1',V(),'glaze',48);
  m.loop(V(0,1.31,0),.389,.012,'#e3dbcd',rotation(Math.PI/2),'glaze');
  const start=V(.07,1.30,0),end=V(.23,1.90,-.025),axis=end.clone().sub(start);
  m.bar(start,end,.047,'#fff5d8',.047,'glaze',14);
  for(let j=0;j<4;j++)m.bar(start.clone().addScaledVector(axis,j*.25+.045),start.clone().addScaledVector(axis,j*.25+.13),.048,'#f57842',.048,'glaze',14);
  m.bar(end,end.clone().addScaledVector(axis,.008),.028,'#80573f',.028,'soft',12);
}
function fries(m){
  const rand=rng(21);
  for(let k=0;k<15;k++){const col=k%5,row=Math.floor(k/5),x=(col-2)*.184+(rand()-.5)*.045,z=(row-1)*.178;const y=.93+.13*(2-row)+rand()*.18;
    const rz=-x*(.58+rand()*.24)+.07*(rand()-.5),rx=.20*(row-1)+.09*(rand()-.5);
    const q=rotation(rx,0,rz);m.box(V(x,y,z),V(.143,1.08+rand()*.20,.146),k%3?'#ffc249':'#edaa39',q,'soft');
    const top=V(0,.56,0).applyQuaternion(q).add(V(x,y,z));m.box(top,V(.143,.036,.145),'#ffda77',q,'soft');
  }
  const ext=[[-.60,.99],[-.542,.55],[-.438,.07],[-.37,.013],[.37,.013],[.438,.07],[.54,.55],[.60,.99],[.45,.967],[.26,.84],[0,.796],[-.26,.84],[-.45,.967]];
  m.profile(ext,V(0,0,.0),.49,'#0e7550',ident,.032,'soft');
  m.profile([[-.425,.17],[-.405,.084],[.41,.084],[.429,.17]],V(0,0,.264),.012,'#ff9b38',ident,.01,'glaze');
  logo(m,0,.473,.284,1);
}
function nuggets(m){
  m.profile([[-.60,.29],[-.49,.045],[-.42,.012],[.42,.012],[.49,.045],[.60,.29]],V(0,0,0),.71,'#e48b44',ident,.034,'soft');
  m.box(V(0,.304,0),V(1.20,.043,.74),'#fff2cd');
  const rand=rng(45);
  function nug(x,y,z,rot,s){
    const g=new THREE.IcosahedronGeometry(1,2),p=g.getAttribute('position');for(let i=0;i<p.count;i++){let px=p.getX(i),py=p.getY(i),pz=p.getZ(i);let f=1+.07*Math.sin(px*6+py*3)*Math.cos(py*4-pz*5)+.057*Math.cos(px*3.4+pz*2);p.setXYZ(i,px*f,py*f,pz*f);}g.computeVertexNormals();
    m.add(g,'#e9a43c',V(x,y,z),V(.32*s,.20*s,.242*s),rotation(.16,rot,-.08),'soft', v=>.76+.31*(.5+.5*Math.sin(v.x*48+v.y*41+v.z*63)));
    for(let i=0;i<7;i++){const a=rand()*TAU,r=.13*rand();m.ball(V(x+Math.sin(a)*r,y+.168*s,z+Math.cos(a)*r),V(.025,.013,.024),'#efc062','soft',ident,true);}
  }
  nug(-.35,.463,.09,-.26,1);nug(.19,.465,.05,.37,1.1);nug(-.17,.54,-.205,-.13,1.05);nug(.25,.68,-.08,-.64,.95);
  if(m.branded)for (const x of [-.25,.0,.25])m.box(V(x,.143,.378),V(.10,.18,.015),'#ffdd9e',rotation(0,0,-.4),'soft');
}
function pie(m){
  m.profile([[-.48,-.17],[.54,-.16],[.66,-.08],[.68,.08],[.5,.20],[-.49,.19],[-.65,.084],[-.62,-.06]],V(0,.28,-.015),.57,'#e9a14b',rotation(0,-.13,.14),.098,'soft');
  for(let i=-1;i<3;i++){m.line([V(-.27+i*.201,.462,.153),V(-.208+i*.201,.514,.006),V(-.145+i*.201,.486,-.099)],.018,'#ad6632','soft');}
  m.profile([[-.77,-.14],[-.36,-.19],[-.23,.20],[-.74,.19]],V(0,.255,.02),.71,'#126d48',rotation(0,-.12,.13),.03,'soft');
  m.ball(V(-.54,.259,.403),V(.065,.064,.022),palette.orange,'glaze',ident,true);
  for(let i=0;i<2;i++)m.box(V(-.44+.09*i,.293,.407),V(.046,.16,.022),palette.orange,rotation(0,0,-.37),'glaze');
}
function icecream(m){
  m.lathe([[0,0],[.26,0],[.31,.04],[.41,.46],[.43,.53],[.44,.58],[.38,.598],[0,.58]],'#f1e7d0',V(),'soft',40);
  m.lathe([[.326,.115],[.329,.124],[.401,.41],[.402,.421],[.327,.115]],'#176d4c',V(),'soft',44);
  logo(m,0,.27,.374,.45);
  m.lathe([[0,.55],[.37,.54],[.44,.61],[.455,.68],[.423,.74],[.344,.77],[.356,.82],[.331,.892],[.275,.926],[.268,.98],[.193,1.042],[.149,1.13],[.066,1.206],[0,1.235]],'#fff1d2',V(),'glaze',48,(a,y)=>[1+.043*Math.sin(5*a+y*11),.014*Math.sin(a*2+y*12)]);
  const curve=[];for(let i=0;i<=55;i++){let f=i/55,a=f*TAU*2.25;let r=.43*(1-f)**.7;curve.push(V(Math.cos(a)*r,.663+.535*f,Math.sin(a)*r));}
  m.line(curve,.024,'#f0c699','glaze',65);
}
const foods={burger,cola,fries,nuggets,pie,icecream};
export function food(type,{branded=true}={}){if(!Object.hasOwn(foods,type))throw new Error(`Unknown food: ${type}`);return shared(`food-${type}${branded?'':'-plain'}`,m=>{m.branded=branded;foods[type](m)});}
function cone(m){
  m.profile([[-.44,-.45],[.44,-.45],[.49,-.40],[.49,.40],[.44,.45],[-.44,.45],[-.49,.40],[-.49,-.40]],V(0,.072,0),.09,'#415565',rotation(-Math.PI/2),.026,'soft');
  m.lathe([[.10,.116],[.379,.116],[.397,.163],[.341,.209],[.089,1.001],[.062,1.018],[.053,.986],[.07,.945]],'#fa6d32',V(),'glaze',36);
  m.lathe([[.272,.408],[.282,.416],[.235,.565],[.225,.568]],'#faf6d8',V(),'glaze',36);
  m.lathe([[.160,.732],[.178,.741],[.149,.827],[.131,.829]],'#faf6d8',V(),'glaze',36);
}
function boot(m){
  m.ball(V(0,.157,.065),V(.31,.142,.57),'#293947','soft');
  m.ball(V(0,.256,.11),V(.30,.171,.505),'#365773','soft');
  m.profile([[-.23,.20],[-.23,.74],[-.11,.82],[.22,.72],[.18,.38],[.31,.27],[.30,.16]],V(0,0,-.17),.391,'#446078',rotation(0,Math.PI/2,0),.053,'soft');
  m.loop(V(0,.737,-.165),.216,.034,'#c7dee5',rotation(Math.PI/2),'soft',TAU,V(1.13,.91,1));
  for(let i=0;i<3;i++){let y=.342+i*.085, z=.392-i*.095;m.line([V(-.148,y,z),V(0,y+.024,z+.027),V(.148,y,z)],.021,'#ffd56a','soft');}
}
function gear(m){
  const points=[];for(let i=0;i<12;i++){for(const [d,r] of [[-.48,.405],[-.28,.405],[-.21,.533],[.21,.533],[.28,.405]]){const a=(i+d)*TAU/12;points.push([r*Math.cos(a),r*Math.sin(a)]);}}
  const shape=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));const hole=new THREE.Path();hole.absarc(0,0,.160,0,TAU,true);shape.holes.push(hole);
  const g=new THREE.ExtrudeGeometry(shape,{depth:.15,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2});g.translate(0,0,-.075);
  m.add(g,'#456476',V(0,.552,0),V(1,1,1),ident,'metal');m.loop(V(0,.552,.089),.212,.025,'#a8c9d4',ident,'metal');
  for(let i=0;i<4;i++){const a=i*TAU/4+.2;m.ball(V(.291*Math.cos(a),.552+.291*Math.sin(a),.097),V(.030,.030,.017),'#d0e7eb','metal',ident,true);}
}
const hazards={cone,boot,gear};
export function hazard(type){if(!Object.hasOwn(hazards,type))throw new Error(`Unknown hazard: ${type}`);return shared(`hazard-${type}`,hazards[type]);}
function badge(m){
  m.ball(V(0,.447,0),V(.437,.439,.101),'#ee9727','metal');
  const pts=[];for(let i=0;i<10;i++){let a=Math.PI/2+TAU*i/10,r=i%2?.185:.326;pts.push([r*Math.cos(a),r*Math.sin(a)]);}
  m.loop(V(0,.447,.072),.378,.025,'#ffe395',ident,'metal');
  m.profile(pts,V(0,.445,.087),.033,'#ffde6e',ident,.014,'glaze');
  for (const sign of [-1,1])m.ball(V(sign*.230,.443,-.077),V(.049,.049,.023),palette.orange,'metal',ident,true);
}
function vinyl(m){
  m.bar(V(0,.493,-.043),V(0,.493,.043),.486,'#242f4a',.486,'glaze',52);
  for(const z of [-.045,.045]){
    const side=Math.sign(z);for(const r of [.442,.408,.377,.342,.305])m.loop(V(0,.493,z),r,.0038,'#46546a',ident,'metal');
    m.bar(V(0,.493,z),V(0,.493,z+side*.007),.206,'#ff812e',.206,'glaze',38);
    m.loop(V(0,.493,z+side*.012),.144,.011,'#ffc460',ident,'glaze');
    m.ball(V(0,.493,z+side*.017),V(.033,.033,.012),'#2d374e','soft',ident,true);
  }
  for(let j=0;j<3;j++){const a=.67+j*.17;m.line([V(.22*Math.cos(a),.493+.22*Math.sin(a),.051),V(.446*Math.cos(a),.493+.446*Math.sin(a),.051)],.009,'#6d88ac','metal');}
}
function pickle(m){
  m.ball(V(0,.41,0),V(.476,.40,.138),'#81983c','soft',rotation(0,0,.13));
  m.ball(V(0,.415,.047),V(.417,.346,.109),'#c5bf62','glaze',rotation(0,0,.13));
  for(let i=0;i<9;i++){let a=i*TAU/9;m.ball(V(Math.cos(a)*.249,.413+Math.sin(a)*.208,.145),V(.026,.043,.012),'#f4db87','soft',rotation(0,0,a-.8),true);}
  m.ball(V(.018,.403,.15),V(.08,.063,.018),'#c9bb61','soft',ident,true);
}
const treasures={badge,vinyl,pickle};
export function treasure(type){if(!Object.hasOwn(treasures,type))throw new Error(`Unknown treasure: ${type}`);return shared(`treasure-${type}`,treasures[type]);}
