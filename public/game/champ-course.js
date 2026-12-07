import * as T from '../vendor/three/three.module.min.js';

const C = {
  pine:'#075749', green:'#10735d', dark:'#123f3c', orange:'#f57639', hot:'#ff8549',
  red:'#c85032', white:'#fff4d8', frost:'#c7e4e6', metal:'#7d999d', steel:'#425c61',
  asphalt:'#315458', lamp:'#ffdfa2', bronze:'#b98c57', cedar:'#b97c51',
  larch:'#e2b27a', wood:'#87543c', endgrain:'#e2b786', snow:'#f6f7ee',
  turquoise:'#3c9299', glass:'#75abb5', paleglass:'#b7d6d1'
};
const matte = new T.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:.06,side:T.DoubleSide});
const glazing = new T.MeshStandardMaterial({vertexColors:true,roughness:.14,metalness:.18,
  transparent:true,opacity:.56,depthWrite:false,side:T.DoubleSide});
const stock = new Map(), swatch = new Map();
const color = c=>{if(!swatch.has(c))swatch.set(c,new T.Color(c));return swatch.get(c);};
const V=(a)=>new T.Vector3(...a);
const up=new T.Vector3(0,1,0);
function primitive(key,fn) {
  if(!stock.has(key)) stock.set(key,fn());
  return stock.get(key);
}
// Merge the static detail into a single draw for each material. Per-surface
// colours and actual raised letterforms survive the depth-buffer CPU renderer.
function kit() {
  const pos=[], nrm=[], col=[], ind=[];
  const vec=new T.Vector3(), other=new T.Vector3(), normalM=new T.Matrix3(), matrix=new T.Matrix4();
  function add(g,at,scale,rotation,tint) {
    const q=rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation||[0,0,0])));
    matrix.compose(V(at),q,V(scale));normalM.getNormalMatrix(matrix);
    const p=g.attributes.position,n=g.attributes.normal,c=color(tint),off=pos.length/3;
    for(let i=0;i<p.count;i++){
      vec.fromBufferAttribute(p,i).applyMatrix4(matrix);other.fromBufferAttribute(n,i).applyNormalMatrix(normalM);
      pos.push(vec.x,vec.y,vec.z);nrm.push(other.x,other.y,other.z);col.push(c.r,c.g,c.b);
    }
    const idx=g.index;
    for(let j=0;j<(idx?.count??p.count);j++)ind.push(off+(idx?idx.getX(j):j));
  }
  function box(x,y,z,w,h,d,c,rotation) {
    add(primitive('unit-box',()=>new T.BoxGeometry(1,1,1)),[x,y,z],[w,h,d],rotation,c);
  }
  function rod(a,b,r,c,segments=8,r2=r){
    const from=V(a),to=V(b),dir=to.clone().sub(from),len=dir.length();
    if(len<.00001)return;
    const q=new T.Quaternion().setFromUnitVectors(up,dir.multiplyScalar(1/len)), ratio=r2/r;
    const g=primitive('tube'+segments+':'+ratio,()=>new T.CylinderGeometry(ratio,1,1,segments));
    add(g,from.lerp(to,.5).toArray(),[r,len,r],q,c);
  }
  function timber(a,b,w,d,c) {
    const from=V(a),to=V(b),dir=to.clone().sub(from),len=dir.length();
    if(len<.00001)return;
    box(...from.lerp(to,.5).toArray(),w,len,d,c,new T.Quaternion().setFromUnitVectors(up,dir.multiplyScalar(1/len)));
  }
  function ball(x,y,z,rx,ry,rz,c){
    add(primitive('lens',()=>new T.SphereGeometry(1,10,6)),[x,y,z],[rx,ry,rz],null,c);
  }
  function face(points,c){
    const first=pos.length/3, a=V(points[0]);
    const norm=V(points[1]).sub(a).cross(V(points[2]).sub(a)).normalize();
    const shade=color(c);
    for(const p of points){pos.push(...p);nrm.push(norm.x,norm.y,norm.z);col.push(shade.r,shade.g,shade.b);}
    for(let i=1;i<points.length-1;i++)ind.push(first,first+i,first+i+1);
  }
  // Facing +Z. ShapeUtils triangulates the concave bite in the fry carton.
  function xy(loop,z,depth,front,edge=front,back=front){
    const v=loop.map(p=>new T.Vector2(...p));
    const triangles=T.ShapeUtils.triangulateShape(v,[]);
    for(const [a,b,c] of triangles){
      face([loop[a],loop[b],loop[c]].map(p=>[...p,z+depth/2]),front);
      face([loop[c],loop[b],loop[a]].map(p=>[...p,z-depth/2]),back);
    }
    for(let i=0;i<loop.length;i++){
      let a=loop[i],b=loop[(i+1)%loop.length];
      face([[...a,z-depth/2],[...b,z-depth/2],[...b,z+depth/2],[...a,z+depth/2]],edge);
    }
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));
    g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(ind);
    g.computeBoundingSphere();g.computeBoundingBox();return g;
  }
  return {box,rod,timber,ball,face,xy,finish};
}
const prototypes = new Map();
function makeMesh(key,build,mat=matte){
  if(!prototypes.has(key)){const b=kit();build(b);prototypes.set(key,b.finish());}
  const o=new T.Mesh(prototypes.get(key),mat);o.name=key;o.receiveShadow=true;o.castShadow=mat===matte;return o;
}

