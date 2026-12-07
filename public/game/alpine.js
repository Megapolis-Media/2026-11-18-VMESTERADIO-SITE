import * as THREE from '../vendor/three/three.module.min.js';

// All silhouettes and ornaments here are made from geometry. Repeated props
// share their vertex buffers and a single opaque material on the GPU.
const TAU = Math.PI * 2;
const palette = {
  snow: '#f4fbfa', ice: '#c4e3e8', fir: '#235752', deep: '#173f40',
  pine: '#397369', mint: '#86a9a0', green: '#084f43', orange: '#f5753e',
  amber: '#ffd08a', cedar: '#ab6647', wood: '#754b39', steel: '#395862',
  metal: '#a8bdbe', ivory: '#fff2db'
};
const localMaterials = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.79, metalness: 0.035
});
const horizonMaterial = new THREE.MeshBasicMaterial({
  vertexColors: true, side: THREE.DoubleSide, fog: false, depthWrite: false, depthTest: false
});
const shapes = new Map();
const props = new Map();
const swatches = new Map();
const color = value => {
  if (value?.isColor) return value;
  if (!swatches.has(value)) swatches.set(value, new THREE.Color(value));
  return swatches.get(value);
};
function buffer(p, c, n) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  if (n) geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  geo.computeBoundingSphere();
  return geo;
}
function primitive(name, factory) {
  if (!shapes.has(name)) {
    const source = factory();
    shapes.set(name, source.index ? source.toNonIndexed() : source);
    if (source.index) source.dispose();
  }
  return shapes.get(name);
}
function builder() {
  const p = [], n = [], c = [];
  const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3();
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  function add(shape, position, size, rotation, tint) {
    const q = rotation?.isQuaternion ? rotation : new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rotation || [0,0,0])));
    matrix.compose(new THREE.Vector3(...position), q, new THREE.Vector3(...size));
    normalMatrix.getNormalMatrix(matrix);
    const pos = shape.attributes.position, nor = shape.attributes.normal;
    const shade = color(tint);
    for (let i=0; i<pos.count; i++) {
      v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
      w.fromBufferAttribute(nor,i).applyNormalMatrix(normalMatrix);
      p.push(v.x,v.y,v.z); n.push(w.x,w.y,w.z); c.push(shade.r,shade.g,shade.b);
    }
  }
  function box(pos, size, tint, rot) {
    add(primitive('box',()=>new THREE.BoxGeometry(1,1,1)),pos,size,rot,tint);
  }
  function tube(start,end,radius,tint,sides=8,tip=radius) {
    const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end);
    const d = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());
    const ratio = tip/radius;
    const shape=primitive('tube'+sides+':'+ratio,()=>new THREE.CylinderGeometry(ratio,1,1,sides));
    add(shape,a.lerp(b,0.5).toArray(),[radius,d.length(),radius],q,tint);
  }
  function tri(a,b,d,tint) {
    const norm = new THREE.Vector3(...b).sub(new THREE.Vector3(...a))
      .cross(new THREE.Vector3(...d).sub(new THREE.Vector3(...a))).normalize();
    const shade = color(tint);
    for(const s of [a,b,d]){p.push(...s);n.push(norm.x,norm.y,norm.z);c.push(shade.r,shade.g,shade.b);}
  }
  function geometry(){return buffer(p,c,n);}
  return {box,tube,tri,geometry};
}
function instance(name,build) {
  if (!props.has(name)) {
    const b = builder(); build(b); props.set(name,b.geometry());
  }
  const mesh = new THREE.Mesh(props.get(name),localMaterials);
  mesh.name = name;
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
function evergreen(b,variant) {
  const offset = variant*1.873;
  b.tube([0,0,0],[0.045,4.52,0],.18,palette.wood,7,.065);
  const levels = [[.68,1.48,2.52],[1.45,1.29,3.18],[2.24,1.03,3.86],[2.96,.79,4.37],[3.62,.49,4.87]];
  for(let l=0;l<levels.length;l++){
    const [y,rad,top] = levels[l], count=12, lower=[], rim=[], upper=[];
    for(let i=0;i<count;i++){
      const a=i*TAU/count + l*.39 + offset;
      const dip = i%2 ? .18 : -.08;
      const stretch = .91+.10*Math.sin(3*a+l)+.05*Math.cos(5*a);
      const r=rad*stretch*(i%2?.83:1);
      const yy=y+dip+.065*Math.sin(2*a+l);
      lower.push([r*Math.cos(a),yy,r*Math.sin(a)]);
      rim.push([r*.96*Math.cos(a),yy+.12+.06*Math.cos(a),r*.96*Math.sin(a)]);
      upper.push([r*.61*Math.cos(a)+.045,yy+(top-yy)*.48,r*.61*Math.sin(a)]);
    }
    const tip = [.04*Math.sin(l+offset),top,.04*Math.cos(l+offset)];
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      const dark = i%3===0 ? palette.fir : palette.deep;
      const green = i%3===0 ? palette.pine : palette.fir;
      b.tri([0,y+.32,0],lower[i],lower[j],dark);
      b.tri(lower[j],lower[i],rim[i],green); b.tri(lower[j],rim[i],rim[j],green);
      const snowy = Math.sin(i*1.9+l+offset) > -.6;
      b.tri(rim[j],rim[i],upper[i],snowy?palette.ice:green);
      b.tri(rim[j],upper[i],upper[j],snowy?palette.snow:palette.ice);
      b.tri(upper[j],upper[i],tip,palette.snow);
    }
  }
}
export function pine(variant=0) {
  const v = Math.abs(Math.trunc(Number(variant)||0))%3;
  return instance('alpine-pine-'+v,b=>evergreen(b,v));
}

