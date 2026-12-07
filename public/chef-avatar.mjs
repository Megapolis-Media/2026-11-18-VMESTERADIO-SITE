import * as THREE from './vendor/three/three.module.min.js';

/**
 * Original, fully geometric snowman chef. Faces +Z; floor at Y=0, head at Y=2.05.
 * No image planes, pre-rendered body parts, videos or remote model dependencies.
 *
 * update({time,target,phase,effort,reduced,rotation}) accepts the HANDLE GRIP point
 * in group-local coordinates. rotation is an optional tool Quaternion; +Z points
 * along the spatula towards its blade. rightGrip is the actual constrained socket:
 * attach a tool to it, or use handTarget/rightGrip.quaternion after update().
 * Working arm is the chef's right arm (viewer-left, local X<0).
 */
export function createChefAvatar(){
 const group=new THREE.Group();group.name='SnowmanChef';
 const geometrySet=new Set(),materialSet=new Set(),textures=new Set();
 const ownGeometry=g=>(geometrySet.add(g),g),ownMaterial=m=>(materialSet.add(m),m);
 const clamp=THREE.MathUtils.clamp;
 let seed=790331;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 function grainTexture(size,kind){
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const n=random();let value;
   if(kind==='weave')value=165+n*45+((x%4===0||y%4===0)?25:0);
   else if(kind==='fleece')value=115+n*120;
   else value=155+n*100;
   const o=(y*size+x)*4;data[o]=data[o+1]=data[o+2]=value;data[o+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(kind==='snow'?5:kind==='weave'?4:3,kind==='snow'?4:kind==='weave'?5:3);
  texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;textures.add(texture);return texture;
 }
 const snowGrain=grainTexture(128,'snow'),weave=grainTexture(128,'weave'),fleece=grainTexture(128,'fleece');
 const snow=ownMaterial(new THREE.MeshPhysicalMaterial({color:0xf5f3e9,roughness:.88,bumpMap:snowGrain,bumpScale:.018,clearcoat:.06,clearcoatRoughness:.85}));
 const snowSparkle=ownMaterial(new THREE.MeshStandardMaterial({color:0xfffdf4,roughness:.7}));
 const brown=ownMaterial(new THREE.MeshStandardMaterial({color:0x805638,roughness:.97,bumpMap:fleece,bumpScale:.012}));
 const brownLight=ownMaterial(new THREE.MeshStandardMaterial({color:0x926645,roughness:.96,bumpMap:fleece,bumpScale:.012}));
 const green=ownMaterial(new THREE.MeshStandardMaterial({color:0x124b32,roughness:.84,bumpMap:weave,bumpScale:.006,side:THREE.DoubleSide}));
 const pocketMat=ownMaterial(new THREE.MeshStandardMaterial({color:0x1e5c40,roughness:.88,bumpMap:weave,bumpScale:.005}));
 const orangeFabric=ownMaterial(new THREE.MeshStandardMaterial({color:0xf9701a,roughness:.82,bumpMap:weave,bumpScale:.007,side:THREE.DoubleSide}));
 const orange=ownMaterial(new THREE.MeshPhysicalMaterial({color:0xff6519,roughness:.37,clearcoat:.35}));
 const blue=ownMaterial(new THREE.MeshPhysicalMaterial({color:0x1237c5,roughness:.2,metalness:.06,clearcoat:1,clearcoatRoughness:.12}));
 const paleBlue=ownMaterial(new THREE.MeshPhysicalMaterial({color:0x4c9fef,roughness:.35,clearcoat:.6}));
 const darkBlue=ownMaterial(new THREE.MeshPhysicalMaterial({color:0x062b95,roughness:.16,metalness:.15,clearcoat:1,clearcoatRoughness:.08}));
 const lens=ownMaterial(new THREE.MeshPhysicalMaterial({color:0x1446c7,roughness:.09,metalness:.08,transparent:true,opacity:.87,transmission:.09,thickness:.025,clearcoat:1,clearcoatRoughness:.05}));
 const eyeMat=ownMaterial(new THREE.MeshStandardMaterial({color:0x001d52,roughness:.2}));
 const brass=ownMaterial(new THREE.MeshPhysicalMaterial({color:0xd9a647,metalness:.68,roughness:.26,clearcoat:.3}));
 const threadMat=ownMaterial(new THREE.LineBasicMaterial({color:0x68916d,transparent:true,opacity:.58}));
 function mesh(geo,mat,parent=group,name=''){
  const m=new THREE.Mesh(ownGeometry(geo),mat);m.name=name;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 }
 const sphereGeo=ownGeometry(new THREE.SphereGeometry(1,28,20));
 function ellipsoid(parent,mat,position,scale,name=''){
  const m=new THREE.Mesh(sphereGeo,mat);m.position.set(...position);m.scale.set(...scale);m.name=name;m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 }
 function tube(parent,points,radius,mat,name='',segments=36){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve,segments,radius,8,false),mat,parent,name);
 }
 function noisySphere(rx,ry,rz,amplitude,segments=64,rings=40){
  const g=new THREE.SphereGeometry(1,segments,rings),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   const n=1+amplitude*(Math.sin(x*31+y*11)*Math.cos(z*27-y*17)+.45*Math.sin(x*57+z*23));
   p.setXYZ(i,x*rx*n,y*ry*n,z*rz*n);
  }
  g.computeVertexNormals();return g;
 }
 const torso=new THREE.Group();torso.name='TorsoRig';torso.position.y=.9;group.add(torso);
 const body=mesh(noisySphere(.69,.78,.56,.008),snow,torso,'SnowBody');body.position.set(0,.1,0);
 const belly=ellipsoid(torso,snow,[0,-.2,.03],[.66,.47,.54],'SnowBelly');
 ellipsoid(group,snow,[-.3,.14,.12],[.3,.17,.36],'LeftSnowFoot');
 ellipsoid(group,snow,[.3,.14,.12],[.3,.17,.36],'RightSnowFoot');
 const headPivot=new THREE.Group();headPivot.name='HeadLookRig';headPivot.position.set(0,1.15,.015);torso.add(headPivot);
 const head=mesh(noisySphere(.655,.635,.6,.007,72,48),snow,headPivot,'SnowHead');

 // Real raised snow grains on the silhouette retain tactile volume under orbiting light.
 const grainGeo=ownGeometry(new THREE.IcosahedronGeometry(1,0));
 const grainCount=700,grains=new THREE.InstancedMesh(grainGeo,snowSparkle,grainCount);grains.name='SnowCrystals';grains.castShadow=false;grains.receiveShadow=true;headPivot.add(grains);
 const dummy=new THREE.Object3D();
 for(let i=0;i<grainCount;i++){
  const y=random()*2-1,a=random()*Math.PI*2,r=Math.sqrt(1-y*y),x=r*Math.cos(a),z=r*Math.sin(a),s=.0035+random()*.005;
  dummy.position.set(x*.656,y*.636,z*.601);dummy.scale.set(s,s*(.7+random()*.7),s);dummy.rotation.set(random(),random(),random());dummy.updateMatrix();grains.setMatrixAt(i,dummy.matrix);
 }
 grains.instanceMatrix.needsUpdate=true;

 // Oversized cobalt frames are independent volumes, including temples and lens curvature.
 const glasses=new THREE.Group();glasses.name='CobaltGlasses';glasses.position.set(0,.105,.52);glasses.rotation.z=.035;headPivot.add(glasses);
 for(const side of [-1,1]){
  const eye=ellipsoid(glasses,eyeMat,[side*.312,-.015,.009],[.092,.1,.036],'EyeBehindLens');
  const rim=mesh(new THREE.TorusGeometry(.298,.039,12,56),blue,glasses,'RoundedGlassesRim');rim.position.set(side*.315,0,.03);rim.scale.y=1.015;
  const innerRim=mesh(new THREE.TorusGeometry(.267,.009,8,48),paleBlue,glasses,'LensEdge');innerRim.position.set(side*.315,0,.032);
  ellipsoid(glasses,lens,[side*.315,0,.035],[.274,.278,.055],'CurvedBlueLens');
  const highlight=ellipsoid(glasses,paleBlue,[side*.315-.085,.133,.085],[.056,.022,.005],'LensGlint');highlight.rotation.z=-.42;
  tube(glasses,[[side*.596,.035,.01],[side*.668,.025,-.09],[side*.658,.015,-.3],[side*.57,-.005,-.51]],.033,blue,'GlassesTemple',18);
 }
 tube(glasses,[[-.055,.03,.045],[0,.077,.064],[.055,.03,.045]],.028,blue,'GlassesBridge',12);
 const nose=mesh(new THREE.ConeGeometry(.115,.43,32,8),orange,headPivot,'CarrotNose');nose.rotation.x=Math.PI/2+.055;nose.rotation.z=-.045;nose.position.set(.007,-.055,.77);
 for(let i=0;i<4;i++){
  const r=.092-i*.016,z=.647+i*.065;
  const ring=mesh(new THREE.TorusGeometry(r,.0025,5,24),orange,headPivot,'CarrotRing');ring.position.set(.007,-.055,z);ring.scale.y=.94;
 }
 for(let i=0;i<7;i++){
  const a=-1.05+i*.35,x=Math.sin(a)*.305,y=-.19-Math.cos(a)*.15,z=Math.sqrt(Math.max(.02,.6*.6-(x/.655*.6)**2-(y/.635*.6)**2))+.012;
  ellipsoid(headPivot,blue,[x,y,z],[.033,.033,.031],'SmileBead');
 }

 // Bead scarf and small blue flowers keep the original holiday snowman identity.
 for(let i=0;i<17;i++){
  const a=i/17*Math.PI*2,x=Math.sin(a)*.452,z=Math.cos(a)*.373;
  ellipsoid(torso,i%4===0?paleBlue:blue,[x,.704,z],[.083,.08,.08],'ScarfBead');
 }
 for(const [x,y,z] of [[-.42,.61,.38],[.39,.62,.39]]){
  const f=new THREE.Group();f.position.set(x,y,z);f.rotation.y=x<0?-.3:.3;torso.add(f);
  for(let i=0;i<5;i++){const a=i/5*Math.PI*2;ellipsoid(f,paleBlue,[Math.sin(a)*.085,Math.cos(a)*.085,0],[.062,.065,.036],'BlueScarfPetal');}
  ellipsoid(f,blue,[0,0,.025],[.046,.046,.026],'BlueScarfFlowerCentre');
 }

 // The cloth follows both snow volumes. Tessellate before bending: a broad
 // flat triangle would otherwise cut through the belly between its vertices.
 function apronFront(x,y){
  const worldY=y+.9;
  const bodySection=1-(x/.69)**2-((worldY-1)/.78)**2;
  const bellySection=1-(x/.66)**2-((worldY-.7)/.47)**2;
  return Math.max(bodySection>0?.56*Math.sqrt(bodySection):0,
    bellySection>0?.03+.54*Math.sqrt(bellySection):0)+.032;
 }
 function apronSurface(shape,depth,mat,name){
  const flat=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.012,bevelThickness:.008,curveSegments:12});
  const src=flat.index?flat.toNonIndexed():flat,p=src.attributes.position,positions=[],uv=[];
  function split(a,b,c,level=0){
   const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a);
   if(Math.max(ab,bc,ca)>.0072&&level<11){
    if(ab>=bc&&ab>=ca){const m=a.clone().add(b).multiplyScalar(.5);split(a,m,c,level+1);split(m,b,c,level+1);}
    else if(bc>=ca){const m=b.clone().add(c).multiplyScalar(.5);split(a,b,m,level+1);split(a,m,c,level+1);}
    else{const m=c.clone().add(a).multiplyScalar(.5);split(a,b,m,level+1);split(m,b,c,level+1);}
   }else for(const v of[a,b,c]){positions.push(v.x,v.y,v.z+apronFront(v.x,v.y));uv.push(v.x+.5,v.y+.5);}
  }
  for(let i=0;i<p.count;i+=3)split(new THREE.Vector3().fromBufferAttribute(p,i),new THREE.Vector3().fromBufferAttribute(p,i+1),new THREE.Vector3().fromBufferAttribute(p,i+2));
  if(src!==flat)src.dispose();flat.dispose();
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();return mesh(geo,mat,torso,name);
 }
 const apronShape=new THREE.Shape();apronShape.moveTo(-.31,.69);apronShape.quadraticCurveTo(0,.62,.31,.69);apronShape.lineTo(.34,.38);apronShape.quadraticCurveTo(.44,.12,.51,-.31);apronShape.quadraticCurveTo(.51,-.4,.4,-.43);apronShape.quadraticCurveTo(0,-.49,-.4,-.43);apronShape.quadraticCurveTo(-.51,-.4,-.51,-.31);apronShape.quadraticCurveTo(-.44,.12,-.34,.38);apronShape.closePath();
 apronSurface(apronShape,.027,green,'CurvedClothApron');
 for(const side of [-1,1]){
  tube(torso,[[side*.27,.66,.36],[side*.33,.77,.13],[side*.36,.72,-.16],[side*.36,.4,-.39]],.045,green,'ApronShoulderStrap',22);
  ellipsoid(torso,brass,[side*.274,.563,.454],[.041,.041,.018],'ApronBrassButton');
 }
 const pocketShape=new THREE.Shape();pocketShape.moveTo(-.25,-.06);pocketShape.lineTo(.25,-.06);pocketShape.lineTo(.23,-.27);pocketShape.quadraticCurveTo(0,-.36,-.23,-.27);pocketShape.closePath();
 apronSurface(pocketShape,.055,pocketMat,'ApronPocket');
 const stitchPoints=[];
 for(let i=0;i<=30;i++){
  const x=-.245+i/30*.49,y=-.065,z=apronFront(x,y)+.064;stitchPoints.push(new THREE.Vector3(x,y,z));
 }
 const stitchGeometry=ownGeometry(new THREE.BufferGeometry().setFromPoints(stitchPoints));torso.add(new THREE.Line(stitchGeometry,threadMat));
 // Small geometric orange embroidery, modelled instead of a decal.
 const emblem=new THREE.Group();emblem.name='ApronEmblem';emblem.position.set(0,.275,.601);torso.add(emblem);
 ellipsoid(emblem,orange,[-.13,-.04,0],[.046,.046,.014],'EmblemDot');
 for(const [x,y] of [[-.015,.035],[.105,.075]]){const bar=mesh(new THREE.CapsuleGeometry(.03,.16,4,10),orange,emblem,'EmblemStroke');bar.position.set(x,y,.002);bar.rotation.z=.51;bar.scale.z=.45;}

 // The orange scarf has two curved pieces with a knot and stitched fold.
 tube(torso,[[-.35,.72,.28],[-.18,.64,.41],[.08,.64,.43],[.34,.72,.28]],.049,orangeFabric,'NeckerchiefBand',28);
 ellipsoid(torso,orangeFabric,[.09,.61,.452],[.095,.079,.053],'NeckerchiefKnot');
 function scarfTail(points,name){
  const shape=new THREE.Shape();shape.moveTo(...points[0]);points.slice(1).forEach(p=>shape.lineTo(...p));shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.027,bevelEnabled:true,bevelSize:.009,bevelThickness:.006,bevelSegments:2,curveSegments:4});
  const m=mesh(geo,orangeFabric,torso,name);m.position.z=.48;return m;
 }
 scarfTail([[.045,.59],[-.025,.42],[-.075,.29],[.045,.35],[.125,.55]],'NeckerchiefLeftTail');
 scarfTail([[.12,.59],[.25,.43],[.31,.38],[.24,.57],[.17,.64]],'NeckerchiefRightTail');

 const armRoot=new THREE.Group();armRoot.name='ArmIKRig';group.add(armRoot);
 function makeArm(side){
  const arm=new THREE.Group();arm.name=side<0?'WorkingArmRig':'SupportArmRig';armRoot.add(arm);
  const shoulder=ellipsoid(arm,brown,[0,0,0],[.195,.19,.19],'Shoulder');
  const upper=mesh(new THREE.CylinderGeometry(.132,.176,1,20,7),brown,arm,'UpperArm');
  const elbow=ellipsoid(arm,brownLight,[0,0,0],[.145,.147,.145],'Elbow');
  const lower=mesh(new THREE.CylinderGeometry(.114,.143,1,20,7),brown,arm,'Forearm');
  const wrist=ellipsoid(arm,brown,[0,0,0],[.117,.12,.117],'Wrist');
  const grip=new THREE.Group();grip.name=side<0?'SpatulaGrip':'SupportPalm';arm.add(grip);
  ellipsoid(grip,brownLight,[0,.034,-.045],[.132,.115,.155],'MittenPalm');
  ellipsoid(grip,brown,[-side*.1,-.018,.016],[.071,.079,.094],'MittenThumb');
  for(let i=0;i<3;i++)ellipsoid(grip,brownLight,[side*.055,-.065,.047-i*.055],[.082,.054,.04],'CurledMittenFinger');
  const cuff=mesh(new THREE.TorusGeometry(.104,.012,6,24),brownLight,grip,'MittenCuff');cuff.position.z=-.147;
  return{arm,shoulder,upper,elbow,lower,wrist,grip,shoulderPoint:new THREE.Vector3(),elbowPoint:new THREE.Vector3(),wristPoint:new THREE.Vector3(),gripPoint:new THREE.Vector3()};
 }
 const right=makeArm(-1),left=makeArm(1),yAxis=new THREE.Vector3(0,1,0);
 const toolTarget=new THREE.Vector3(-.12,1.16,1.26),toolRotation=new THREE.Quaternion();
 const handTarget=right.gripPoint,supportTarget=new THREE.Vector3(.69,1.08,.97),gripOffset=new THREE.Vector3(0,0,.13);
 const scratch={axis:new THREE.Vector3(),pole:new THREE.Vector3(),dir:new THREE.Vector3(),wristGoal:new THREE.Vector3(),offset:new THREE.Vector3(),mid:new THREE.Vector3()};
 function readVector(value,out){if(Array.isArray(value))return out.set(...value);if(value&&Number.isFinite(value.x)&&Number.isFinite(value.y)&&Number.isFinite(value.z))return out.copy(value);return out;}
 function setToolTarget(position,rotation){
  readVector(position,toolTarget);
  if(rotation){if(rotation.isQuaternion||Number.isFinite(rotation.w))toolRotation.copy(rotation).normalize();else if(Array.isArray(rotation)&&rotation.length===4)toolRotation.fromArray(rotation).normalize();else if(rotation.isEuler)toolRotation.setFromEuler(rotation);}
  return api;
 }
 function segment(mesh,a,b){scratch.dir.subVectors(b,a);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.scale.y=scratch.dir.length();mesh.quaternion.setFromUnitVectors(yAxis,scratch.dir.normalize());}
 function solveArm(arm,side,target,rotation,effort){
  const shoulder=arm.shoulderPoint.set(side*.565,.72,.13).applyMatrix4(torso.matrix);
  const offset=scratch.offset.copy(gripOffset).applyQuaternion(rotation);
  const wristGoal=scratch.wristGoal.copy(target).sub(offset);
  const direction=scratch.axis.subVectors(wristGoal,shoulder),distance=direction.length();direction.normalize();
  const upperLength=.76,lowerLength=.84,d=clamp(distance,.17,upperLength+lowerLength-.012);
  const along=(upperLength*upperLength-lowerLength*lowerLength+d*d)/(2*d);
  const height=Math.sqrt(Math.max(.0001,upperLength*upperLength-along*along));
  const pole=scratch.pole.set(side*(1+effort*.12),-.12,.17);pole.addScaledVector(direction,-pole.dot(direction)).normalize();
  arm.elbowPoint.copy(shoulder).addScaledVector(direction,along).addScaledVector(pole,height);
  arm.wristPoint.copy(shoulder).addScaledVector(direction,d);arm.gripPoint.copy(arm.wristPoint).add(offset);
  arm.shoulder.position.copy(shoulder);arm.elbow.position.copy(arm.elbowPoint);arm.wrist.position.copy(arm.wristPoint);
  segment(arm.upper,shoulder,arm.elbowPoint);segment(arm.lower,arm.elbowPoint,arm.wristPoint);
  arm.grip.position.copy(arm.gripPoint);arm.grip.quaternion.copy(rotation);
 }
 let previousTime=0;
 function update({time=0,target,rotation,phase='idle',effort=0,reduced=false}={}){
  if(target||rotation)setToolTarget(target,rotation);effort=clamp(effort,0,1);
  const dt=clamp(time-previousTime,1/120,.1);previousTime=time;
  const active=['scoop','hold','flip','flight','catch','serve','serving'].includes(phase);
  const ambient=reduced?0:Math.sin(time*1.35)*.008;
  torso.rotation.z=ambient+(active?clamp(-toolTarget.x*.024,-.025,.025):0);
  torso.rotation.x=active?clamp((toolTarget.z-.8)*.026,0,.03):0;
  torso.position.y=.9+(reduced?0:Math.sin(time*1.7)*.006);torso.updateMatrix();
  const yaw=clamp(Math.atan2(toolTarget.x,Math.max(.4,toolTarget.z))*.35,-.21,.21);
  const pitch=phase==='flight'?-effort*.1:active?.11:.025;
  const alpha=reduced?1:1-Math.exp(-dt*12);
  headPivot.rotation.y=THREE.MathUtils.lerp(headPivot.rotation.y,yaw,alpha);
  headPivot.rotation.x=THREE.MathUtils.lerp(headPivot.rotation.x,pitch,alpha);
  headPivot.rotation.z=reduced?0:Math.sin(time*.7)*.009+(phase==='catch'?.025:0);
  solveArm(right,-1,toolTarget,toolRotation,effort);
  supportTarget.set(.69+(phase==='flight'?effort*.11:0),1.08+(phase==='flight'?effort*.12:0),.97);
  solveArm(left,1,supportTarget,new THREE.Quaternion().setFromEuler(new THREE.Euler(-.1,-.2,0)),0);
  group.updateMatrixWorld(true);
  return handTarget;
 }
 function dispose(){for(const geometry of geometrySet)geometry.dispose();for(const material of materialSet)material.dispose();for(const texture of textures)texture.dispose();group.removeFromParent();}
 const api={group,head:headPivot,torso,rightGrip:right.grip,leftGrip:left.grip,handTarget,toolTarget,toolRotation,update,setToolTarget,dispose,rig:{right,left},dimensions:{height:2.7,bodyWidth:1.4,armReach:1.588}};
 update({time:0,reduced:true});return api;
}
