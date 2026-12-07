import * as T from './vendor/three/three.module.min.js';

/** Original small-scale holiday props. No browser APIs, image planes or ambient lights.
 * Coordinates follow chef-kitchen: +Z faces the player, grill y=1.05.
 * Radio decoration is driven only by the actual media playing signal.
 */
export function createChefAtmosphere({ kitchen } = {}) {
  const group = new T.Group(); group.name = 'kitchen-holiday-craft';
  const radioGroup = new T.Group(); radioGroup.name = 'radio-playing-details';
  const geometries = new Set(), materials = new Set(), buckets = new Map();
  const geo = g => (geometries.add(g), g);
  const mat = (color, roughness = .6, metalness = 0, extra = {}) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    materials.add(m); return m;
  };
  const pine = mat(0x144b35, .9), pineTip = mat(0x357951, .84), dark = mat(0x122c25, .6);
  const orange = mat(0xe65f13, .38), gold = mat(0xc89142, .37, .45), blue = mat(0x244ab0, .48);
  const red = mat(0xa73529, .5), cream = mat(0xe4d5b9, .88), frost = mat(0xd0e3e1, .95);
  const wood = mat(0x8e552c, .86), steel = mat(0x989d99, .32, .75), pepper = mat(0x30271f, .8);
  const warm = mat(0xe8a641, .3, 0, { emissive: 0xffb03f, emissiveIntensity: .65 });
  const cold = mat(0x658acd, .35, 0, { emissive: 0x487bc2, emissiveIntensity: .3 });
  const radioAmber = mat(0x6a461c, .4, 0, { emissive: 0xffa628, emissiveIntensity: 0 });
  const radioGreen = mat(0x385d3e, .4, 0, { emissive: 0x5dcd79, emissiveIntensity: 0 });
  const boxGeo = geo(new T.BoxGeometry(1,1,1));
  const sphereGeo = geo(new T.SphereGeometry(1,10,6));
  const cylinderGeo = geo(new T.CylinderGeometry(1,1,1,10));
  const coneGeo = geo(new T.ConeGeometry(1,1,5));
  const axis = new T.Vector3(0,1,0), temp = new T.Object3D(), p = new T.Vector3(), n = new T.Vector3();
  function staticMesh(g,m,pos,scale=[1,1,1],rot=[0,0,0],quaternion) {
    temp.position.set(...pos);temp.scale.set(...scale);temp.rotation.set(...rot);
    if(quaternion)temp.quaternion.copy(quaternion);temp.updateMatrix();
    const nm = new T.Matrix3().getNormalMatrix(temp.matrix);
    let b = buckets.get(m);if(!b){b={p:[],n:[]};buckets.set(m,b);}
    const count=g.index?g.index.count:g.attributes.position.count;
    for(let i=0;i<count;i++){
      const j=g.index?g.index.getX(i):i;
      p.fromBufferAttribute(g.attributes.position,j).applyMatrix4(temp.matrix);
      n.fromBufferAttribute(g.attributes.normal,j).applyNormalMatrix(nm);
      b.p.push(p.x,p.y,p.z);b.n.push(n.x,n.y,n.z);
    }
  }
  const box=(m,x,y,z,w,h,d,rot)=>staticMesh(boxGeo,m,[x,y,z],[w,h,d],rot);
  const ball=(m,x,y,z,r,sy=1,sz=1)=>staticMesh(sphereGeo,m,[x,y,z],[r,r*sy,r*sz]);
  function rod(a,b,r,m){
    const av=new T.Vector3(...a),bv=new T.Vector3(...b),dir=bv.clone().sub(av);
    staticMesh(cylinderGeo,m,av.add(bv).multiplyScalar(.5).toArray(),[r,dir.length(),r],undefined,new T.Quaternion().setFromUnitVectors(axis,dir.normalize()));
  }
  function starGeometry(radius,depth){
    const shape=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,r=i%2?radius*.46:radius;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?shape.lineTo(x,y):shape.moveTo(x,y);}shape.closePath();
    const g=geo(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,bevelThickness:.006,bevelSize:.006,steps:1}));g.translate(0,0,-depth/2);return g;
  }
  const star=starGeometry(.105,.026);
  // Two extra fine wires frame the scene; nothing enters the catching corridor.
  const bulbs=[];
  function string(points,count,drop=0){
    const c=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    staticMesh(geo(new T.TubeGeometry(c,48,.009,5,false)),dark,[0,0,0]);
    for(let i=0;i<count;i++){
      const q=c.getPoint((i+.5)/count),len=drop?drop*(.55+(i%3)*.2):.035;
      rod(q.toArray(),[q.x,q.y-len,q.z],.008,dark);
      staticMesh(cylinderGeo,gold,[q.x,q.y-len-.014,q.z],[.024,.035,.024]);
      bulbs.push({p:new T.Vector3(q.x,q.y-len-.061,q.z),phase:i*1.7,color:i%6===4?1:0});
    }
  }
  string([[-3.13,3.54,-1.77],[-1.55,3.28,-1.76],[0,3.52,-1.76],[1.6,3.25,-1.76],[3.14,3.53,-1.77]],28);
  string([[-1.48,.78,2.335],[-.75,.71,2.345],[0,.76,2.345],[.75,.71,2.345],[1.48,.78,2.335]],15,.045);
  // Window hanging stars use dimensional enamel fronts with a brass edge.
  for(const [x,y,s] of [[1.38,2.98,.73],[2.65,2.32,.91]]){
    rod([x,3.45,-1.805],[x,y+.09,-1.805],.007,gold);
    staticMesh(star,gold,[x,y,-1.82],[s*1.13,s*1.13,1.2]);
    staticMesh(star,warm,[x,y,-1.796],[s,s,.6]);
  }
  // Pine wreath on the left return wall. Every needle is a small tapered solid.
  const wreathCenter=new T.Vector3(-3.245,2.62,-.51),wreathRadius=.32;
  staticMesh(geo(new T.TorusGeometry(wreathRadius,.048,7,30)),pine,wreathCenter.toArray(),[1,1,1],[0,Math.PI/2,0]);
  for(let i=0;i<82;i++){
    const a=i/82*Math.PI*2,c=Math.cos(a),s=Math.sin(a),j=i%3;
    const start=[-3.2+.013*(j%2),2.62+c*wreathRadius,-.51+s*wreathRadius];
    const end=[start[0]+.022, start[1]+.085*c+.053*s*(j-1),start[2]+.085*s-.053*c*(j-1)];
    const v=new T.Vector3(...end).sub(new T.Vector3(...start));
    staticMesh(coneGeo,i%3?pine:pineTip,new T.Vector3(...start).add(new T.Vector3(...end)).multiplyScalar(.5).toArray(),[.017,v.length(),.017],undefined,new T.Quaternion().setFromUnitVectors(axis,v.normalize()));
    if(i%10===0)ball(i%20?gold:red,start[0]+.043,start[1],start[2],.034);
  }
  // Bow, looped ribbon and two tails, turned to face into the kitchen.
  for(const z of [-.61,-.41])staticMesh(geo(new T.TorusGeometry(.065,.017,5,12)),orange,[-3.16,2.31,z],[1,.65,1],[0,Math.PI/2,0]);
  ball(gold,-3.15,2.31,-.51,.036);
  box(orange,-3.15,2.19,-.56,.022,.19,.055,[.2,0,0]);box(orange,-3.15,2.19,-.46,.022,.19,.055,[-.2,0,0]);
  // Frost is sparse raised crystalline geometry at corners; the night view stays open.
  for(const [cx,cy,sx,sy] of [[1.19,1.78,1,1],[2.81,1.78,-1,1],[1.19,3.38,1,-1],[2.81,3.38,-1,-1]]){
    for(let i=0;i<5;i++){
      const x=cx+sx*i*.055,y=cy+sy*(.05+(i%2)*.027);
      const a=[x,y,-1.928],b=[x+sx*.045,y+sy*(.12-i*.011),-1.926];rod(a,b,.006,frost);
      for(const f of [.35,.66]){const xx=a[0]+(b[0]-a[0])*f,yy=a[1]+(b[1]-a[1])*f;rod([xx,yy,-1.925],[xx+sx*.036,yy+sy*.022,-1.925],.004,frost);rod([xx,yy,-1.925],[xx-sx*.022,yy+sy*.03,-1.925],.004,frost);}
    }
  }
  for(let i=0;i<14;i++)ball(frost,1.19+i*.122,1.76+.012*Math.sin(i),-1.925,.063,.34,.6);
  // Gift boxes on the far left counter, below the wreath.
  function present(x,y,z,w,h,d,m){
    box(m,x,y+h/2,z,w,h,d);box(m,x,y+h+.012,z,w+.025,.045,d+.025);
    box(gold,x,y+h/2+.028,z,w*.14,h+.065,d+.034);box(gold,x,y+h+.04,z,w+.035,.012,d*.15);
    for(const s of [-1,1])staticMesh(geo(new T.TorusGeometry(w*.14,.013,5,12)),gold,[x+s*w*.11,y+h+.065,z],[1,.5,.75],[Math.PI/2,0,s*.3]);
  }
  present(-2.87,.95,-.81,.32,.25,.3,red);present(-2.58,.95,-1.27,.28,.19,.25,blue);
  // Folded cloth napkins: staggered sheets, stitched edge, brass napkin ring.
  for(let i=0;i<4;i++)box(cream,2.78,1.035+i*.017,1.53,.22,.014,.31,[0,.09,0]);
  for(let i=0;i<7;i++)box(orange,2.68+i*.027,1.099,1.67,.011,.003,.008);
  staticMesh(geo(new T.TorusGeometry(.052,.009,6,14)),gold,[2.78,1.11,1.52],[1,1,1.8],[0,0,Math.PI/2]);
  // Salt and pepper mills sit behind the ingredient trays, outside the hotplate.
  for(const [x,m] of [[-2.85,cream],[-2.65,wood]]){
    staticMesh(cylinderGeo,m,[x,1.055,-.02],[.052,.19,.052]);
    ball(m,x,1.17,-.02,.067,.78,1);staticMesh(cylinderGeo,steel,[x,1.225,-.02],[.032,.015,.032]);
    for(let i=0;i<3;i++)ball(pepper,x+(i-1)*.014,1.235,-.013,.0035);
    staticMesh(geo(new T.TorusGeometry(.054,.006,5,12)),gold,[x,1.01,-.02],[1,1,1],[Math.PI/2,0,0]);
  }
  // Cutting-board grain and edge joinery. Grill surface deliberately remains clear.
  for(let i=0;i<8;i++)box(wood,2.1,1.077, .755+i*.019,.7-(i%3)*.04,.0025,.002);
  for(const x of [1.71,2.49])for(const z of [.77,1.43])ball(wood,x,1.078,z,.009,.12,1);
  // A tiny stack of branded cup lids and a spoon on the back prep surface.
  for(let i=0;i<3;i++)staticMesh(cylinderGeo,cream,[1.22, .97+i*.018,-1.05],[.075,.012,.075]);
  rod([1.37,.958,-1.2],[1.37,.958,-.98],.009,steel);ball(steel,1.37,.961,-.94,.035,.13,1.4);

  function mergeBuckets(parent,namePrefix){
    for(const [m,b]of buckets){const g=geo(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.computeBoundingSphere();const mesh=new T.Mesh(g,m);mesh.name=namePrefix+parent.children.length;mesh.castShadow=m!==warm&&m!==cold;mesh.receiveShadow=true;parent.add(mesh);}buckets.clear();
  }
  mergeBuckets(group,'holiday-detail-batch-');
  const fairy=new T.InstancedMesh(sphereGeo,warm,bulbs.length);fairy.name='amber-and-cobalt-fairy-lights';fairy.castShadow=false;group.add(fairy);
  for(let i=0;i<bulbs.length;i++){temp.position.copy(bulbs[i].p);temp.scale.set(.029,.044,.029);temp.rotation.set(0,0,0);temp.updateMatrix();fairy.setMatrixAt(i,temp.matrix);fairy.setColorAt(i,new T.Color(bulbs[i].color?0x87a5f2:0xffe6a1));}
  fairy.instanceMatrix.needsUpdate=true;
  // Radio front: precision jewellery-scale trim, inset tuner, VU bars, power LED.
  box(dark,.018,.219,.177,.39,.067,.022);box(gold,.018,.219,.181,.41,.083,.01);
  box(dark,.018,.219,.19,.38,.056,.014);
  for(let i=0;i<10;i++)box(cream,-.142+i*.032,.231,.2,.004,i%3?.009:.017,.003);
  box(orange,.053,.219,.203,.007,.046,.006);
  box(dark,-.05,-.239,.172,.34,.058,.018);
  mergeBuckets(radioGroup,'radio-detail-batch-');
  const display=new T.Mesh(boxGeo,radioAmber);display.position.set(.018,.213,.199);display.scale.set(.357,.012,.003);display.name='amber-tuning-display';radioGroup.add(display);
  const speakerRing=new T.Mesh(geo(new T.TorusGeometry(.211,.006,6,36)),radioAmber);speakerRing.position.set(-.08,-.015,.247);speakerRing.name='lit-speaker-ring';radioGroup.add(speakerRing);
  const led=new T.Mesh(sphereGeo,radioGreen);led.position.set(.29,.225,.178);led.scale.setScalar(.018);led.name='radio-power-led';radioGroup.add(led);
  const vu=new T.InstancedMesh(boxGeo,radioAmber,7);vu.name='seven-decorative-vu-bars';radioGroup.add(vu);
  const localLight=new T.PointLight(0xff9f3c,0,.7,2);localLight.position.set(-.08,.04,.35);localLight.castShadow=false;radioGroup.add(localLight);
  if(kitchen?.radio)kitchen.radio.add(radioGroup);else{radioGroup.position.set(-2.19,2.455,-1.79);radioGroup.rotation.y=.08;group.add(radioGroup);}
  // Translucent moving volume at the rear corners of the grill; no flat smoke cards.
  const steamMat=mat(0xcad3ca,1,0,{transparent:true,opacity:.055,depthWrite:false});
  const steam=new T.InstancedMesh(sphereGeo,steamMat,12);steam.name='rear-grill-steam-volumes';steam.frustumCulled=false;steam.castShadow=false;steam.renderOrder=2;group.add(steam);
  const steamAnchors=[[-1.34,.48],[1.34,.48]];
  let disposed=false;
  function update({time=0,reduced=false,radioPlaying=false,playing=false,catchKick=0}={}){
    if(disposed)return;
    const t=Number.isFinite(time)?time:0;
    warm.emissiveIntensity=reduced?.6:.59+.06*Math.sin(t*.8);
    radioAmber.color.setHex(radioPlaying?0xe0a14d:0x574529);radioAmber.emissiveIntensity=radioPlaying?(reduced?.65:.65+.12*Math.sin(t*7)):0;
    radioGreen.color.setHex(radioPlaying?0x8bc985:0x36513a);radioGreen.emissiveIntensity=radioPlaying?.7:0;
    localLight.intensity=radioPlaying?.075:0;
    for(let i=0;i<7;i++){
      const h=radioPlaying?(reduced?.018+(i%3)*.005:.011+.029*(.5+.5*Math.sin(t*(5.2+i*.71)+i*1.8))):.007;
      temp.position.set(-.19+i*.046,-.258+h*.5,.185);temp.rotation.set(0,0,0);temp.scale.set(.027,h,.006);temp.updateMatrix();vu.setMatrixAt(i,temp.matrix);
    }vu.instanceMatrix.needsUpdate=true;
    const pulse=radioPlaying&&!reduced?1+.012*Math.sin(t*7):1;speakerRing.scale.setScalar(pulse);
    for(let i=0;i<12;i++){
      const side=i%2,phase=reduced?(i/12):((t*(playing?.2:.12)+i*.173)%1),a=steamAnchors[side];
      const r=.027+.055*phase;
      temp.position.set(a[0]+(reduced?0:Math.sin(t*1.6+i)*.032)*phase,1.09+phase*.47,a[1]+.045*phase);
      temp.scale.set(r*(.8+Math.sin(i)*.15),r*(1.9+phase),r*.85);temp.rotation.set(0,0,0);temp.updateMatrix();steam.setMatrixAt(i,temp.matrix);
    }steam.instanceMatrix.needsUpdate=true;steam.visible=!reduced;
  }
  update();
  let triangles=0,drawCalls=0;
  for(const root of [group,...(radioGroup.parent!==group?[radioGroup]:[])])root.traverse(o=>{if(o.isMesh){drawCalls++;triangles+=(o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});
  const stats={drawCalls,triangles,bulbs:bulbs.length,vuBars:7,steamVolumes:12,localLights:1};
  function dispose(){if(disposed)return;disposed=true;radioGroup.removeFromParent();group.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}
  return {group,update,dispose,stats};
}