// Segment geometry at metre scale; no font, language support or texture atlas
// is needed to read the start and finish from either side of the arch.
const letters = {
  'С':[[.88,.96,.20,.96],[.20,.96,.05,.79],[.05,.79,.05,.20],[.05,.20,.22,.04],[.22,.04,.89,.04]],
  'Т':[[.02,.96,.98,.96],[.50,.95,.50,.04]],
  'А':[[.01,.04,.39,.96],[.39,.96,.58,.96],[.58,.96,.98,.04],[.18,.39,.80,.39]],
  'Р':[[.07,.04,.07,.96],[.07,.96,.68,.96],[.68,.96,.90,.80],[.90,.80,.90,.61],[.90,.61,.70,.47],[.70,.47,.07,.47]],
  'Ф':[[.5,.01,.5,.99],[.21,.23,.8,.23],[.21,.77,.8,.77],[.21,.77,.05,.62],[.05,.62,.05,.38],[.05,.38,.21,.23],[.8,.77,.95,.62],[.95,.62,.95,.38],[.95,.38,.8,.23]],
  'И':[[.07,.02,.07,.98],[.07,.04,.91,.96],[.92,.02,.92,.98]],
  'Н':[[.07,.02,.07,.98],[.08,.51,.92,.51],[.92,.02,.92,.98]],
  'Ш':[[.06,.02,.06,.98],[.5,.02,.5,.98],[.94,.02,.94,.98],[.06,.04,.94,.04]]
};
function lettering(b,text,x,y,z,h,flip=false) {
  const dir=flip?-1:1,w=.79*h,gap=.20*h,left=-((w+gap)*text.length-gap)*.5;
  [...text].forEach((letter,i)=>{
    const xo=left+i*(w+gap);
    for(const [a,b0,d,e] of letters[letter]){
      const x0=x+dir*(xo+a*w),x1=x+dir*(xo+d*w),y0=y+b0*h,y1=y+e*h;
      const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy),half=.066*h;
      const nx=-dy/len*half,ny=dx/len*half,ext=.035*h;
      const u=dx/len*ext,v=dy/len*ext;
      b.face([[x0-u+nx,y0-v+ny,z],[x0-u-nx,y0-v-ny,z],[x1+u-nx,y1+v-ny,z],[x1+u+nx,y1+v+ny,z]],C.white);
    }
  });
}
function trussPosts(b,side){
  const x=side*6.92;
  // The foot blocks define the narrowest cross section, at +/-6.25.
  b.box(x,.13,0,1.34,.26,1.34,C.asphalt);
  b.box(x,.30,0,1.10,.09,1.10,C.frost);
  for(const i of [-1,1])for(const j of [-1,1]){
    b.rod([x+i*.39,.3,j*.38],[x+i*.39,6.53,j*.38],.096,C.metal,10);
    b.ball(x+i*.49,.348,j*.49,.065,.028,.065,C.steel);
  }
  for(const z of [-.38,.38])for(let i=0;i<6;i++){
    const y=.43+i*.95,left=x+(i%2?.39:-.39),right=2*x-left;
    b.rod([left,y,z],[right,y+.95,z],.05,C.metal,6);
  }
  b.box(x,2.52,0,.72,3.98,.70,C.green);
  b.box(x,2.49,.373,.22,3.69,.06,C.pine);
  b.box(x,2.49,.412,.07,3.38,.028,C.white);
  b.box(x,2.49,-.373,.22,3.69,.06,C.pine);
  b.box(x,2.49,-.412,.07,3.38,.028,C.white);
  for(const sign of [-1,1]){
    b.box(x,1.08,sign*.40,.72,.22,.03,C.orange);
    b.box(x,3.95,sign*.40,.72,.12,.03,C.orange);
  }
  for(const sign of [-1,1]){
    b.box(x,4.9,sign*.40,.60,.66,.23,C.steel);
    b.box(x,4.91,sign*.531,.44,.49,.055,C.pine);
    b.ball(x,4.91,sign*.565,.16,.17,.052,C.lamp);
  }
  b.rod([x,6.5,0],[x,7.23,0],.07,C.steel,8);
  b.rod([x,7.23,0],[x,7.42,0],.11,C.orange,10);
}
export function raceArch(type='finish') {
  if(type!=='start'&&type!=='finish')throw new RangeError('raceArch expects start or finish');
  return makeMesh('course-arch-'+type,b=>{
    for(const side of [-1,1])trussPosts(b,side);
    const finish=type==='finish';
    for(const z of [-.38,.38])for(const y of [5.50,6.62])
      b.rod([-7.47,y,z],[7.47,y,z],.105,C.metal,10);
    for(let i=0;i<15;i++){
      const x=i-7.5;
      for(const z of [-.38,.38])b.rod([x,i%2?5.50:6.62,z],[x+1,i%2?6.62:5.50,z],.045,C.steel,6);
    }
    b.xy([[-7.44,5.63],[-6.93,5.38],[6.93,5.38],[7.44,5.63],[7.44,6.54],[7.18,6.76],[-7.18,6.76],[-7.44,6.54]],
      0,1.03,finish?C.pine:C.green,C.dark);
    b.box(0,6.78,0,14.44,.076,1.05,C.frost);
    for(const sign of [-1,1]){
      const dir=sign;
      b.box(0,5.52,sign*.526,13.43,.075,.05,C.orange);
      lettering(b,finish?'ФИНИШ':'СТАРТ',0,5.67,sign*.556,.91,sign<0);

      if(finish){
        for(let i=0;i<5;i++)for(let j=0;j<3;j++)
          if((i+j)%2===0)b.box(dir*(3.92+i*.31),5.78+j*.30,sign*.539,.305,.293,.036,C.frost);
      }else{
        for(let i=0;i<3;i++)b.box(dir*(4.08+i*.38),6.12,sign*.552,.19,.76,.04,
          i===0?C.orange:i===1?C.white:C.frost,[0,0,dir*-.39]);
      }
    }
  });
}
const rows = [{z:1.04,floor:.34},{z:.02,floor:.86},{z:-1,floor:1.38}];
export function grandstand(){
  const o=makeMesh('course-tribune',b=>{
    const w=8.16;
    for(let i=0;i<rows.length;i++){
      const {z,floor}=rows[i];
      b.box(0,floor-.13,z,w,.20,1.00,C.wood);
      for(let j=0;j<4;j++)b.box(0,floor-.028,z-.372+j*.249,w,.056,.243,
        (i+j)%2?C.larch:C.endgrain);
      b.box(0,floor-.071,z+.50,w,.06,.045,C.orange);
      for(const x of [-3.65,0,3.65]){
        b.box(x,(floor-.19)/2,z,.17,Math.max(.08,floor-.19),.25,C.wood);
      }
    }
    for(const x of [-3.89,3.89]){
      b.box(x,.105,-1.69,.48,.21,.50,C.frost);
      b.timber([x,.15,-1.69],[x,4.64,-1.69],.21,.24,C.cedar);
      b.timber([x,2.49,-1.69],[x,4.67,.54],.125,.145,C.larch);
      b.timber([x,1.63,-1.69],[x,2.67,-1.69],.07,.07,C.metal);
      for(const p of [[1.50,.33],[.48,.85],[-.54,1.37],[-1.60,1.39]]){
        b.rod([x,p[1],p[0]],[x,p[1]+.76,p[0]],.040,C.steel,7);
      }
      b.rod([x,1.12,1.50],[x,2.15,-.54],.056,C.steel,8);
      b.rod([x,2.15,-.54],[x,2.15,-1.6],.056,C.steel,8);
    }
    // Back-side cross braces stay below the eaves; the front is open.
    for(const x of [-1.32,1.32])b.box(x,2.37,-1.69,.17,4.70,.20,C.cedar);
    for(const x of [-2.60,0,2.60]){
      b.timber([x-1.11,1.47,-1.71],[x+1.11,3.77,-1.71],.10,.13,C.larch);
      b.timber([x+1.11,1.47,-1.72],[x-1.11,3.77,-1.72],.10,.13,C.larch);
    }
    b.box(0,2.13,-1.69,w,.10,.15,C.larch);
    const roofPitch=-.095;
    for(let i=0;i<10;i++){
      const x=-3.96+i*.88;
      b.box(x,4.68,0,.91,.13,4.53,i%2?C.green:C.pine,[roofPitch,0,0]);
      b.box(x,4.756,0,.88,.045,4.53,i%3===0?C.frost:C.snow,[roofPitch,0,0]);
    }
    for(const x of [-3.89,-1.32,1.32,3.89])
      b.box(x,4.50,0,.15,.21,4.35,C.larch,[roofPitch,0,0]);
    b.box(0,4.77,2.20,8.85,.22,.11,C.cedar);
    b.box(0,4.79,2.27,8.87,.06,.06,C.frost);
    b.box(0,4.38,-2.16,8.83,.15,.12,C.cedar);
    for(const x of [-3.26,-1.08,1.08,3.26]){
      b.rod([x,4.50,.80],[x,4.29,.80],.029,C.steel,6);
      b.rod([x,4.27,.80],[x,4.38,.80],.18,C.pine,10,.05);
      b.ball(x,4.25,.80,.14,.085,.14,C.lamp);
    }
    for(const x of [-3.23,3.23]){
      b.box(x,2.85,-1.50,.78,1.12,.08,C.green);

      b.box(x,2.37,-1.43,.72,.055,.03,C.orange);
    }
  });
  // Standing spectators take a foothold on these deck centres and face local +Z.
  o.userData.spectatorRows=rows.map(({z,floor})=>({z,y:floor,minX:-3.42,maxX:3.42}));
  return o;
}
const shell=[
  [-.96,-.63],[-.81,-.80],[.81,-.80],[.96,-.63],
  [.96,.63],[.81,.80],[-.81,.80],[-.96,.63]
];
function rim(b,y,s,xzColour,edge=y,scaleTop=s,c2=xzColour) {
  for(let i=0;i<shell.length;i++){
    const a=shell[i],d=shell[(i+1)%shell.length],shade=i%2?c2:xzColour;
    b.face([[a[0]*s,y,a[1]*s],[a[0]*scaleTop,edge,a[1]*scaleTop],
      [d[0]*scaleTop,edge,d[1]*scaleTop],[d[0]*s,y,d[1]*s]],shade);
  }
}
function cap(b,y,scale,tint,top=true){
  const ring=shell.map(([x,z])=>[x*scale,y,z*scale]);
  b.face(top?ring.reverse():ring,tint);
}
export function gondola() {
  const cabin=new T.Group();cabin.name='course-gondola';
  cabin.add(makeMesh('gondola-shell',b=>{
    cap(b,.04,.74,C.steel,false);
    rim(b,.04,.74,C.dark,.18,.89);
    rim(b,.18,.89,C.pine,.29,.98);
    rim(b,.29,.98,C.orange,.54,1.005,C.hot);
    rim(b,.54,1.005,C.green,.68,1.0,C.pine);
    rim(b,.68,1.0,C.steel,.705,.985);
    for(const i of [0,1,2,3,4,5,6,7]){
      const [x,z]=shell[i];b.rod([x*.974,.66,z*.974],[x*.87,1.55,z*.87],
        i%2?.037:.047,C.dark,7);
    }
    for(const s of [-1,1]){
      b.timber([0,.31,s*.805],[0,.66,s*.805],.021,.021,C.green);
      b.timber([0,.70,s*.785],[0,1.55,s*.70],.039,.032,C.steel);
      b.box(s*.35,.46,.802,.12,.028,.022,C.white);

      // The white enamel crest reads on a moving cabin even without transparency.
      b.rod([s*.955,.50,0],[s*.982,.50,0],.131,C.white,12);
      b.timber([s*.993,.43,-.057],[s*.993,.565,.016],.030,.025,C.pine);
    }
    for(const side of [-1,1]){
      b.box(0,.56,side*.44,1.51,.10,.32,C.cedar);
      b.box(0,.71,side*.57,1.46,.24,.055,C.wood);
    }
    rim(b,1.52,.88,C.green,1.61,.99);
    rim(b,1.61,.99,C.pine,1.72,.94);
    rim(b,1.72,.94,C.frost,1.79,.80);cap(b,1.79,.80,C.snow);
    b.box(0,1.815,0,.62,.06,.65,C.asphalt);
    b.timber([-.12,1.82,-.15],[-.11,2.52,-.30],.09,.11,C.steel);
    b.timber([.12,1.82,-.15],[.11,2.52,-.30],.09,.11,C.steel);
    b.timber([0,2.5,-.30],[0,2.76,.02],.14,.11,C.metal);
    b.timber([0,2.76,.02],[0,2.76,.39],.12,.10,C.steel);
    for(const zz of [0,.28])b.rod([-.14,2.74,zz],[.14,2.74,zz],.117,C.pine,12);
  }));
  cabin.add(makeMesh('gondola-glass',b=>{
    rim(b,.70,.977,C.glass,1.50,.879,C.turquoise);
    // Cold reflections are broad, deliberate and also visible in software.
    for(const side of [-1,1]){
      b.face([[side*.185,.81,side*.779],[side*.34,.81,side*.779],
        [side*.68,1.43,side*.719],[side*.56,1.43,side*.719]],C.paleglass);
      b.face([[side*.91,.95,-.20],[side*.91,.95,-.06],
        [side*.86,1.42,.19],[side*.86,1.42,.11]],C.paleglass);
    }
  },glazing));
  return cabin;
}
function packet(b,side){
  const x=side*7.29,dir=side;
  const shape=[[-.88,0],[.84,0],[1.14,4.27],[.77,4.36],[.48,4.17],[.17,4.05],[-.26,4.02],[-.64,4.14],[-1.10,4.46]];
  const points=shape.map(([xx,y])=>[x+xx*dir,y]);if(side<0)points.reverse();
  // Fries have baked golden edges on their own faces and slightly different
  // heights and lean; all fries remain outside the required clear opening.
  for(let i=0;i<6;i++){
    const localX=-.87+i*.31,y=4.83+[.05,.55,.12,.71,.39,.00][i],slope=(i-2.5)*.064;
    const foot=x+localX*dir,tip=foot+slope*dir;
    b.timber([foot,3.55,-.12],[tip,y,-.12],.25,.36,
      i%3===0?'#f7ae4b':i%3===1?'#e69b39':'#ffce67');
    b.timber([foot-.067*dir,3.55,.07],[tip-.067*dir,y-.05,.07],.056,.023,'#ffde88');
  }
  b.xy(points,0,.79,side===1?C.green:C.pine,C.dark);
  const fold=[[-.81,.23],[-.65,.23],[-.80,3.90],[-1.00,4.15]]
    .map(([xx,y])=>[x+xx*dir,y]);if(side<0)fold.reverse();
  for(const z of [-.412,.412]){
    b.xy(fold,z,.018,C.orange);

    b.box(x,.57,z,.99,.058,.027,C.hot);
  }
  b.box(x,.11,0,1.98,.22,1.36,C.dark);
}
export function mittGate(){
  return makeMesh('course-fries-bonus-gate',b=>{
    packet(b,-1);packet(b,1);
    // Lifted side spandrels trace the scalloped package lip while leaving the
    // driving surface completely open. The central skyline is a crown of fries.
    const outer=[[-7.40,4.05],[-6.58,4.36],[-5.65,5.04],[-4.67,5.48],
     [-3.25,5.75],[-1.7,5.86],[0,5.90],[1.7,5.86],[3.25,5.75],[4.67,5.48],
     [5.65,5.04],[6.58,4.36],[7.4,4.05]];
    for(let i=0;i<outer.length-1;i++){
      const [x1,y1]=outer[i],[x2,y2]=outer[i+1];
      const p=[[x1,y1-.10],[x2,y2-.10],[x2,y2+.47],[x1,y1+.47]];
      b.xy(p,0,.57,i%2?C.pine:C.green,C.dark);
      b.timber([x1,y1+.37,.306],[x2,y2+.37,.306],.065,.045,C.orange);
      b.timber([x1,y1+.37,-.306],[x2,y2+.37,-.306],.065,.045,C.orange);
      if(i%2===1)b.ball(x1,y1-.08,0,.113,.105,.15,C.lamp);
    }
    for(let i=0;i<7;i++){
      const x=(i-3)*.355,tilt=(i-3)*.22,top=6.75+[.1,.38,.27,.68,.44,.28,.09][i];
      const width=.24+.035*(i%2);
      b.timber([x,6.20,0],[x+tilt,top,0],width,.37,
        i%2?'#ffcd66':'#f1a844');
      b.timber([x-.056,6.25,.19],[x+tilt-.056,top-.04,.19],.06,.02,'#ffe19a');
    }
    for(const sign of [-1,1]){
      b.rod([0,6.05,sign*.285],[0,6.05,sign*.465],.58,C.orange,24);
      b.rod([0,6.05,sign*.467],[0,6.05,sign*.49],.50,C.pine,24);

    }
  });
}
function validate(value,name){
  if(typeof value!=='number'||!Number.isFinite(value)||value<=0)throw new RangeError(name+' must be a positive finite number');
}
export function rampMesh(length,width,rise,superJump=false){
  validate(length,'length');validate(width,'width');validate(rise,'rise');
  const o=makeMesh('course-ramp-'+[length,width,rise,Boolean(superJump)].join('-'),b=>{
    const half=width*.5,deck=(x,t)=>[x,rise*t,-length*t];
    const edge=(x,t)=>[x,0,-length*t];
    const deckQuad=(x1,t1,x2,t2,x3,t3,x4,t4,c)=>
      b.face([deck(x1,t1),deck(x2,t2),deck(x3,t3),deck(x4,t4)],c);
    // Build the markings into the actual planar deck mesh. There are no
    // horizontal billboards and no decal offset above the physical launch plane.
    const xs=[-1,-.90,-.86,-.65,0,.65,.86,.90,1].map(f=>f*half);
    const arrows=superJump?4:3;
    const lines=[[0,0,'deck']];
    for(let k=0;k<arrows;k++){
      const t=.18+k*(.67/(arrows-1));
      lines.push([t-.048,.069,'mark'],[t+.012,.069,'deck']);
    }
    lines.push([1,0,'end']);
    for(let s=0;s<xs.length-1;s++){
      const x1=xs[s],x2=xs[s+1],band=Math.abs((x1+x2)/width);
      const tiny=band>.86,edgeStripe=band>.85&&band<.90,inside=band<.66;
      const shape=x=>Math.max(0,1-Math.abs(x)/(half*.65));
      const shoulder=tiny?C.orange:'#aecfd1';
      for(let j=1;j<lines.length;j++){
        const [from,shift,kind]=lines[j-1],[to,shift2]=lines[j];
        const shade= edgeStripe?C.white:!inside?shoulder:kind==='mark'
          ?(superJump?C.orange:C.green):(s===3?'#dceae6':'#e2efe9');
        deckQuad(x1,from+shape(x1)*shift,x2,from+shape(x2)*shift,
          x2,to+shape(x2)*shift2,x1,to+shape(x1)*shift2,shade);
      }
    }
    // Sidewall panels are subdivided on the same ramp slope. The glacis lip
    // has real depth from z=-length to the ground plane.
    for(const sign of [-1,1]){
      const x=sign*half,steps=Math.max(3,Math.min(11,Math.ceil(length/1.45)));
      for(let k=0;k<steps;k++){
        const a=k/steps,d=(k+1)/steps;
        const upper=t=>[x,rise*t*.82,-length*t];
        const top= [deck(x,a),deck(x,d),upper(d),upper(a)];
        const side=[upper(a),upper(d),edge(x,d),edge(x,a)];
        const paint=k%2?C.green:C.pine;
        b.face(sign>0?top.reverse():top,k%2?C.orange:C.hot);
        if(k===0)b.face(sign>0?[edge(x,d),upper(d),upper(a)]:[upper(a),upper(d),edge(x,d)],paint);
        else b.face(sign>0?side.reverse():side,paint);
      }
    }
    const a=edge(-half,1),d=edge(half,1),e=deck(half,1),f=deck(-half,1);
    b.face([d,a,f,e],C.dark);
    b.face([edge(-half,0),edge(-half,1),edge(half,1),edge(half,0)],C.asphalt);
  });
  o.userData.ramp={length,width,rise,superJump:Boolean(superJump)};
  return o;
}
