import * as THREE from './vendor/three/three.module.min.js';

/** Original, fully modelled toy kitchen. All dimensions are metres in scene space.
 * +Z faces the player. The physical cooking plane is y=1.05; x[-1.45,1.45],
 * z[.4,2]. The hero stands behind it near (0,0,-.45).
 * No screen-facing room/character illustrations or prerecorded motion.
 */
export function createChefKitchen(){
 const group=new THREE.Group();group.name='toy-restaurant';
 const resources={geometries:new Set(),materials:new Set(),textures:new Set()};
 const mat=(color,roughness=.55,metalness=0,extra={})=>{const m=new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});resources.materials.add(m);return m;};
 const green=mat(0x07503a,.35,.08),greenDark=mat(0x07362b,.48),greenTrim=mat(0x1d6b4d,.4);
 const orange=mat(0xf36b16,.32,.08),orangeDark=mat(0xbd4d13,.48),cream=mat(0xffe6bc,.48);
 const steel=mat(0xb4b5aa,.31,.8),steelLight=mat(0xdad7c7,.26,.88),iron=mat(0x342c21,.55,.42);
 const dark=mat(0x102b26,.65),wood=mat(0xab6434,.63),woodLight=mat(0xd49756,.65),snow=mat(0xe4f1ef,.82);
 const blue=mat(0x204bb4,.28,.07),blueKnit=mat(0x3b56a3,.9),skin=mat(0xf9b36f,.72),scarf=mat(0xf37c19,.82);
 const glow=mat(0xffc763,.35,0,{emissive:0xffae34,emissiveIntensity:.7});
 const glass=mat(0x9cc7ec,.1,.1,{transparent:true,opacity:.11,depthWrite:false});
 const save=g=>{resources.geometries.add(g);return g};
 const sphereGeo=save(new THREE.SphereGeometry(1,20,14));
 const diskGeo=save(new THREE.CylinderGeometry(1,1,1,32,1));
 const unitBox=save(new THREE.BoxGeometry(1,1,1));
 const roundedCache=new Map();
 function roundedGeometry(w,h,d,r=.05){
  r=Math.min(r,w/3,h/3,d/3);const cacheKey=[w,h,d,r].join('/');if(roundedCache.has(cacheKey))return roundedCache.get(cacheKey);
  const x=-w/2+r,y=-h/2+r,ww=w-2*r,hh=h-2*r,cr=Math.min(r,ww/2,hh/2);
  const shape=new THREE.Shape();shape.moveTo(x+cr,y);shape.lineTo(x+ww-cr,y);shape.quadraticCurveTo(x+ww,y,x+ww,y+cr);shape.lineTo(x+ww,y+hh-cr);shape.quadraticCurveTo(x+ww,y+hh,x+ww-cr,y+hh);shape.lineTo(x+cr,y+hh);shape.quadraticCurveTo(x,y+hh,x,y+hh-cr);shape.lineTo(x,y+cr);shape.quadraticCurveTo(x,y,x+cr,y);
  const geo=save(new THREE.ExtrudeGeometry(shape,{depth:d-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:2,steps:1,curveSegments:4}));geo.translate(0,0,-d/2+r);geo.computeVertexNormals();roundedCache.set(cacheKey,geo);return geo;
 }
 function mesh(geo,material,parent=group){const o=new THREE.Mesh(geo,material);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function box(w,h,d,material,x,y,z,r=.035,parent=group){const o=mesh(roundedGeometry(w,h,d,r),material,parent);o.position.set(x,y,z);return o;}
 function ball(rx,ry,rz,material,x,y,z,parent=group){const o=mesh(sphereGeo,material,parent);o.scale.set(rx,ry,rz);o.position.set(x,y,z);return o;}
 function cyl(radius,height,material,x,y,z,parent=group){const o=mesh(diskGeo,material,parent);o.scale.set(radius,height,radius);o.position.set(x,y,z);return o;}
 function rod(a,b,r,material,parent=group){const mid=new THREE.Vector3().addVectors(a,b).multiplyScalar(.5),o=cyl(r,a.distanceTo(b),material,mid.x,mid.y,mid.z,parent);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());return o;}
 function mark(x,y,z,s,parent=group){
  const emblem=new THREE.Group();emblem.name='dimensional-brand-emblem';emblem.position.set(x,y,z);emblem.scale.setScalar(s);parent.add(emblem);
  ball(.13,.13,.035,orange,-.29,-.16,0,emblem);
  for(const [xx,yy]of [[0,.02],[.27,.1]]){const o=box(.13,.55,.06,orange,xx,yy,0,.045,emblem);o.rotation.z=.38;}
  return emblem;
 }
 function detailTexture(kind){
  if(typeof document==='undefined')return null;
  const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');if(!ctx)return null;
  let seed=kind==='iron'?5241:191;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  ctx.fillStyle=kind==='iron'?'#9c8b73':'#c6c3b9';ctx.fillRect(0,0,128,128);
  for(let i=0;i<1800;i++){const value=Math.floor(110+random()*100);ctx.fillStyle=`rgba(${value},${value},${value},${.2+random()*.2})`;const y=random()*128;ctx.fillRect(random()*128,y,kind==='iron'?1+random()*4:25+random()*65,kind==='iron'?1+random()*2:.3);}
  const texture=new THREE.CanvasTexture(c);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(3,2);resources.textures.add(texture);return texture;
 }
 const ironDetail=detailTexture('iron');if(ironDetail){iron.bumpMap=ironDetail;iron.bumpScale=.007;iron.roughnessMap=ironDetail;}
 const metalDetail=detailTexture('steel');if(metalDetail){steel.roughnessMap=metalDetail;steelLight.roughnessMap=metalDetail;}

 // A freestanding miniature stage; its front and side edges are visible.
 box(7.05,.17,5.75,greenDark,0,-.14,.55,.1);
 box(6.9,.12,5.6,cream,0,-.045,.55,.05);
 const floorSeam=mat(0xd8bd92,.9);
 for(let x=-3;x<=3;x+=.6)box(.012,.006,5.45,floorSeam,x,.018,.55,.001);
 for(let z=-2.1;z<3.3;z+=.6)box(6.78,.006,.012,floorSeam,0,.018,z,.001);
 // Actual cutaway walls, with an opening for the snow-window.
 box(4.35,3.8,.22,greenDark,-1.15,1.9,-2.15,.06);
 box(.5,3.8,.22,greenDark,3.05,1.9,-2.15,.06);
 box(1.8,1.65,.22,greenDark,2, .825,-2.15,.06);
 box(1.8,.35,.22,greenDark,2,3.625,-2.15,.06);
 box(.2,3.8,3.35,wood,-3.38,1.9,-.58,.08);
 box(6.83,.17,.3,woodLight,0,3.78,-2.12,.06);
 box(.29,.17,3.35,woodLight,-3.37,3.78,-.58,.05);
 // Vertical beadboard strips and lower panelling all have thickness.
 for(let x=-3.1;x<1;x+=.26)box(.018,2.93,.035,greenTrim,x,1.94,-2.015,.004);
 box(6.6,.1,.09,woodLight,-.03,1.45,-1.99,.025);
 for(let x=-3.1;x<3.2;x+=.66)box(.018,1.26,.035,wood,x,.7,-2.005,.004);

 // Small view into an explicitly modelled snowy space outside the window.
 const night=mat(0x36538b,.9),pine=mat(0x194854,.85),snowBlue=mat(0xb9d8e6,.9);
 box(1.72,1.85,.07,night,2,2.55,-2.67,.04);
 box(1.72,.22,.52,snowBlue,2,1.7,-2.45,.09);
 function pineTree(x,y,z,s){for(let n=0;n<3;n++){const h=.36*s,r=(.26-n*.045)*s;const geo=save(new THREE.ConeGeometry(r,h,10));const o=mesh(geo,pine);o.position.set(x,y+n*.22*s,z);const cap=mesh(save(new THREE.ConeGeometry(r*.88,h*.55,10)),snow);cap.position.set(x,y+n*.22*s+h*.2,z);}cyl(.034*s,.3*s,wood,x,y-.22*s,z);}
 pineTree(1.56,1.98,-2.44,.95);pineTree(2.48,2.06,-2.48,1.18);
 for(let i=0;i<13;i++){const x=1.29+((i*37)%140)/100,y=1.93+((i*23)%135)/100;ball(.018,.018,.018,snow,x,y,-2.32-(i%3)*.035);}
 // Rounded opening frame, substantial sill and true mullions.
 box(.13,1.91,.24,orange,1.12,2.57,-2.04,.04);box(.13,1.91,.24,orange,2.88,2.57,-2.04,.04);
 box(1.88,.15,.24,orange,2,3.48,-2.04,.05);box(1.99,.18,.38,woodLight,2,1.66,-1.98,.06);
 box(.055,1.7,.095,woodLight,2,2.57,-1.95,.015);box(1.64,.055,.095,woodLight,2,2.57,-1.95,.015);
 box(1.64,1.69,.013,glass,2,2.57,-1.96,.002).castShadow=false;

 // Back preparation counter leaves the central chef silhouette unobstructed.
 box(5.8,.08,.6,greenDark,-.05,.055,-1.21,.02);
 box(5.96,.72,.69,green,-.05,.44,-1.21,.06);
 box(6.08,.14,.82,cream,-.05,.87,-1.2,.06);
 for(const x of [-2.27,-1.15,0,1.12,2.27]){box(.018,.56,.035,greenDark,x,.43,-.848,.003);box(.26,.045,.055,orange,x+.28,.62,-.822,.02);}
 for(const x of [.7,1.02]){cyl(.13,.13,steel,x,1.005,-1.1);cyl(.14,.02,steelLight,x,1.08,-1.1);cyl(.14,.1,steel,x,1.14,-1.1);}

 // Main cooking cabinet: enamel body, stepped steel fascia, bevelled iron top.
 const grill=new THREE.Group();grill.name='physical-griddle';group.add(grill);
 box(3.12,.73,1.97,green,0,.485,1.25,.1,grill);
 box(3.16,.11,2.02,greenDark,0,.155,1.25,.035,grill);
 box(3.2,.2,2.03,steel,0,.9,1.25,.07,grill);
 box(2.9,.044,1.6,iron,0,1.028,1.2,.011,grill);
 box(3.12,.09,.11,steelLight,0,1.055,2.045,.03,grill);
 box(3.12,.13,.1,steelLight,0,1.075,.355,.025,grill);
 box(.11,.095,1.64,steelLight,-1.5,1.058,1.2,.03,grill);box(.11,.095,1.64,steelLight,1.5,1.058,1.2,.03,grill);
 const grooveGeo=save(new THREE.BoxGeometry(2.8,.002,.009));const grooves=new THREE.InstancedMesh(grooveGeo,dark,19);grooves.receiveShadow=true;grill.add(grooves);const matrix=new THREE.Matrix4();for(let i=0;i<19;i++){matrix.makeTranslation(0,1.051,.47+i*.08);grooves.setMatrixAt(i,matrix);}
 for(let i=0;i<4;i++){const x=-1.05+i*.7;const backing=cyl(.115,.025,steelLight,x,.87,2.28,grill);backing.rotation.x=Math.PI/2;const knob=cyl(.088,.09,greenDark,x,.87,2.319,grill);knob.rotation.x=Math.PI/2;box(.012,.044,.008,cream,x,.897,2.369,.003,grill);ball(.016,.016,.009,glow,x+.17,.86,2.274,grill);}
 for(const x of [-1.36,1.36])for(const z of [.48,2.03])cyl(.075,.12,dark,x,.077,z,grill);
 box(.014,.56,.014,greenDark,0,.47,2.241,.002,grill);
 for(const x of [-.75,.75])box(.37,.065,.09,orange,x,.62,2.28,.025,grill);

 // Lower ingredient and assembly stations connect the same working plane.
 for(const x of [-2.17,2.17]){
  box(1.09,.08,1.82,greenDark,x,.055,1.25,.025);
  box(1.17,.82,1.95,green,x,.49,1.25,.08);
  box(1.28,.13,2.07,cream,x,.935,1.25,.05);
  box(.39,.066,.09,orange,x,.66,2.29,.025);
  box(.016,.57,.012,greenDark,x,.45,2.23,.002);
 }
 const ingredientMats={tomato:mat(0xea3c19,.4),tomatoCore:mat(0xff7150,.5),lettuce:mat(0x70ac27,.7),lettuceDark:mat(0x388b35,.78),cheese:mat(0xffc12d,.4)};
 function ingredientPan(z,type){
  const x=-2.17;box(.9,.08,.51,steel,x,1.04,z,.05);box(.78,.025,.4,dark,x,1.09,z,.03);
  if(type==='tomato')for(let i=0;i<5;i++){const slice=cyl(.135,.022,ingredientMats.tomato,x-.2+(i%3)*.18,1.125+Math.floor(i/3)*.035,z-.04+Math.floor(i/3)*.08);slice.rotation.z=(i-2)*.08;const centre=cyl(.105,.024,ingredientMats.tomatoCore,slice.position.x,slice.position.y+.003,slice.position.z);centre.rotation.copy(slice.rotation);}
  if(type==='cheese')for(let i=0;i<4;i++){const s=box(.5,.015,.29,ingredientMats.cheese,x+(i-1.5)*.045,1.115+i*.018,z+(i-1.5)*.025,.006);s.rotation.y=(i-1.5)*.06;}
  if(type==='lettuce')for(let i=0;i<8;i++){const leaf=ball(.16,.035,.11,i%2?ingredientMats.lettuce:ingredientMats.lettuceDark,x+((i*13)%5-2)*.09,1.13+(i%3)*.025,z+((i*7)%3-1)*.09);leaf.rotation.z=(i%3-1)*.4;leaf.rotation.y=i*.72;}
 }
 ingredientPan(.63,'lettuce');ingredientPan(1.24,'tomato');ingredientPan(1.86,'cheese');
 function sauce(x,z,color){const material=mat(color,.35);cyl(.095,.29,material,x,1.145,z);ball(.095,.06,.095,material,x,1.28,z);cyl(.049,.055,orangeDark,x,1.335,z);mesh(save(new THREE.ConeGeometry(.035,.13,16)),material).position.set(x,1.43,z);}
 sauce(-2.51,.23,0xffbb23);sauce(-2.03,.22,0xe85220);
 const assemblyBoard=box(.88,.075,.82,woodLight,2.1,1.0375,1.1,.07);assemblyBoard.name='burger-assembly-board';
 const serveTray=new THREE.Group();serveTray.name='empty-serving-tray';serveTray.position.set(2.14,1.015,1.94);group.add(serveTray);
 box(.9,.03,.45,greenDark,0,0,0,.04,serveTray);for(const x of [-.445,.445])box(.035,.06,.45,green,x,.025,0,.012,serveTray);for(const z of [-.218,.218])box(.89,.06,.035,green,0,.025,z,.012,serveTray);

 // A real shelf, a dimensional cobalt/orange radio, packaging, brand plaque.
 box(1.87,.11,.44,woodLight,-2.12,2.12,-1.86,.04);
 for(const x of [-2.78,-1.48]){box(.08,.31,.1,wood,x,1.93,-1.99,.02);rod(new THREE.Vector3(x,1.85,-1.98),new THREE.Vector3(x,2.08,-1.67),.028,wood);}
 const radio=new THREE.Group();radio.name='physical-radio';radio.position.set(-2.19,2.455,-1.79);radio.rotation.y=.08;group.add(radio);
 box(.83,.56,.32,blue,0,0,0,.1,radio);box(.07,.6,.34,orange,-.285,0,0,.025,radio);
 const speaker=cyl(.208,.055,orange,-.08,-.015,.19,radio);speaker.rotation.x=Math.PI/2;
 const grille=cyl(.16,.06,orangeDark,-.08,-.015,.205,radio);grille.rotation.x=Math.PI/2;
 for(let row=0;row<7;row++)for(let col=0;col<7;col++){const x=(col-3)*.037,y=(row-3)*.037;if(x*x+y*y<.024)ball(.008,.008,.004,orange,-.08+x,-.015+y,.24,radio);}
 for(const y of [-.145,.09]){const k=cyl(.052,.055,orange,.276,y,.185,radio);k.rotation.x=Math.PI/2;box(.008,.026,.008,cream,.276,y+.008,.219,.002,radio);}
 rod(new THREE.Vector3(.13,.29,0),new THREE.Vector3(.43,.64,0),.012,steelLight,radio);ball(.028,.028,.028,steelLight,.43,.64,0,radio);
 const plaque=box(1.45,.91,.095,greenTrim,-.35,2.98,-1.99,.1);plaque.name='brand-plaque';mark(-.35,3.17,-1.922,.73);
 if(typeof document!=='undefined'){
  const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');if(ctx){ctx.fillStyle='#ffedcd';ctx.font='900 65px Tasty, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Вкусно —',256,65);ctx.fillText('и точка',256,137);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;resources.textures.add(t);const m=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false});resources.materials.add(m);const label=mesh(save(new THREE.PlaneGeometry(1.17,.44)),m);label.position.set(-.35,2.76,-1.932);label.castShadow=false;}
 }
 for(let i=0;i<3;i++){const x=-2.75+i*.29;const cup=cyl(.1,.24,cream,x,1.06,-1.17);cyl(.111,.025,cream,x,1.19,-1.17);mark(x,1.06,-1.061,.17);}
 // Holiday details have geometry and cast contact shadows on the shelf/counter.
 const tree=new THREE.Group();tree.position.set(-2.93,.99,-1.18);group.add(tree);
 for(let i=0;i<4;i++){const o=mesh(save(new THREE.ConeGeometry(.25-i*.04,.35,14)),greenTrim,tree);o.position.y=.23+i*.18;}
 cyl(.15,.16,steel,-2.93,1.02,-1.18);ball(.055,.055,.055,glow,-2.93,1.84,-1.18);
 for(let i=0;i<7;i++){const angle=i*2.4,y=.25+(i%4)*.12,r=.2-(y-.25)*.21;ball(.034,.034,.034,i%2?orange:cream,Math.sin(angle)*r,y,Math.cos(angle)*r,tree);}
 const garlandCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-3.2,3.56,-1.83),new THREE.Vector3(-1.5,3.3,-1.82),new THREE.Vector3(0,3.54,-1.82),new THREE.Vector3(1.6,3.27,-1.82),new THREE.Vector3(3.2,3.56,-1.82)]);
 mesh(save(new THREE.TubeGeometry(garlandCurve,40,.014,6,false)),dark);
 for(let i=0;i<14;i++){const p=garlandCurve.getPointAt((i+.4)/14);cyl(.028,.058,dark,p.x,p.y-.035,p.z);ball(.044,.056,.044,glow,p.x,p.y-.09,p.z);}
 const lamp=new THREE.Group();lamp.name='orange-pendant';lamp.position.set(2.39,3.39,.31);group.add(lamp);
 cyl(.018,.55,dark,0,.3,0,lamp);
 const shadeProfile=[new THREE.Vector2(.055,.16),new THREE.Vector2(.13,.115),new THREE.Vector2(.23,.015),new THREE.Vector2(.34,-.16),new THREE.Vector2(.35,-.2)];
 const shadeMat=orange.clone();shadeMat.side=THREE.DoubleSide;resources.materials.add(shadeMat);mesh(save(new THREE.LatheGeometry(shadeProfile,32)),shadeMat,lamp);
 const lightDisk=cyl(.29,.016,glow,0,-.182,0,lamp);lightDisk.castShadow=false;
 const lampLight=new THREE.PointLight(0xffbd76,.55,4,2);lampLight.position.set(0,-.22,0);lamp.add(lampLight);

 // Friendly physical guest figurines, with subtle optional reactions.
 const guests=[];
 function guest(x,z,s,hatMat,coatMat){
  const root=new THREE.Group();root.name='toy-guest';root.position.set(x,0,z);root.scale.setScalar(s);group.add(root);
  ball(.27,.42,.22,coatMat,0,.77,0,root);for(const xx of [-.12,.12])ball(.1,.17,.15,dark,xx,.185,.04,root);
  const head=new THREE.Group();head.position.set(0,1.35,.03);root.add(head);
  ball(.29,.3,.28,skin,0,0,0,head);ball(.048,.046,.048,skin,0,-.025,.278,head);
  for(const xx of [-.105,.105]){const eye=mesh(save(new THREE.TorusGeometry(.045,.013,6,12,Math.PI)),dark,head);eye.position.set(xx,.042,.257);eye.rotation.z=.05;}
  const mouth=ball(.08,.075,.012,orangeDark,0,-.12,.267,head);ball(.043,.024,.014,scarf,0,-.15,.28,head);
  const hat=ball(.312,.21,.293,hatMat,0,.21,-.006,head);cyl(.315,.1,hatMat,0,.135,0,head);ball(.083,.083,.083,hatMat,.025,.435,-.005,head);
  for(let i=0;i<12;i++){const angle=i*Math.PI/6;const seam=mesh(save(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(Math.sin(angle)*.3,.14,Math.cos(angle)*.28),new THREE.Vector3(Math.sin(angle)*.27,.28,Math.cos(angle)*.25),new THREE.Vector3(Math.sin(angle)*.09,.4,Math.cos(angle)*.08)]),6,.007,4,false)),coatMat,head);seam.castShadow=false;}
  const neck=mesh(save(new THREE.TorusGeometry(.235,.08,8,24)),scarf,root);neck.rotation.x=Math.PI/2;neck.position.set(0,1.09,.01);box(.13,.26,.055,scarf,.11,.96,.26,.03,root);
  const hands=[];for(const side of [-1,1]){const arm=new THREE.Group();root.add(arm);rod(new THREE.Vector3(side*.22,.95,.03),new THREE.Vector3(side*.29,.97,.3),.105,coatMat,arm);ball(.11,.08,.11,scarf,side*.26,1.08,.45,arm);hands.push(arm);}
  guests.push({root,head,hands,baseHeadY:head.position.y,seed:guests.length});return root;
 }
 guest(2.37,-.31,1,blueKnit,blue);
 guest(2.8,-1.24,.75,orange,greenTrim);
 // Small physical order slip stands behind, never overlays the cooking surface.
 const ticket=new THREE.Group();ticket.name='order-ticket';ticket.position.set(2.85,1.67,.16);ticket.rotation.z=-.08;group.add(ticket);
 box(.36,.44,.026,cream,0,0,0,.015,ticket);box(.11,.07,.05,steel,0,.21,.01,.015,ticket);
 for(let i=0;i<3;i++)box(.22-i*.03,.016,.006,wood,0,.04-i*.07,.016,.003,ticket);

 // Merge immutable geometry by material. This keeps the rich sculptural detail
 // without a draw call for every cupboard seam, radio grille dot or hat stitch.
 // Articulated guest heads/hands and returned prop groups retain their pivots.
 function batchMeshes(container,skip=new Set()){
  group.updateMatrixWorld(true);const buckets=new Map(),inverse=container.matrixWorld.clone().invert();
  function collect(node){if(skip.has(node))return;if(node.isMesh&&!node.isInstancedMesh&&!node.material.transparent&&!Array.isArray(node.material)){const key=node.material;const a=buckets.get(key)||[];a.push(node);buckets.set(key,a);}for(const child of node.children)collect(child);}
  for(const child of container.children)collect(child);
  for(const [material,objects]of buckets){if(objects.length<2)continue;
   let vc=0,ic=0;for(const o of objects){vc+=o.geometry.attributes.position.count;ic+=o.geometry.index?.count||o.geometry.attributes.position.count;}
   const positions=new Float32Array(vc*3),normals=new Float32Array(vc*3),uvs=new Float32Array(vc*2),indices=new Uint32Array(ic),p=new THREE.Vector3(),n=new THREE.Vector3();let vo=0,io=0;
   for(const o of objects){const g=o.geometry,ps=g.attributes.position,ns=g.attributes.normal,us=g.attributes.uv,transform=new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld),normalMatrix=new THREE.Matrix3().getNormalMatrix(transform);
    for(let i=0;i<ps.count;i++){p.fromBufferAttribute(ps,i).applyMatrix4(transform);positions.set([p.x,p.y,p.z],(vo+i)*3);if(ns)n.fromBufferAttribute(ns,i).applyMatrix3(normalMatrix).normalize();else n.set(0,1,0);normals.set([n.x,n.y,n.z],(vo+i)*3);if(us){uvs[(vo+i)*2]=us.getX(i);uvs[(vo+i)*2+1]=us.getY(i);}}
    const count=g.index?.count||ps.count;for(let i=0;i<count;i++)indices[io+i]=vo+(g.index?g.index.getX(i):i);vo+=ps.count;io+=count;
   }
   const geometry=save(new THREE.BufferGeometry());geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uvs,2));geometry.setIndex(new THREE.BufferAttribute(indices,1));geometry.computeBoundingSphere();
   const batch=mesh(geometry,material,container);batch.name='kitchen-batch-'+material.color.getHexString();for(const o of objects)o.removeFromParent();
  }
 }
 for(const guest of guests){batchMeshes(guest.head);for(const hand of guest.hands)batchMeshes(hand);batchMeshes(guest.root,new Set([guest.head,...guest.hands]));}
 for(const part of [grill,radio,serveTray,lamp])batchMeshes(part);
 batchMeshes(group,new Set([grill,radio,serveTray,lamp,assemblyBoard,...guests.map(g=>g.root)]));

 let lastTime=0,reactAt=-100;
 const bounds={minX:-1.45,maxX:1.45,minZ:.4,maxZ:2};
 return{
  group,grill,grillY:1.05,grillBounds:bounds,assemblyBoard,serveTray,radio,lights:[lampLight],
  serveTarget:new THREE.Vector3(2.1,1.12,1.1),guestHandoff:new THREE.Vector3(2.36,1.12,.28),
  cameraTarget:new THREE.Vector3(0,1.55,.3),
  update(time,reduced=false){lastTime=time;const reaction=Math.max(0,1-(time-reactAt)/1.8);guests.forEach(g=>{g.head.rotation.x=reduced?0:Math.sin(time*1.6+g.seed)*.025+Math.sin((time-reactAt)*8)*reaction*.11;g.head.rotation.y=reduced?-.1:Math.sin(time*.7+g.seed)*.05-.1;g.hands.forEach((h,i)=>h.position.y=reduced?0:reaction*Math.max(0,Math.sin((time-reactAt)*5+i*.4))*.06);});},
  reactToServe(time=lastTime){reactAt=time;},
  dispose(){resources.geometries.forEach(g=>g.dispose());resources.materials.forEach(m=>m.dispose());resources.textures.forEach(t=>t.dispose());}
 };
}