export function chalet() {
  return instance('alpine-broadcast-chalet',b=>{
    const {box,tube,tri}=b;
    box([0,.17,0],[5.3,.34,4.05],palette.steel);
    box([0,1.32,0],[4.8,2.12,3.8],palette.cedar);
    for(let i=0;i<8;i++){
      const y=.43+i*.25;
      box([0,y,1.91],[4.72,.025,.055],palette.wood);
      box([-2.412,y,0],[.045,.025,3.75],palette.wood);
      box([ 2.412,y,0],[.045,.025,3.75],palette.wood);
    }
    for(const sign of [-1,1]){
      const z=1.902*sign;
      const pts=[[-2.4,2.35,z],[2.4,2.35,z],[0,3.91,z]];
      if(sign===1)tri(...pts,palette.cedar); else tri(pts[1],pts[0],pts[2],palette.cedar);
    }
    const pitch=Math.atan2(1.76,2.83);
    for(const side of [-1,1]){
      box([side*1.42,3.17,0],[3.42,.19,4.61],palette.deep,[0,0,-side*pitch]);
      box([side*1.42,3.30,0],[3.53,.22,4.72],palette.snow,[0,0,-side*pitch]);
      tube([side*2.83,2.49,-2.36],[side*2.83,2.49,2.36],.105,palette.ice,9);
    }
    box([1.37,3.66,-.91],[.47,1.48,.5],palette.cedar);
    box([1.37,4.4,-.91],[.65,.17,.69],palette.snow);
    box([-.05,.42,2.23],[4.95,.16,.68],palette.wood);
    box([-.05,.5,2.43],[4.98,.08,.28],palette.snow);
    box([0,1.22,1.962],[.91,1.67,.1],palette.wood);
    box([0,1.58,2.021],[.63,.65,.025],palette.green);

    box([.29,1.06,2.044],[.09,.1,.07],palette.amber);
    for(const x of [-1.52,1.52]){
      box([x,1.64,1.963],[1.28,1.02,.12],palette.ivory);
      box([x,1.64,2.032],[1.10,.83,.03],palette.amber);
      box([x,1.64,2.065],[.07,.90,.04],palette.wood);
      box([x,1.61,2.067],[1.14,.065,.04],palette.wood);
      box([x,1.12,2.062],[1.43,.10,.26],palette.snow);
      for(const wing of [-1,1])box([x+wing*.75,1.64,1.99],[.18,.88,.09],palette.green);
    }
    for(const z of [-1,1]){
      box([2.42,1.65,z],[.08,.82,.92],palette.ivory);
      box([2.47,1.65,z],[.035,.67,.77],palette.amber);
      box([2.50,1.65,z],[.035,.67,.06],palette.wood);
    }
    for(const x of [-2.26,2.26])box([x,1.43,2.37],[.12,1.83,.12],palette.wood);
    box([0,2.34,2.15],[5.05,.14,.72],palette.green);
    box([0,2.43,2.15],[5.10,.09,.78],palette.snow);
    tube([0,3.08,1.925],[0,3.08,2.005],.35,palette.ivory,16);
    tube([0,3.08,2.005],[0,3.08,2.045],.29,palette.green,16);

  });
}
function finishLetters(b,z,flip) {
  const strokes = {
    'Ф':[[.5,0,.5,1],[.18,.25,.82,.25],[.18,.78,.82,.78],[.12,.29,.12,.74],[.88,.29,.88,.74]],
    'И':[[.08,0,.08,1],[.08,0,.92,1],[.92,0,.92,1]],
    'Н':[[.08,0,.08,1],[.08,.49,.92,.49],[.92,0,.92,1]],
    'Ш':[[.08,0,.08,1],[.50,0,.50,1],[.92,0,.92,1],[.08,.02,.92,.02]]
  };
  [...'ФИНИШ'].forEach((letter,i)=>{
    const x=(i-2)*.86-.31;
    for(const [a,ay,d,dy] of strokes[letter])
      b.tube([flip*(x+a*.62),4.6+ay*.65,z],[flip*(x+d*.62),4.6+dy*.65,z],.05,palette.ivory,7);
  });
}
export function finishGate() {
  return instance('alpine-finish-gate',b=>{
    const {box,tube,tri}=b;
    for(const side of [-1,1]){
      const x=side*4.45;
      box([x,.11,0],[.96,.22,1.04],palette.snow);
      tube([x,.12,0],[x,5.55,0],.205,palette.green,12,.154);
      for(let i=0;i<5;i++)
        tube([x,.58+i*.78,0],[x,.79+i*.78,0],.215-i*.005,palette.ivory,12);
      tube([x,5.51,0],[x,5.98,0],.074,palette.orange,8);
      for(const sign of [-1,1]){
        const v=[[x,5.97,0],[x+side*.82,5.79,0],[x,5.6,0]];
        tri(v[0],v[sign===1?1:2],v[sign===1?2:1],palette.orange);
      }
    }
    box([0,4.93,0],[9.1,1.02,.34],palette.green);
    box([0,5.47,0],[9.19,.13,.43],palette.snow);
    for(const side of [-1,1]){
      for(let i=0;i<4;i++) for(let j=0;j<2;j++) if((i+j)%2===0)
        box([side*(2.84+i*.28),4.87+j*.28,0],[.28,.28,.36],palette.mint);
    }
    finishLetters(b,.209,1); finishLetters(b,-.209,-1);
  });
}
export function cableTower() {
  return instance('alpine-cable-station',b=>{
    const {box,tube}=b;
    box([0,.19,0],[1.55,.38,1.4],palette.ice);
    const base=[[-.58,.22,-.43],[.58,.22,-.43],[-.58,.22,.43],[.58,.22,.43]];
    const tops=base.map(([x,,z])=>[x*.56,6.6,z*.62]);
    base.forEach((v,i)=>tube(v,tops[i],.105,palette.steel,7,.078));
    for(let j=0;j<3;j++){
      const h1=.52+j*1.86,h2=h1+1.79;
      const x1=.58-.040*h1,x2=.58-.040*h2;
      for(const z of [-.34,.34]){
        tube([-x1,h1,z],[x2,h2,z],.044,palette.metal,6);
        tube([ x1,h1,z],[-x2,h2,z],.044,palette.metal,6);
      }
    }
    box([0,6.59,0],[.93,.36,.78],palette.green);
    box([0,6.87,0],[5.15,.23,.27],palette.steel);
    for(const x of [-2.24,2.24]){
      tube([0,5.61,0],[x,6.76,0],.077,palette.metal,8);
      tube([x,6.83,-.27],[x,6.83,.27],.205,palette.deep,10);
    }
    // A compact gondola beside the lattice identifies the lift even without a long cable.
    tube([2.23,6.78,0],[2.23,5.67,0],.055,palette.steel,7);
    box([2.23,5.61,0],[1.48,.22,1.18],palette.ice);
    box([2.23,5.17,0],[1.34,.67,1.04],'#557b83');
    box([2.23,4.73,0],[1.36,.40,1.07],palette.orange);
    for(const off of [-.52,0,.52])box([2.23+off,5.16,0],[.045,.70,1.06],palette.ivory);
    box([2.23,4.51,0],[1.15,.095,.87],palette.deep);
  });
}

