import * as THREE from '../vendor/three/three.module.min.js';

// Branched spruce and snow-covered granite for the close camera. Geometry is
// indexed once per variant and reused by every instance.
const TAU=Math.PI*2;
const barkMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:0});
const cache=new Map();
const colors=new Map();
const rgb=s=>{if(!colors.has(s))colors.set(s,new THREE.Color(s));return colors.get(s);};
const mix=(a,b,t)=>rgb(a).clone().lerp(rgb(b),Math.max(0,Math.min(1,t)));
function random(seed){
 let x=seed>>>0;
 return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
}
function batch(){
 const p=[],col=[],idx=[];
 function v(x,y,z,c){const i=p.length/3;p.push(x,y,z);col.push(c.r,c.g,c.b);return i;}
 function face(a,b,c){idx.push(a,b,c);}
 function quad(a,b,c,d){face(a,b,d);face(b,c,d);}
 function done(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(idx);
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
 return {v,face,quad,done};
}
function asset(key,build){
 if(!cache.has(key))cache.set(key,build());
 const mesh=new THREE.Mesh(cache.get(key),barkMat);
 mesh.name=key;mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}
// t runs outwards along the bough. q is the lateral distance in metres.
function branchFrame(angle,len,y,lean,bend,baseX=0,baseZ=0){
 const dx=Math.cos(angle),dz=Math.sin(angle);
 return function(t,q,h){
  const dist=t*len,side=q+bend*Math.sin(t*Math.PI)*len;
  const arch=Math.sin(Math.PI*t)*len*.12 - Math.pow(Math.max(0,t),1.5)*len*lean;
  return [baseX+dx*dist-dz*side, Math.max(.008,y+arch+h), baseZ+dz*dist+dx*side];
 };
}
// A broken edge and individually forked tips keep the uncapped boughs readable
// against the bright mountain sky, including at the scale of a distant island.
function firBough(g,point,width,len,random01,tone) {
 const base='#204438',tip='#71917b';
 const rows=[.03,.24,.42,.64,.82,1.08],rings=[];
 const tints=rows.map((t,i)=>mix(base,tip,.05+t*.56+tone+random01()*.045));
 for(let k=0;k<rows.length;k++){
  const t=rows[k], swell=Math.sin(Math.PI*Math.min(1,t/1.09))**.61;
  const wide=width*swell*(k===0?.34:k===rows.length-1?.03:k%2?.97:.68);
  const a=point(t,-wide,-wide*.34),b=point(t,0,.018+swell*.038),
    c=point(t,wide,-wide*.35),d=point(t,0,-wide*.53-.027);
  rings.push([g.v(...a,tints[k]),g.v(...b,mix(base,tip,.34+tone+t*.29)),
   g.v(...c,tints[k]),g.v(...d,mix('#173a31','#456650',.06+t*.41))]);
 }
 for(let k=1;k<rings.length;k++)for(let j=0;j<4;j++){
  const a=rings[k-1],b=rings[k],m=(j+1)%4;g.quad(a[j],a[m],b[m],b[j]);
 }
 // Paired drooping branchlets point diagonally away from the stem.
 for(const side of [-1,1]){
  for(let i=0;i<2;i++){
   const t=.31+i*.36+random01()*.055;
   const span=width*(1.16-i*.17)*(.84+random01()*.22);
   const v1=g.v(...point(t-.065,side*width*.16,-.02),mix(base,tip,.18+tone));
   const v2=g.v(...point(t+.1,side*span*.62,-span*.34),mix(base,tip,.36+tone));
   const v3=g.v(...point(t+.36,side*span,-span*(.57+random01()*.38)),mix(base,tip,.47+tone));
   const v4=g.v(...point(t+.20,side*span*.24,-span*.34),mix(base,tip,.2+tone));
   const v5=g.v(...point(t+.18,side*span*.52,-span*.52),mix(base,tip,.08));
   if(side===1){g.face(v1,v2,v3);g.face(v1,v3,v4);g.face(v3,v2,v5);}
   else{g.face(v1,v3,v2);g.face(v1,v4,v3);g.face(v3,v5,v2);}
  }
 }
}
// A soft, elongated pillow whose centre follows the branch. All sides are
// closed, with blue light underneath, a slightly creamy upper rim and organic
// variation in section width. It never forms a tree-sized conical surface.
function snowPillow(g,point,width,height,start,end,side,random01,small=false){
 const sides=small?5:6,steps=small?3:4;
 const rings=[],phase=random01()*TAU;
 for(let k=0;k<=steps;k++){
  const v=k/steps,t=start+(end-start)*v;
  const bulk=Math.max(.035,Math.sin(v*Math.PI)**.62);
  const rim=width*bulk*(1+.09*Math.sin(phase+v*5.7));
  const top=height*bulk*(1+.19*Math.sin(phase*.56+v*4.4));
  const ring=[];
  for(let j=0;j<sides;j++){
   const a=j*TAU/sides+Math.PI*.072;
   const unit=Math.sin(a),q=side+rim*Math.cos(a);
   const h=top*(unit>0?unit:unit*.55)+height*.20;
   const cool=Math.max(0,Math.min(1,.4+unit*.55+(1-v)*.05+.05*Math.sin(phase+j*2.7)));
   ring.push(g.v(...point(t,q,h),mix('#8dafb8','#f9fbef',cool)));
  }
  rings.push(ring);
 }
 for(let i=1;i<rings.length;i++)for(let j=0;j<sides;j++){
  const k=(j+1)%sides,a=rings[i-1],b=rings[i];g.quad(a[j],b[j],b[k],a[k]);
 }
 for(let j=1;j<sides-1;j++){
  g.face(rings[0][0],rings[0][j],rings[0][j+1]);
  g.face(rings[steps][0],rings[steps][j+1],rings[steps][j]);
 }
}
function trunk(g,h,dx,dz,random01){
 const sides=8,rings=[];
 for(const [t,r] of [[0,.162],[.20,.14],[.52,.087],[.83,.042],[1,.012]]){
  const ring=[];
  for(let i=0;i<sides;i++){
   const a=i*TAU/sides,rad=r*(.94+.10*random01());
   ring.push(g.v(dx*t*t+Math.cos(a)*rad,h*t,dz*t*t+Math.sin(a)*rad,
    mix('#4c4539','#997858',.25+.46*random01())));
  }
  rings.push(ring);
 }
 for(let k=1;k<rings.length;k++)for(let j=0;j<sides;j++){
  const m=(j+1)%sides,a=rings[k-1],b=rings[k];g.quad(a[j],b[j],b[m],a[m]);
 }
}
function spruce(variant) {
 const g=batch(),rng=random(1069+variant*3037),phase=rng()*TAU;
 const leanX=(rng()-.5)*.24,leanZ=(rng()-.5)*.25;
 trunk(g,4.93,leanX,leanZ,rng);
 const layers=[
  [.81,1.48,6],[1.27,1.52,6],[1.80,1.36,5],[2.28,1.17,5],
  [2.78,1.03,5],[3.25,.84,4],[3.70,.66,4],[4.05,.48,3],[4.37,.32,3],[4.65,.16,1]
 ];
 for(let k=0;k<layers.length;k++){
  const [y0,r,n]=layers[k],turn=k*2.37+phase;
  for(let i=0;i<n;i++){
   const angle=turn+i*TAU/n+(rng()-.5)*.46, len=r*(.79+rng()*.39);
   const y=y0+(rng()-.5)*(.17+k*.004),width=(.12+len*.255)*(.85+rng()*.28);
   const point=branchFrame(angle,len,y,.14+rng()*.20,(rng()-.5)*.14,
    leanX*(y/4.93)**2,leanZ*(y/4.93)**2);
   firBough(g,point,width,len,rng,.02+rng()*.09);
   if(rng()<.93){
    snowPillow(g,point,width*(.90+rng()*.24),.07+.15*len,.05+rng()*.13,
      .73+rng()*.24,(rng()-.5)*width*.30,rng,k>=7);
   }
   if(k<5&&rng()<.31){
    const s=rng()>.5?1:-1;
    snowPillow(g,point,width*.39,.06+len*.059,.45,.86,s*width*.55,rng,true);
   }
  }
 }
 // The tender leader carries only a small dusting, keeping a fine treetop.
 const apex=branchFrame(phase,.12,4.77,-.15,0,leanX,leanZ);
 snowPillow(g,apex,.08,.105,-.30,.95,0,rng,true);
 return g.done();
}
export function resortPine(variant=0){
 const v=Math.abs(Math.trunc(Number(variant)||0))%4;
 return asset('resort-fir-'+v,()=>spruce(v));
}
// A single indexed mesh of bent, broken boughs for the middle distance.
// Each upper facet holds a narrow ribbon of snow while the forked tips stay dark.
export function ridgeFir(variant=0){
 const v=Math.abs(Math.trunc(variant))%4;
 return asset('ridge-fir-'+v,()=>{
  const g=batch(),rng=random(3961+v*113),phase=rng()*TAU;
  trunk(g,4.87,.08,-.05,rng);
  for(let tier=0;tier<8;tier++){
   const h=.68+.54*tier,r=(1.68-tier*.185),count=tier<4?7:tier<7?5:3;
   for(let j=0;j<count;j++){
    const a=phase+tier*2.39+TAU*(j+.26*rng())/count;
    const point=branchFrame(a,r*(.83+.24*rng()),h+.19*rng(),.13+.20*rng(),.06*(rng()-.5));
    const w=r*(.22+.08*rng()),light=mix('#879daa','#dee4df',.26+.54*rng());
    const dark=mix('#152e2b','#395048',.12+.32*rng());
    const root=g.v(...point(.03,0,.03),dark),spine=g.v(...point(.44,0,.12),light);
    const left=g.v(...point(.57,-w,-.018),light),right=g.v(...point(.64,w,-.013),light);
    const end=g.v(...point(.86,0,-.015),light),tip=g.v(...point(1.06,0,-.11),dark);
    const l=g.v(...point(.85,-w*1.04,-.15),dark),rr=g.v(...point(.91,w*.88,-.14),dark);
    g.face(root,spine,left);g.face(root,right,spine);g.face(left,spine,end);g.face(spine,right,end);
    g.face(left,end,l);g.face(end,right,rr);g.face(l,end,tip);g.face(end,rr,tip);
   }
  }
  return g.done();
 });
}
export function sprig(){
 return asset('resort-frozen-juniper',()=>{
  const g=batch(),rng=random(937);
  for(let i=0;i<7;i++){
   const a=i*2.4+rng()*.3,len=.36+rng()*.40;
   const p=branchFrame(a,len,.095,-.26-rng()*.1,(rng()-.5)*.18);
   firBough(g,p,.16+len*.14,len,rng,.09);
   if(i%3!==1)snowPillow(g,p,.13,.084,.29,.85,0,rng,true);
  }
  return g.done();
 });
}
function granite(){
 const g=batch(),rng=random(272),n=44,rings=[];
 const layers=[
  // height, radial scale, colour/stratum
  [-18,.77,'abyss'],[-16,.84,'granite'],[-13.8,.82,'granite'],[-12.5,.91,'shade'],
  [-10.8,.87,'granite'],[-9.4,.95,'granite'],[-8.75,.91,'shelf'],[-8.60,.96,'light'],
  [-7.2,.96,'granite'],[-5.7,.92,'shade'],[-4.7,1,'granite'],[-3.95,.96,'shelf'],
  [-3.80,1.015,'light'],[-2.65,.99,'granite'],[-1.60,.984,'granite'],
  [-.96,1.002,'shade'],[-.66,1.025,'blue'],[-.30,1.042,'ice'],[-.13,1.02,'powder']
 ];
 const tint={
  abyss:['#454e50','#757878'], granite:['#526267','#a4a69e'], shade:['#424d50','#828d89'],
  shelf:['#84969b','#c3cfca'], light:['#687c80','#a4b2ad'],
  blue:['#9cbac1','#b9d1ce'],ice:['#c0d8d6','#e7eee4'],powder:['#d9e3da','#f7f8e9']
 };
 const contour=Array.from({length:n},(_,i)=>{
  const a=i*TAU/n;
  return {a,rad:.94+.057*Math.cos(3*a-.45)+.069*Math.cos(5*a+.21)+.026*Math.cos(11*a+.16),
   plane:(Math.cos(6*a)*.5+Math.cos(3*a+.9)*.3),breakage:rng()};
 });
 for(let l=0;l<layers.length;l++){
  const [height,scale,stratum]=layers[l],ring=[];
  for(let i=0;i<n;i++){
   const {a,rad,plane,breakage}=contour[i];
   const summit=l>=15,top=l===layers.length-1;
   const shift= summit?.005: .027*Math.sin(l*.62);
   const r=rad*scale*(1+Math.sin(7*a+l*.5)*(.012+(summit?0:.016)));
   const zShift=summit?0:.24*Math.sin(height*.45);
   const topWarp=top?.12:summit?.27:l===0?0:1.04;
   const y=height+topWarp*(.58*Math.sin(a*4+.9)+.25*Math.sin(a*8+shift)+.16*plane)
      + (summit?0:.19*(breakage-.5)*Math.sin(l*.8));
   const shade=.35+.33*plane+.19*Math.sin(5*a+height*.18)+.16*breakage;
   ring.push(g.v(7.05*Math.cos(a+shift)*r,y,5.02*Math.sin(a+shift)*r+zShift,
    mix(tint[stratum][0],tint[stratum][1],shade)));
  }
  rings.push(ring);
 }
 for(let l=1;l<rings.length;l++)for(let i=0;i<n;i++){
  const j=(i+1)%n,a=rings[l-1],b=rings[l];
  g.quad(a[i],b[i],b[j],a[j]);
 }
 // The central 80 percent sits on y=0. Buildings and pines can be placed
 // without guessing an elevation; only the outer snow cornice rolls away.
 let outer=rings[rings.length-1];
 for(const radius of [.85,.50,.22]){
  const inner=contour.map(({a,rad},i)=>g.v(7.05*Math.cos(a)*rad*radius,0,
   5.02*Math.sin(a)*rad*radius,mix('#dde8e0','#f4f6e8',
   .57+.17*Math.sin(a*3+radius*7)+.09*Math.cos(i*.7))));
  for(let i=0;i<n;i++){const j=(i+1)%n;g.quad(outer[i],inner[i],inner[j],outer[j]);}
  outer=inner;
 }
 const middle=g.v(0,0,0,rgb('#eff3e8'));
 const base=g.v(0,-18,0,rgb('#5c6363'));
 for(let i=0;i<n;i++){
  const j=(i+1)%n;g.face(outer[i],middle,outer[j]);g.face(rings[0][i],rings[0][j],base);
 }
 // Broken buttresses interrupt the long strata. Their taper, occasional snowy
 // shelf and varied depth produce a different silhouette on every side.
 for(let i=0;i<27;i++){
  const a=i*TAU/27+.035*Math.sin(i*4.77),x=Math.cos(a),z=Math.sin(a);
  const rad=.94+.057*Math.cos(3*a-.45)+.069*Math.cos(5*a+.21)+.026*Math.cos(11*a+.16);
  const h=2.7+rng()*6.0,top=-1.05-rng()*7.8;
  const half=.44+rng()*.69,bulge=.46+rng()*.63,lean=(rng()-.5)*.8;
  const tier=[],snow=top>-7&&rng()<.45;
  for(let k=0;k<4;k++){
   const t=[0,.18,.79,1][k],width=[.37,.92,1,.75][k];
   const ring=[];
   for(let j=0;j<7;j++){
    const angle=j*TAU/7,along=Math.sin(angle)*half*width+lean*t;
    const out=Math.cos(angle)*bulge*width;
    const xx=rad*6.92*x-z*along+x*out,zz=rad*4.94*z+x*along+z*out;
    const yy=top-h+t*h+Math.sin(j*.91+i*4.6)*(k===3?.17:.32);
    const tint=k===3&&snow?mix('#a9c2c6','#eff3e8',.52+.32*Math.sin(angle)):
      mix('#47565b','#a1a79e',.27+.21*Math.cos(angle-.96)+.08*Math.sin(i)*t+k*.08);
    ring.push(g.v(xx,yy,zz,tint));
   }
   tier.push(ring);
  }
  for(let k=1;k<tier.length;k++)for(let j=0;j<7;j++){
   const m=(j+1)%7,lo=tier[k-1],hi=tier[k];g.quad(lo[j],hi[j],hi[m],lo[m]);
  }
  for(let j=1;j<6;j++)g.face(tier[3][0],tier[3][j+1],tier[3][j]);
 }
 return g.done();
}
export function bluff(){return asset('resort-alpine-bluff',granite);}
