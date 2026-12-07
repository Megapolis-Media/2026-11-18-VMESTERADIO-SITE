import * as T from '../vendor/three/three.module.min.js';

// The venue and athletes use vertex colours, including drawn reflections and inscriptions.
// This also gives the depth-buffer fallback the same silhouettes and material cues as the GPU.
const TAU=Math.PI*2, V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), C=c=>new T.Color(c);
const Q=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
const unit=V(1,1,1), up=V(0,1,0), identity=Q(), cache=new Map();
const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,side:T.DoubleSide});
const polish=new T.MeshStandardMaterial({vertexColors:true,roughness:.27,metalness:.06,side:T.DoubleSide});
const sphere=new T.SphereGeometry(1,12,8), bead=new T.SphereGeometry(1,8,5), box=new T.BoxGeometry();
const mix=(a,b,t)=>C(a).lerp(C(b),T.MathUtils.clamp(t,0,1));
const evenly=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
class Builder {
  constructor(){this.batches=new Map();}
  mesh(geo,color,at=V(),scale=unit,rot=identity,finish=surface){
    if(!this.batches.has(finish))this.batches.set(finish,{p:[],n:[],c:[],i:[]});
    const b=this.batches.get(finish),offset=b.p.length/3,m=new T.Matrix4().compose(at,rot,scale),nm=new T.Matrix3().getNormalMatrix(m);
    const positions=geo.getAttribute('position'),normals=geo.getAttribute('normal'),v=V(),n=V(),base=typeof color==='function'?null:C(color);
    for(let i=0;i<positions.count;i++){v.fromBufferAttribute(positions,i);const c=base||color(v);v.applyMatrix4(m);n.fromBufferAttribute(normals,i).applyNormalMatrix(nm);b.p.push(v.x,v.y,v.z);b.n.push(n.x,n.y,n.z);b.c.push(c.r,c.g,c.b);}
    if(geo.index){for(let i=0;i<geo.index.count;i++)b.i.push(offset+geo.index.getX(i));}else for(let i=0;i<positions.count;i++)b.i.push(offset+i);
  }
  ball(at,s,col,rot=identity,hi=false,finish=surface){this.mesh(hi?sphere:bead,col,at,s,rot,finish);}
  cube(at,s,col,rot=identity,finish=surface){this.mesh(box,col,at,s,rot,finish);}
  rod(a,b,r,s,col,k=8,finish=surface){const d=b.clone().sub(a);this.mesh(new T.CylinderGeometry(s,r,d.length(),k),col,a.clone().add(b).multiplyScalar(.5),unit,new T.Quaternion().setFromUnitVectors(up,d.normalize()),finish);}
  ring(at,r,t,col,rotation=identity,n=24,finish=surface){this.mesh(new T.TorusGeometry(r,t,5,n),col,at,unit,rotation,finish);}
  line(ps,w,col,k=5,finish=surface){for(let i=1;i<ps.length;i++)this.rod(ps[i-1],ps[i],w,w,col,k,finish);}
  patch(points,color,finish=surface){const p=[];for(let i=1;i<points.length-1;i++){for(const v of [points[0],points[i],points[i+1]])p.push(v.x,v.y,v.z);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();this.mesh(g,color,V(),unit,identity,finish);}
  finalize(name){const root=new T.Group();root.name=name;for(const [mat,b] of this.batches){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));g.setIndex(b.i);g.computeBoundingSphere();const m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);}
    const bounds=new T.Box3().setFromObject(root);const fan=name.startsWith('champ-fan-');const factor=fan?Math.max(1,1.52/(bounds.max.y-bounds.min.y)):1;
    for(const mesh of root.children){mesh.geometry.translate(0,-bounds.min.y,0);if(fan)mesh.geometry.scale(factor,factor,factor);mesh.geometry.computeBoundingSphere();}
    return root;}
}
function shared(key,fn){if(!cache.has(key)){const b=new Builder();const extra=fn(b);const g=b.finalize(key);if(extra)g.add(extra);cache.set(key,g);}return cache.get(key).clone(true);}
function iceChunk(b,cx,cz,rx,rz,h,angle,detail){
  const outline=[[-.90,-.49],[-.41,-.94],[.30,-.91],[.91,-.44],[1,.29],[.43,.93],[-.24,.91],[-.94,.48]],n=outline.length;
  const cs=Math.cos(angle),sn=Math.sin(angle);const world=(x,y,z)=>V(cx+x*cs-z*sn,y,cz+x*sn+z*cs);
  const layer=(i,t)=>{
    const [ox,oz]=outline[i],r=[.77,1,.95,.70][t],y=[0,.18+.026*Math.sin(i),.67+.12*Math.sin(i*1.6),.85+.11*Math.cos(i*1.38)][t];
    return world(rx*(ox*r+(.035*t)*Math.sin(i*1.17)),y*h,rz*(oz*r+.032*t*Math.sin(i*1.6)));
  };
  const faces=['#258b9c','#278b9d','#4cb4bd','#64cbd2','#76d1d1','#46acb8','#3895a9','#3198a5'];
  const summit=world(-.09*rx,h,.06*rz);
  for(let i=0;i<n;i++){let j=(i+1)%n;for(let k=0;k<3;k++){
    const lo=layer(i,k),lo2=layer(j,k),hi=layer(i,k+1),hi2=layer(j,k+1),col=mix('#19667d',faces[i],.40+.25*k);
    // Faces carry bent light and a blue core without a costly transparent triangle stack.
    b.patch([lo,hi,lo2],col,polish);b.patch([hi,hi2,lo2],mix(col,k===2?'#b0e8e2':'#4dbcc4',.16+.1*Math.sin(i)),polish);
    if(k===1 && detail && (i===1 || i===3 || i===5 || i===6)){
      const pos=(u,t)=>lo.clone().lerp(lo2,u).lerp(hi.clone().lerp(hi2,u),t);const mid=pos(.38,.47);
      b.line([pos(.12,.94),pos(.34,.75),mid,pos(.63,.37),pos(.78,.08)],.015*rx,'#97dfda',4,polish);
      b.line([mid,pos(.58,.68),pos(.64,.74)],.008*rx,'#d7f0e2',4,polish);
      b.line([pos(.21,.60),pos(.32,.54),pos(.45,.28)],.012*rx,'#329ca9',4,polish);
    }
  }
  const top=layer(i,3),top2=layer(j,3);b.patch([top,summit,top2],mix('#8dd3d3','#e1efdf',.25+.35*(.5+.5*Math.sin(i*1.9))),polish);
  if(i===2 || i===4 || i===5)b.line([layer(i,2),top,top2],.013*rx,'#c7e9df',4,polish);
  }
}
function ice(b){
  iceChunk(b,-.12,-.07,1.14,.91,1.76,-.28,true);iceChunk(b,.85,.22,.71,.64,.86,.54,true);iceChunk(b,-1.03,.22,.56,.52,.62,-.51,false);
  iceChunk(b,.95,-.47,.39,.33,.74,.36,false);iceChunk(b,-1.34,.59,.22,.17,.22,.12,false);
}
function bauble(b){
  const rad=1.42,cy=.91;const pt=(a,lat,off=.006)=>V((rad+off)*Math.cos(lat)*Math.sin(a),cy+(rad+off)*Math.sin(lat),(rad+off)*Math.cos(lat)*Math.cos(a));
  const shell=new T.SphereGeometry(1,48,28,0,TAU,0,Math.acos(-cy/rad));const bright=V(-.46,.60,.65).normalize(),second=V(.74,.37,.45).normalize();
  b.mesh(shell,p=>{const n=p.clone().normalize(),a=Math.atan2(p.x,p.z);const mid=.44+.26*p.y+.12*Math.sin(a+.3),c=mix('#811625','#db3339',mid+.13*Math.cos(a*2));
    const winter=.19*Math.exp(-((p.y+.20+.07*Math.sin(a*3))**2)/.013);c.lerp(C('#f3926c'),winter);
    const broad=Math.exp((n.dot(bright)-1)*13),hot=Math.exp((n.dot(bright)-1)*75),side=Math.exp((n.dot(second)-1)*28);return c.lerp(C('#f7a887'),.61*broad+.21*hot).lerp(C('#ffcba1'),.30*side);
  },V(0,cy,0),V(rad,rad,rad),identity,polish);
  for(let line=0;line<2;line++){const path=evenly(61,i=>{let a=i*TAU/60;return pt(a,-.127+.035*line+.035*Math.sin(6*a));});b.line(path,line?.008:.015,'#e2af6a',4,polish);}
  // Frost and sky reflected across two slightly skewed highlights in the lacquer.
  for(const [a,lat,size] of [[-.50,.65,1],[.96,.49,.42]]){
    const path=evenly(11,i=>{const t=i/10;return pt(a+size*(.16*t+.047*Math.sin(t*Math.PI)),lat+size*(.158*t-.044*t*t),.012);});
    b.line(path,.010*size,'#f8b49a',4,polish);
    b.line([pt(a-.038*size,lat+.018*size,.012),pt(a-.003*size,lat+.069*size,.012)],.006*size,'#ffd7af',4,polish);
  }
  for(const a of [-2.1,-.60,.84,2.4]){
    function drawSeg(u,v,u1,v1,r){b.line([pt(a+u,.23+v),pt(a+u1,.23+v1)],r,'#eab16d',4,polish);}
    for(let i=0;i<6;i++){let d=i*TAU/6,dx=Math.sin(d),dy=Math.cos(d);drawSeg(0,0,.112*dx,.112*dy,.009);for(const s of [-1,1])drawSeg(.071*dx,.071*dy,.088*dx+.024*s*dy,.088*dy-.024*s*dx,.006);}
  }
  const crownY=cy+rad-.06;b.rod(V(0,crownY-.04,0),V(0,crownY+.12,0),.246,.212,'#cc9b5b',24,polish);
  for(let i=0;i<14;i++){let a=TAU*i/14;b.ball(V(.206*Math.sin(a),crownY+.013,.206*Math.cos(a)),V(.042,.083,.045),'#e9b86c',identity,false,polish);}
  b.ring(V(0,crownY+.11,0),.197,.025,'#f3d993',Q(Math.PI/2),24,polish);
  b.ring(V(.01,crownY+.242,0),.147,.025,'#edc878',Q(0,-.27,-.11),24,polish);
  // Snow banks hide the flattened portion of the sphere at the actual ground plane.
  for(const [x,z,r] of [[-.94,.44,.49],[.77,.67,.4],[-.98,-.28,.49],[.39,-.90,.43],[.06,1.01,.36]])b.ball(V(x,.084,z),V(r,.084,r*.72),'#e9f2f1');
}
// A second shell state is shown between impact and separation of the panels.
function crackedBauble(b){
  bauble(b);
  const surface=(a,lat)=>V(1.437*Math.cos(lat)*Math.sin(a),.91+1.437*Math.sin(lat),1.437*Math.cos(lat)*Math.cos(a));
  for(let n=0;n<6;n++){
    const a=n*TAU/6+.19;
    const seam=[surface(a-.06,-.57),surface(a+.04,-.20),surface(a-.12,.03),surface(a+.10,.35),surface(a-.04,.63),surface(a+.24,.94),surface(a+.1,1.29)];
    b.line(seam,.021,'#571c2e',5,polish);
    b.line([seam[2],surface(a+.23,.08),surface(a+.31,.00)],.014,'#ffe7b0',4,polish);
    b.line([seam[4],surface(a-.29,.68),surface(a-.38,.79)],.012,'#fae3c4',4,polish)
  }
}
export function damagedBauble(){return shared('race-cracked-bauble',crackedBauble)}
function log(b){
  const xStart=-1.52,xEnd=1.52,cy=.50,cz=0;
  const point=(x,a,r)=>V(x,cy+.045*Math.sin(x*1.7)+r*Math.sin(a),cz+.07*Math.sin(1.3*x)+r*Math.cos(a));
  function radius(x,a){return .475+.028*Math.sin(a*8+x*.7)+.028*Math.cos(a*3.4+x*.55)+.018*Math.cos(x*3+a);}
  const count=21,seg=6;
  for(let i=0;i<count;i++){const a=i*TAU/count,a2=(i+1)*TAU/count;for(let j=0;j<seg;j++){const x=xStart+j*(xEnd-xStart)/seg,x1=xStart+(j+1)*(xEnd-xStart)/seg;
    const isSnow=Math.sin((a+a2)*.5)>.40+.11*Math.cos(x*2.7+a);const delta=isSnow?.075:0,col=isSnow?mix('#c7dce0','#f7f8e9',.44+.38*Math.sin(a)):mix('#593829','#956542',.32+.25*Math.sin(i*1.23)+.12*Math.cos(x+a));
    const v=(xx,aa)=>point(xx,aa,radius(xx,aa)+delta);b.patch([v(x,a),v(x1,a),v(x1,a2),v(x,a2)],col);
    if(!isSnow && i%4===0)b.line([point(x,a,radius(x,a)+.013),point(x1,a,radius(x1,a)+.013)],.013,'#594133',5);
  }}
  for(const x of [xStart-.007,xEnd+.007]){const s=Math.sign(x),center=point(x,0,0);
    for(let i=0;i<count;i++){let a=TAU*i/count,a2=TAU*(i+1)/count;b.patch([center,point(x,a2,radius(x,a2)),point(x,a,radius(x,a))],mix('#d0a264','#ebc284',.40+.09*Math.sin(i*1.8)));}
    for(let k=1;k<=4;k++){const path=evenly(30,i=>{let a=i*TAU/29;return point(x+.009*s,a,.080*k*(1+.08*Math.sin(a*4))+.012*Math.sin(3*a+k));});b.line(path,.0065,'#b98857',4);}
    for(const a of [.33,2.1,4.24])b.line([point(x+.012*s,a,.42),point(x+.012*s,a+.05,.32),point(x+.012*s,a-.08,.21)],.014,'#78553e',4);
  }
  const a=V(-.56,.67,-.23),d=V(-.87,1.06,-.53);b.rod(a,d,.145,.082,'#72503c',9);b.ball(d,V(.083,.043,.073),'#e1e7dd');
  for(const [x,a,r] of [[-1.10,.47,.23],[-.81,2.75,.31],[.05,.48,.32],[.55,2.73,.27],[.98,.49,.22]]){
    b.ball(point(x,a,.51),V(r,.055,.12),'#dbe9e9',Q(-.22,0,.06));
  }
  b.ball(V(-.72,.1,.25),V(.63,.1,.42),'#e0ebed');b.ball(V(.77,.105,-.30),V(.57,.105,.36),'#e7f0ef');
}
const obstacles={ice,bauble,log};
export function obstacle(type){if(!Object.hasOwn(obstacles,type))throw Error(`Unknown alpine obstacle: ${type}`);return shared(`champ-${type}`,obstacles[type]);}
const coats=[['#267f77','#e8a44b','#253e4a','#c5805f'],['#c65f52','#304f78','#394b65','#f0b78c'],['#415c8c','#e29a4f','#383b60','#87523f'],['#386062','#da8d32','#313b4a','#b47653'],['#bb7847','#423c73','#363e52','#e7af88'],['#5276ac','#bc4960','#333a52','#ba7957'],['#73527f','#66a9a0','#273f55','#efc49a'],['#586b54','#d4ad57','#30434b','#925c44']];
function softCapsule(b,a,d,r,col){const axis=d.clone().sub(a);b.rod(a,d,r,r*.94,col,8);b.ball(a,V(r,r,r),col);b.ball(d,V(r*.94,r*.94,r*.94),col);}
function spectatorModel(b,variant,pose){
  const [coat,scarf,legs,skin]=coats[variant], jacketDark=mix(coat,'#171c30',.23),jacketLight=mix(coat,'#fff1c8',.15),mitten=mix(scarf,'#352932',.16), press=variant%4===3;
  const hand=[], lean=pose?.030:-.018, top=1.135;
  for(const s of [-1,1]){
    const foot=V(s*.129,.075,.035+(s>0?.025:0)),hip=V(s*.103,.62,0),knee=V(s*.12,.34,.024*s);
    b.ball(foot,V(.116,.075,.165),'#343a48');b.ball(foot.clone().add(V(0,.045,.02)),V(.111,.084,.144),mix(legs,'#17171f',.28));
    b.rod(foot.clone().add(V(0,.06,-.025)),knee,.071,.085,legs,8);b.rod(knee,hip,.084,.096,legs,8);
  }
  // Tailored, slightly flared puffer with horizontal stitched channels in the silhouette.
  const jacketRows=[[.155,.53],[.213,.54],[.218,.61],[.199,.625],[.223,.657],[.215,.74],[.202,.754],[.231,.787],[.232,.855],[.21,.87],[.236,.903],[.221,.971],[.19,.982],[.195,1.005],[.15,1.043],[.11,1.045]];
  const shell=new T.LatheGeometry(jacketRows.map(([r,y])=>new T.Vector2(r,y)),14);
  b.mesh(shell,p=>mix(jacketDark,coat,.67+.25*Math.sin((p.y-.53)*45)),V(lean*.22,0,-.015),V(1,1,.77));
  b.line([V(lean*.2,.558,.155),V(lean*.2,.758,.160),V(lean*.2,.901,.163),V(lean*.2,1.01,.135)],.010,'#d7cbb0',4);
  for(const s of [-1,1]){
    b.line([V(s*.103,.643,.124),V(s*.157,.701,.100)],.011,jacketLight,5);
    const elbow=press?V(s*.247,.925,.144):V(s*(.313+.022*s),pose?1.088:.988,pose?.050:.08);
    let wrist;if(press)wrist=V(s*.116,pose?1.135:1.027,.272);else if(pose)wrist=V(s*(.393+.035*s),1.35+s*.020,.101);else wrist=s<0?V(-.387,1.24,.115):V(.382,1.03,.22);
    const shoulder=V(s*.17,.95,-.004);softCapsule(b,shoulder,elbow,.083,coat);softCapsule(b,elbow,wrist,.067,coat);
    const d=wrist.clone().sub(elbow).normalize();b.rod(wrist.clone().addScaledVector(d,-.039),wrist.clone().addScaledVector(d,.011),.067,.065,scarf,8);
    hand.push(wrist);b.ball(wrist.clone().addScaledVector(d,.048),V(.065,.077,.071),mitten);
    b.ball(wrist.clone().addScaledVector(d,.031).add(V(-s*.051,.010,.018)),V(.031,.040,.037),mitten);
  }
  const neck=V(lean,.994,0);b.ball(neck,V(.177,.077,.147),scarf);b.cube(V(lean+.098,.909,.144),V(.060,.162,.024),scarf,Q(.04,.04,.13));
  b.ball(V(lean,top,.009),V(.152,.175,.149),skin,identity,true);
  const hair=variant%3===0?'#52382e':variant%3===1?'#6c4a34':'#373142';
  for(const s of [-1,1]){b.ball(V(lean+s*.137,top+.001,.005),V(.032,.042,.030),skin);b.ball(V(lean+s*.132,top+.084,-.014),V(.027,.070,.063),hair);
    b.ball(V(lean+s*.055,top+.025,.146),V(.016,.020,.011),'#272c39');b.ball(V(lean+s*.092,top-.028,.129),V(.024,.012,.008),mix(skin,'#d97b66',.35));}
  b.ball(V(lean,top-.005,.155),V(.029,.031,.029),mix(skin,'#d18b73',.22));
  b.line([V(lean-.026,top-.057,.137),V(lean-.004,top-.063,.143),V(lean+.022,top-.052,.142)],.0046,'#82514c',4);
  b.ball(V(lean-.004,top+.111,-.012),V(.157,.129,.15),scarf,identity,true);
  b.mesh(new T.CylinderGeometry(.157,.156,.056,16),jacketLight,V(lean,top+.094,-.01),V(1,1,.97));
  for(let i=0;i<8;i++){const a=i*TAU/8;const at=V(lean+.15*Math.sin(a),top+.09,-.01+.15*Math.cos(a));b.cube(at,V(.013,.031,.013),scarf,Q(0,a,0));}
  if(variant%3!==2)b.ball(V(lean-.012,top+.237,-.019),V(.058,.055,.057),jacketLight);
  if(press){const y=pose?1.176:1.072;
    b.cube(V(lean,y,.278),V(.243,.147,.10),'#273843');b.cube(V(lean-.048,y+.088,.267),V(.093,.049,.07),'#465661');
    b.rod(V(lean+.018,y,.301),V(lean+.018,y,.426),.066,.077,'#34414e',14);b.rod(V(lean+.018,y,.418),V(lean+.018,y,.438),.074,.070,'#9b9d91',16);
    b.rod(V(lean+.018,y,.432),V(lean+.018,y,.442),.059,.057,'#263f52',14,polish);b.ball(V(lean+.036,y+.021,.449),V(.014,.007,.006),'#a6d9d4',identity,false,polish);
    b.cube(V(lean+.081,y+.044,.331),V(.044,.018,.012),'#f0d7b3');
    b.line([V(-.117,y,.279),V(-.136,.915,.213),V(-.08,.812,.170),V(.095,.88,.18),V(.127,y,.264)],.010,'#273340',4);
  }else if(pose){
    // Knitted team scarf held overhead: folds and alternating orange ends are visible from either side.
    const x0=hand[0].x,x1=hand[1].x;
    for(let i=0;i<12;i++){const a=i/12,c=(i+1)/12;const p=(t,off)=>V(x0+(x1-x0)*t,1.409+.035*Math.sin(t*Math.PI)-.016*Math.sin(t*TAU)+off,.096+.031*Math.sin(t*TAU));
      b.patch([p(a,0),p(c,0),p(c,.082),p(a,.082)],(i<2||i>9)?'#f2a04b':coat);}
    for(const s of [-1,1]){const x=s<0?x0:x1;b.cube(V(x,1.352,.120),V(.069,.145,.028),scarf,Q(0,0,s*.13));}
  }
}
export function spectator(variant=0,pose=0){const v=((Math.trunc(variant)%8)+8)%8,p=pose?1:0;return shared(`champ-fan-${v}-${p}`,b=>spectatorModel(b,v,p));}