const clamp = (x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
function seeded(seed) {
  let bits=seed>>>0;
  return ()=>{bits=(Math.imul(bits,1664525)+1013904223)>>>0;return bits/4294967296;};
}
function distanceOnRing(a,b){return Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));}
function ridgeGeometry(seed, farLayer) {
  const rand=seeded(seed), p=[], c=[];
  const samples=farLayer?200:240, steps=10, peaks=[];
  const count=farLayer?12:10;
  for(let i=0;i<count;i++){
    peaks.push({
      a:(i+.18+rand()*.63)*TAU/count,
      h:13+rand()*(farLayer?22:14), width:.11+rand()*.24,
      lean:(rand()-.5)*.24
    });
  }
  function shape(a,t) {
    // Radial ridges join real saddles. Moving their axes downhill yields
    // folded faces, glacier channels and asymmetrical shoulders.
    let relief=0,runnerUp=0, strongest=null;
    for(const peak of peaks){
      const u=distanceOnRing(a,peak.a+peak.lean*t);
      const h=peak.h/(1+Math.pow(u/peak.width,1.42)*2.1);
      if(h>relief){runnerUp=relief;relief=h;strongest=peak;}else if(h>runnerUp)runnerUp=h;
    }
    const ridge=relief+.22*runnerUp;
    const jag=(Math.sin(24*a+seed*.1+t*3)*.65+Math.sin(57*a-t*1.7)*.49+Math.sin(109*a+seed*.3+t)*.25);
    const crest= (farLayer?8.2:1.6)+ridge+jag;
    const shoulder=1-t;
    const radial=(farLayer?137:110) - t*(farLayer?17:24)
      +1.4*Math.sin(a*7+t)+3.6*Math.cos(11*a+t*3)*t
      +2*Math.sin(29*a+seed)*Math.sin(t*Math.PI);
    const h=-8+Math.pow(shoulder,1.12)*(crest+8)
      +Math.sin(t*Math.PI)*(.065*ridge*Math.sin(a*38+t*4)+jag*1.7);
    return {p:new THREE.Vector3(Math.sin(a)*radial,h,Math.cos(a)*radial),h,t,
      axis: distanceOnRing(a,strongest.a+strongest.lean*t)/strongest.width};
  }
  const ridge=[];
  for(let k=0;k<=steps;k++){
    const ring=[];
    for(let i=0;i<samples;i++){
      const a=i*TAU/samples+Math.sin(i*9.49+k*2.83)*.0042;
      ring.push(shape(a,k/steps));
    }
    ridge.push(ring);
  }
  const normalA=new THREE.Vector3(), normalB=new THREE.Vector3();
  const sun=new THREE.Vector3(-.72,.80,-.48).normalize();
  const rock=color(farLayer?'#9eb9ca':'#577988'), rockSun=color(farLayer?'#c2cfce':'#a2ac9f');
  const white=color(farLayer?'#f3f5ef':'#fff4db'), blue=color(farLayer?'#bed5e0':'#b0cbd8');
  const bottom=color(farLayer?'#d2dee0':'#afc6c6');
  const snowColor=new THREE.Color(), cragColor=new THREE.Color(), pixel=new THREE.Color();
  function face(a,b,d) {
    normalA.subVectors(b.p,a.p).cross(normalB.subVectors(d.p,a.p)).normalize();
    if(normalA.y<0)normalA.multiplyScalar(-1);
    const exposure=normalA.dot(sun), slope=normalA.y;
    const light=clamp(.24+exposure*.9);
    const averageHeight=(a.h+b.h+d.h)/3;
    const axis=(a.axis+b.axis+d.axis)/3;
    const snow=clamp((slope-.42)*2.4 + (averageHeight-6)*.024
      +.23*Math.cos(axis*13+averageHeight*.06)+(rand()-.5)*.10);
    cragColor.copy(rock).lerp(rockSun,light*.77);
    snowColor.copy(blue).lerp(white,light);
    pixel.copy(cragColor).lerp(snowColor,snow).lerp(bottom,clamp((7-averageHeight)*.037,0,.52));
    for(const point of [a.p,b.p,d.p]){
      p.push(point.x,point.y,point.z);c.push(pixel.r,pixel.g,pixel.b);
    }
  }
  for(let k=0;k<steps;k++){
    for(let i=0;i<samples;i++){
      const j=(i+1)%samples,a=ridge[k][i],b=ridge[k][j],d=ridge[k+1][i],e=ridge[k+1][j];
      if((i+k)%2){face(a,b,d);face(b,e,d);}else{face(a,b,e);face(a,e,d);}
    }
  }
  return buffer(p,c);
}
function woodedHills() {
  const p=[],c=[],rand=seeded(6236);
  function vertex(x,y,z,tint){p.push(x,y,z);c.push(tint.r,tint.g,tint.b);}
  function polar(a,y,r,tint){vertex(r*Math.sin(a),y,r*Math.cos(a),tint);}
  for(let layer=0;layer<2;layer++){
    const r=layer===0?78:70;
    const ridge=a=>(layer===0?-1.5:-4.7)+.9*Math.sin(a*4+.3)+1.4*Math.cos(a*2.0+1.6)+.52*Math.cos(9*a+1.2);
    const light=color(layer===0?'#99b6b5':'#769994'), dark=color(layer===0?'#b8cbd0':'#99b5b7');
    const samples=252;
    for(let i=0;i<samples;i++){
      const a=i*TAU/samples,b=(i+1)*TAU/samples;
      polar(a,ridge(a),r,light);polar(b,ridge(b),r,light);polar(b,-21,r,dark);
      polar(a,ridge(a),r,light);polar(b,-21,r,dark);polar(a,-21,r,dark);
    }
    for(let i=0;i<(layer===0?480:340);i++){
      const a=i*TAU/(layer===0?480:340)+rand()*.009;
      const h=.55+rand()*1.95, spread=(.12+h*.16)/r,y=ridge(a)-.22;
      const tone=new THREE.Color().copy(light).lerp(dark,rand()*.5);
      polar(a-spread,y,r-.06,tone);polar(a,y+h,r-.07,tone);polar(a+spread,y,r-.06,tone);
      polar(a-spread*.69,y+h*.32,r-.06,tone);polar(a,y+h*1.11,r-.07,tone);polar(a+spread*.69,y+h*.32,r-.06,tone);
    }
  }
  return buffer(p,c);
}
const skyVert = `
varying vec3 vDirection;
void main(){
  vDirection=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const skyFrag = `
varying vec3 vDirection;
uniform vec3 zenith;
uniform vec3 haze;
uniform vec3 undertone;
uniform vec3 sunColor;
uniform float time;
void main(){
  vec3 dir=normalize(vDirection);
  vec3 sun=normalize(vec3(-0.74,0.38,-0.51));
  float y=max(dir.y,0.);
  vec3 atmosphere=mix(haze,zenith,smoothstep(-.02,.92,y));
  atmosphere=mix(undertone,atmosphere,smoothstep(-.36,-.015,dir.y));
  float alignment=max(dot(dir,sun),0.);
  atmosphere=mix(atmosphere,sunColor,.30*pow(alignment,8.0));
  atmosphere+=sunColor*(.11*pow(alignment,48.)+.27*pow(alignment,360.));
  atmosphere=mix(atmosphere,sunColor,smoothstep(.99935,.99970,alignment)*.9);
  // Fine feathered cloud bands are continuous across the panorama seam.
  vec2 field=dir.xz/max(.17,y+.14);
  float drift=time*.0015;
  float wave=sin(field.x*2.8+field.y*.76+drift+sin(field.y*.73)*1.7);
  float feather=sin(field.x*8.7+field.y*2.1+sin(field.y*1.6)*2.3+drift)*.22;
  float cloud=smoothstep(.58,1.22,wave+feather)*smoothstep(.07,.28,y)*(1.-smoothstep(.39,.75,y));
  atmosphere=mix(atmosphere,mix(haze,vec3(1.),.29),cloud*.35);
  gl_FragColor=vec4(atmosphere,1.);
  #include <colorspace_fragment>
}`;
export function createBackdrop(scene) {
  const root=new THREE.Group();
  root.name='alpine-horizon';
  const skyMaterial=new THREE.ShaderMaterial({
    side:THREE.BackSide,depthTest:false,depthWrite:false, fog:false,
    uniforms:{
      zenith:{value:color('#6ca5bf')},haze:{value:color('#dce9e9')},
      undertone:{value:color('#a9cacf')},sunColor:{value:color('#fff4d9')},time:{value:0}
    },
    vertexShader:skyVert,fragmentShader:skyFrag
  });
  const sky=new THREE.Mesh(new THREE.SphereGeometry(160,28,16),skyMaterial);
  const far=new THREE.Mesh(ridgeGeometry(861,true),horizonMaterial);
  const near=new THREE.Mesh(ridgeGeometry(394,false),horizonMaterial);
  const woods=new THREE.Mesh(woodedHills(),horizonMaterial);
  [sky,far,near,woods].forEach((m,i)=>{
    m.renderOrder=-100+i;
    m.frustumCulled=false;
    root.add(m);
  });
  scene.add(root);
  return {
    update(camera,time=0) {
      camera.getWorldPosition(root.position);
      root.scale.setScalar(Math.min(1,camera.far/180));
      skyMaterial.uniforms.time.value=time;
    },
    dispose(){
      root.removeFromParent();
      for(const m of root.children)m.geometry.dispose();
      skyMaterial.dispose();
    }
  };
}