const letters={В:['1110','1001','1001','1110','1001','1001','1110'],М:['10001','11011','10101','10101','10001','10001','10001'],Е:['1111','1000','1000','1110','1000','1000','1111'],С:['0111','1000','1000','1000','1000','1000','0111'],Т:['11111','00100','00100','00100','00100','00100','00100']};

function bannerModel(b,style){
  const w=3.78,h=1.015,y=1.06;
  for(const s of [-1,1]){b.rod(V(s*1.98,0,0),V(s*1.98,2.25,0),.052,.045,'#6c8581',8);b.ball(V(s*1.98,2.25,0),V(.07,.075,.07),'#f5cb79');b.rod(V(s*1.98,.02,0),V(s*1.98,.15,0),.082,.071,'#445765');}
  const point=(u,v,offset=0)=>V((u-.5)*w,y+v*h-.07*Math.sin(Math.PI*u)*(1-.3*v),.125*Math.sin(u*TAU*1.5+v*.63)+.048*Math.sin(u*TAU*.5)-.015+offset);
  const strip=(u1,v1,u2,v2,c,z=0)=>b.patch([point(u1,v1,z),point(u2,v1,z),point(u2,v2,z),point(u1,v2,z)],c);
  for(let i=0;i<28;i++){const u=i/28,next=(i+1)/28;let base=style===1?'#e77b43':style===2?'#f4dbc0':'#147c62';
    strip(u,0,next,1,mix(base,style===2?'#abbfb4':'#384c52',.035+.08*(1+Math.sin(u*9-.3))));strip(u,0,next,.028,'#e1af69',.009);strip(u,.974,next,1,'#eed0a6',.008);}
  for(let s=0;s<2;s++)for(const v of [.06,.93]){const a=point(s,v);b.line([a,V(s?1.98:-1.98,a.y,.012)],.014,'#dfc99e',4);}
  if(style===2){
    for(let n=0;n<8;n++){let u=.045+n*.116;b.patch([point(u,.21,.019),point(u+.037,.21,.019),point(u+.115,.78,.019),point(u+.077,.78,.019)],n%2?'#e67842':'#217861');}
  }else{
    const word='ВМЕСТЕ',pixelX=.0249,pixelY=.075,startX=.102,wordY=.26;let col=0;
    for(const letter of word){const rows=letters[letter];for(let j=0;j<rows.length;j++){let i=0;while(i<rows[j].length){if(rows[j][i]==='0'){i++;continue;}const start=i;while(i<rows[j].length&&rows[j][i]==='1')i++;strip(startX+(col+start)*pixelX,wordY+(6-j)*pixelY,startX+(col+i)*pixelX,wordY+(7-j)*pixelY,style===1?'#293f43':'#f9eacc',.018);}}col+=rows[0].length+1;}
  }
}
export function banner(style=0){const i=typeof style==='number'?((Math.trunc(style)%3)+3)%3:({green:0,orange:1,pattern:2}[style]??0);return shared(`champ-banner-${i}`,b=>bannerModel(b,i));}
// A real transparent glass hood for WebGL. The CPU path keeps its opaque seams and reflections.
const glass=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec3 vn; varying vec3 view; void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vn=normalize(normalMatrix*normal);view=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec3 vn; varying vec3 view; void main(){float rim=pow(1.0-abs(dot(normalize(vn),normalize(view))),2.1);gl_FragColor=vec4(mix(vec3(.58,.88,.93),vec3(.95,.99,.96),rim),.026+.19*rim);\n#include <colorspace_fragment>\n}`});
function caseModel(b){
  b.cube(V(0,.14,0),V(2.69,.28,1.26),'#166a54');b.cube(V(0,.060,0),V(2.75,.10,1.30),'#a3b2a1');
  b.cube(V(0,.312,0),V(2.75,.085,1.30),'#dca460');b.cube(V(0,.362,0),V(2.66,.047,1.22),'#e7e6d3');

  for(const s of [-1,1]){b.rod(V(s*1.22,.39,-.49),V(s*1.22,1.31,-.49),.022,.022,'#82a9a9',6);b.cube(V(s*1.17,.169,.647),V(.07,.025,.02),'#eccd8d');}
  // The shelves present three original winter mascots: a burger trolley, ski fries and a microphone bot.
  for(const x of [-.84,0,.84]){b.rod(V(x,.38,.02),V(x,.438,.02),.342,.337,'#c98e52',20);b.rod(V(x,.435,.02),V(x,.468,.02),.33,.327,'#f3d9a8',20);}
  const carX=-.84;
  for(const x of [-.18,.18])for(const z of [-.13,.14]){b.rod(V(carX+x,.53,z-.04),V(carX+x,.53,z+.04),.084,.084,'#34414a',10);if(z>0)b.rod(V(carX+x,.53,z+.04),V(carX+x,.53,z+.047),.041,.041,'#f1bc64',8);}
  b.ball(V(carX,.634,0),V(.289,.088,.196),'#d78e4f');b.ball(V(carX,.681,0),V(.292,.065,.199),'#73503a');b.ball(V(carX,.709,0),V(.298,.042,.206),'#69a061');b.ball(V(carX,.766,0),V(.283,.091,.199),'#eeb466');
  for(let i=0;i<7;i++){const a=i*2.39;b.ball(V(carX+.16*Math.cos(a),.842,.105*Math.sin(a)),V(.023,.009,.012),'#f8e1ae');}
  b.rod(V(carX-.19,.787,-.08),V(carX-.19,.98,-.08),.009,.008,'#815c4c',5);b.patch([V(carX-.19,.968,-.079),V(carX-.32,.921,-.079),V(carX-.19,.866,-.079)],'#dc6351');
  for(const s of [-1,1]){b.ball(V(s*.10,.495,.046),V(.047,.031,.18),'#c66c4c');b.rod(V(s*.093,.511,.03),V(s*.082,.63,.023),.027,.023,'#4d5264',6);}
  b.cube(V(0,.713,.015),V(.30,.219,.20),'#23805b',Q(0,0,.035));
  for(let i=0;i<5;i++){const x=(i-2)*.059;const ht=[.20,.26,.23,.28,.19][i];b.cube(V(x,.803+ht*.48,.017+(i%2?.02:-.03)),V(.050,ht,.066),'#f2ba55',Q(0,0,-.19*x/.12));}
  for(const s of [-1,1]){b.ball(V(.058*s,.745,.123),V(.014,.019,.012),'#293943');b.rod(V(.145*s,.715,.003),V(.23*s,.799,.034),.018,.016,'#b57644',6);b.rod(V(.215*s,.526,.035),V(.245*s,.857,.035),.009,.008,'#a9a296',5);}

  const bot=.84;
  for(const s of [-1,1]){b.ball(V(bot+.077*s,.505,.042),V(.060,.033,.071),'#304b50');b.rod(V(bot+.064*s,.523,.015),V(bot+.064*s,.617,.015),.021,.021,'#cf9b50');}
  b.cube(V(bot,.685,0),V(.249,.172,.143),'#e79150',Q(0,0,-.035));b.ball(V(bot,.875,-.005),V(.156,.170,.128),'#739c9b',identity,true,polish);
  for(const y of [.828,.870,.908])b.rod(V(bot-.11,y,.102),V(bot+.11,y,.102),.008,.008,'#405e61',5);
  for(const s of [-1,1]){b.ball(V(bot+s*.057,.904,.115),V(.014,.016,.010),'#f4cc74');b.rod(V(bot+s*.12,.698,0),V(bot+s*.20,.756,0),.024,.019,'#607879',8);}
  b.rod(V(bot,.986,-.008),V(bot+.029,1.091,-.008),.013,.01,'#687d78');b.ball(V(bot+.03,1.10,-.01),V(.036,.036,.036),'#db7151');
  // Glass follows an actual arched display case. Narrow opaque highlights specify its sides in raster mode.
  const rings=[[-.59,.377],[-.59,1.036],[-.55,1.195],[-.445,1.315],[-.272,1.379],[0,1.393],[.272,1.379],[.445,1.315],[.55,1.195],[.59,1.036],[.59,.377]];
  const vertices=[],idx=[];for(const x of [-1.305,1.305])for(const [z,y] of rings)vertices.push(x,y,z);
  for(let i=0;i<rings.length-1;i++){const j=i+rings.length;idx.push(i,j,i+1,i+1,j,j+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();const hood=new T.Mesh(g,glass);hood.renderOrder=4;
  const endShape=new T.Shape(rings.map(([z,y])=>new T.Vector2(z,y)));const endGeom=new T.ShapeGeometry(endShape);for(const s of [-1,1]){const e=new T.Mesh(endGeom,glass);e.rotation.y=-Math.PI/2;e.position.x=s*1.305;e.renderOrder=4;hood.add(e);}
  for(const s of [-1,1])b.line(rings.map(([z,y])=>V(s*1.31,y,z)),.014,'#9cc2c0',6,polish);
  b.line([V(-1.30,1.39,-.015),V(1.30,1.39,-.015)],.009,'#b9d1c9',5,polish);
  b.line([V(-1.07,1.299,.459),V(-.68,1.312,.449),V(-.38,1.316,.446)],.011,'#e1ece1',5,polish);
  b.line([V(.79,1.275,.480),V(1.00,1.286,.474)],.008,'#e1ece1',5,polish);
  return hood;
}
export function toyCase(){return shared('champ-toy-vitrine',caseModel);}
