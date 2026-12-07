import * as T from '../vendor/three/three.module.min.js';

const TAU=Math.PI*2;
const colours=new Map(), units=new Map(), templates=new Map();
const swatch=h=>{ if(!colours.has(h))colours.set(h,new T.Color(h)); return colours.get(h); };
const blend=(a,b,t)=>swatch(a).clone().lerp(swatch(b),t);
function source(k,f){ if(!units.has(k))units.set(k,f());return units.get(k); }
const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.035,side:T.DoubleSide});
const white='#fbf1db',dark='#29323b',orange='#fa843c',green='#136854',ink='#302a2b';
/* Parts are rigid vertex-coloured buffers; both the WebGL and the software
   renderer get exactly the same features and pose. Only pivots move at runtime. */
function batch(){
  const p=[],n=[],c=[],ix=[];
  const m=new T.Matrix4(),nm=new T.Matrix3(),a=new T.Vector3(),v=new T.Vector3();
  function use(g,xyz,scale,shade,rot){
    let off=p.length/3, base=shade.isColor?shade:swatch(shade);
    const q=rot?.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...(rot||[0,0,0])));
    m.compose(new T.Vector3(...xyz),q,new T.Vector3(...scale));nm.getNormalMatrix(m);
    for(let i=0;i<g.attributes.position.count;i++){
      a.fromBufferAttribute(g.attributes.position,i).applyMatrix4(m);
      v.fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(nm);
      p.push(a.x,a.y,a.z);n.push(v.x,v.y,v.z);c.push(base.r,base.g,base.b);
    }
    const idx=g.index;for(let i=0;i<(idx?.count??g.attributes.position.count);i++)ix.push(off+(idx?idx.getX(i):i));
  }
  function ell(at,r,col,rot=null,res=0){
    const sizes=[[8,4],[12,7],[16,10],[6,3]],s=sizes[res];
    use(source('ball'+res,()=>new T.SphereGeometry(1,...s)),at,r,col,rot);
  }
  function box(at,size,col,rot=null){
    use(source('box',()=>new T.BoxGeometry()),at,size,col,rot);
  }
  function cylinder(a,b,r,col,r2=r,s=8){
    const from=new T.Vector3(...a),d=new T.Vector3(...b).sub(from),l=d.length();if(l<1e-6)return;
    const k=+(r2/r).toFixed(4);
    use(source('rod'+s+':'+k,()=>new T.CylinderGeometry(k,1,1,s)),
      from.addScaledVector(d,.5).toArray(),[r,l,r],col,
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
  }
  function line(pts,r,col,s=5){for(let i=1;i<pts.length;i++)cylinder(pts[i-1],pts[i],r,col,r,s);}
  function face(pts,col){
    const norm=new T.Vector3(...pts[1]).sub(new T.Vector3(...pts[0])).cross(new T.Vector3(...pts[2]).sub(new T.Vector3(...pts[0]))).normalize();
    const off=p.length/3, shade=col.isColor?col:swatch(col);
    for (const pt of pts){p.push(...pt);n.push(norm.x,norm.y,norm.z);c.push(shade.r,shade.g,shade.b);}
    for(let j=1;j<pts.length-1;j++)ix.push(off,off+j,off+j+1);
  }
  function ringProfile(rows,cols,s=16){
    for(let j=1;j<rows.length;j++)for(let i=0;i<s;i++){
      const point=(row,phi)=>[row[0]*Math.sin(phi)+(row[4]||0),row[1],row[2]*Math.cos(phi)+(row[3]||0)];
      const a=i*TAU/s,b=(i+1)*TAU/s;
      face([point(rows[j-1],a),point(rows[j-1],b),point(rows[j],b),point(rows[j],a)],cols[Math.min(j-1,cols.length-1)]);
    }
  }
  function build(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeBoundingSphere();g.computeBoundingBox();return g;
  }
  return {ell,box,cylinder,line,face,ringProfile,build};
}
const variants=[
  {kind:'flag',coat:'#087662',stripe:'#ef813e',lining:'#efd6a4',pants:'#254349',hair:'#392d29',skin:'#bc825f',hat:'#e97539',iris:'#426653'},
  {kind:'scarf',coat:'#ec7941',stripe:'#216759',lining:'#ffedcd',pants:'#503f56',hair:'#6c402d',skin:'#f4b996',hat:'#17674f',iris:'#45645d',braid:true},
  {kind:'clap',coat:'#326899',stripe:'#fac860',lining:'#dce4d0',pants:'#344552',hair:'#242b30',skin:'#86573f',hat:'#e6ab45',iris:'#51392c',curl:true},
  {kind:'press',coat:'#356976',stripe:'#f09a50',lining:'#c3cfba',pants:'#33464a',hair:'#474338',skin:'#daa989',hat:'#2c534a',iris:'#585d4e',beard:true},
  {kind:'flag',coat:'#cb4e46',stripe:'#f6c880',lining:'#f8dbc1',pants:'#414052',hair:'#332622',skin:'#976748',hat:'#2e8477',iris:'#4f392e',braid:true},
  {kind:'clap',coat:'#317b72',stripe:'#eca646',lining:'#f2dab4',pants:'#354153',hair:'#ab6143',skin:'#efb99b',hat:'#f2a74e',iris:'#66968a',freckles:true},
  {kind:'scarf',coat:'#69557b',stripe:'#59b39d',lining:'#f3d9ba',pants:'#303d50',hair:'#b98655',skin:'#db9e79',hat:'#db7642',iris:'#4e7784',bob:true},
  {kind:'press',coat:'#544a62',stripe:'#81bb88',lining:'#d1d6b3',pants:'#34474c',hair:'#352729',skin:'#a77256',hat:'#de8b38',iris:'#5d4c35',curl:true}
];
const seats={flag:0,scarf:1,clap:2,press:3,camera:7};

function faceModel(b,c,id){
  const skin=c.skin,hair=c.hair;
  const rx=[.151,.146,.155,.145,.150,.146,.147,.152][id],lower=id%4===0?.97:.89;
  // Shaped cheeks, taper at jaw and slightly larger cranium than chin.
  b.ringProfile([[.055,-.158,.076,.02],[rx*.69,-.135,.105,.018],
    [rx*lower,-.09,.135,.014],[rx,-.012,.145,.008],[rx*.99,.058,.143,.003],
    [rx*.88,.119,.130,-.002],[rx*.55,.146,.095,-.002],[.018,.161,.032,-.002]],
    [blend(skin,'#b67b61',.11),skin,skin,skin,skin,skin,skin],18);
  for(const side of [-1,1]){
    b.ell([side*rx*.91,-.008,-.002],[.038,.052,.034],skin);
    b.ell([side*(rx+.014),-.007,.018],[.012,.028,.012],blend(skin,'#bc7466',.4));
    if(c.braid||c.bob)b.ell([side*(rx+.004),-.052,.021],[.013,.018,.012],'#efac51',null,3);
  }
  // Sclerae, chocolate pupils and lifted brows make expressions legible even
  // with the matte fallback lighting, where tiny painted textures are lost.
  const eyelift=[.0,.008,-.002,-.006,.004,.0,.004,-.003][id];
  for(const s of [-1,1]){
    const x=s*rx*.385, eyeY=.024+eyelift, rot=[0,s*.22,-s*.052];
    b.ell([x,eyeY,.140],[.033,.022,.011],white,rot,1);
    b.ell([x+s*.0025,eyeY-.0007,.1495],[.015,.0175,.0067],c.iris,rot);
    b.ell([x+s*.002,eyeY,.1544],[.009,.013,.0046],ink,rot);
    b.ell([x-.003,eyeY+.007,.158],[.0038,.0038,.0035],'#fffae9',null,3);
    b.line([[x-s*.030,eyeY+.012,.145],[x-s*.007,eyeY+.020,.149],[x+s*.018,eyeY+.018,.140],[x+s*.032,eyeY+.009,.135]],.0028,hair,4);
    const lift=s<0&&id%2===0?.012:0;
    b.line([[x-s*.030,.064+lift,.144],[x+s*.001,.073+lift,.139],[x+s*.026,.067+lift,.130]],id===3?.0088:.0063,hair,5);
    b.ell([s*.091,-.046,.123],[.031,.020,.008],blend(skin,'#dc766d',.43),[0,s*.56,s*.12]);
  }
  b.ell([.002,.0008,.145],[.018,.036,.018],skin,[.18,0,0],1);
  b.ell([.002,-.020,.162],[id===3?.030:.025,.024,.024],blend(skin,'#d68973',.22),null,1);
  for(const s of [-1,1])b.ell([s*.016,-.028,.168],[.008,.005,.006],blend(skin,'#ac6d5b',.40),null,3);
  if(c.beard){
    b.ell([0,-.112,.084],[.104,.053,.063],hair,null,1);
    for(const s of [-1,1])b.ell([s*.072,-.084,.108],[.036,.051,.030],hair,[0,s*.25,s*.43]);
  }
  if(id===0||id===2||id===5){
    b.ell([0,-.081,.151],[.043,.023,.011],'#65413d',[.04,0,0],1);
    b.ell([0,-.075,.160],[.030,.0065,.005],'#f6dfc3',null,0);
    b.ell([.001,-.092,.159],[.020,.006,.0035],'#ce796f',null,3);
  }else{
    b.line([[-.040,-.072,.143],[-.020,-.082,.150],[.008,-.083,.154],[.030,-.079,.148],[.040,-.071,.143]],
       .0056,'#894f49',5);
  }
  if(c.freckles||id===1)for(const s of [-1,1])for(let i=0;i<4;i++){
    b.ell([s*(.061+i*.010),-.042+(i%2)*.010,.136-i*.0044],[.0028,.0031,.003],blend(skin,'#9b5b40',.64),null,3);
  }
  for(const s of [-1,1]){
    b.ell([s*.125,.039,-.040],[.043,.094,.084],hair);
    if(c.braid)for(let k=0;k<4;k++){
      b.ell([s*(.147+.008*Math.sin(k*2)),-.042-k*.042,-.030+.009*Math.sin(k)], [.037-k*.004,.040,.034-k*.003],hair,[0,0,s*.27]);
      if(k===3)b.ell([s*.149,-.194,-.029],[.024,.012,.022],c.stripe,null,3);
    }
    if(c.bob)b.ell([s*.130,-.061,-.055],[.050,.092,.057],hair,[0,0,-s*.16]);
  }
  if(c.curl){
    for(let i=0;i<11;i++){const a=i/10*Math.PI,r=.14;
      b.ell([r*Math.cos(a),.089+.012*Math.sin(i*2),.016+.114*Math.sin(a)],[.034,.029,.026],hair,null,0);}
  }else{
    for(let j=0;j<3;j++)b.ell([-.107+j*.035,.079+j*.007,.098+j*.014],[.027,.049,.026],hair,[.06,0,-.56]);
  }
  // Layered ribbing, stitched badge, two rows of knit chevrons and wool pom.
  const hat=c.hat,rim=blend(hat,'#332f32',.15);
  b.ell([0,.146,-.007],[.161,.135,.151],hat,[0,0,id%2?.04:-.05],1);
  b.ringProfile([[.15,.090,.139,0],[.164,.100,.152,0],[.163,.153,.151,0],[.154,.160,.145,0]],
    [rim,hat,rim],16);
  for(let i=0;i<18;i++){
    const a=TAU*i/18;
    b.cylinder([.163*Math.sin(a),.105,.151*Math.cos(a)],[.164*Math.sin(a),.143,.152*Math.cos(a)],
      .0030,blend(hat,white,.21),.0034,4);
  }
  for(let i=0;i<7;i++){
    const a=-1.24+i*.41,px=.148*Math.sin(a),pz=.141*Math.cos(a);
    b.line([[px-.011*Math.cos(a),.183,pz+.011*Math.sin(a)],[px,.173,pz+.003],
      [px+.012*Math.cos(a),.184,pz-.012*Math.sin(a)]],.0042,c.lining,4);
  }
  b.box([.055,.128,.145],[.044,.030,.011],c.lining,[0,.32,0]);
  b.ell([.057,.128,.151],[.008,.010,.005],c.stripe,null,3);
  if(id!==3&&id!==7){
    const tip=[id%2?-.022:.022,.275,-.016];
    b.ell(tip,[.054,.054,.052],c.stripe,null,0);
    for(let i=0;i<5;i++){const a=i*TAU/5;
      b.ell([tip[0]+.031*Math.sin(a),tip[1]+.015*Math.sin(a*2),tip[2]+.03*Math.cos(a)],[.027,.029,.024],c.stripe,null,3);}
  }else{
    b.ell([0,.143,.041],[.162,.021,.153],hat,[.05,0,0],1);
  }
}
const strokes={
  П:[[0,0,0,1],[0,1,.85,1],[.85,1,.85,0]],Р:[[0,0,0,1],[0,1,.63,1],[.63,1,.86,.82],[.86,.82,.86,.65],[.86,.65,.66,.48],[.66,.48,0,.48]],
  Е:[[0,0,0,1],[0,1,.85,1],[0,.52,.70,.52],[0,0,.86,0]],С:[[.82,1,.21,1],[.21,1,0,.78],[0,.78,0,.23],[0,.23,.21,0],[.21,0,.82,0]],
  А:[[-.02,0,.35,1],[.35,1,.52,1],[.52,1,.89,0],[.13,.37,.75,.37]]
};
function pressLabel(b,y,z,h,flip=false){
  const step=h*.88,col='#f9f4d8';
  for(let k=0;k<6;k++){
    const letter='ПРЕССА'[k],x=(-2.5+k)*step-h*.34;
    for(const [x0,y0,x1,y1] of strokes[letter]){
      const ax=x+x0*h*.67,bx=x+x1*h*.67,ay=y+y0*h,by=y+y1*h;
      const dx=bx-ax,dy=by-ay,l=Math.hypot(dx,dy),nx=-dy/l*h*.062,ny=dx/l*h*.062;
      const dir=flip?-1:1;
      b.face([[dir*(ax+nx),ay+ny,z],[dir*(ax-nx),ay-ny,z],[dir*(bx-nx),by-ny,z],[dir*(bx+nx),by+ny,z]],col);
    }
  }
}
function uniform(b,c,id){
  const coat=c.coat,stripe=c.stripe,pants=c.pants,press=c.kind==='press';
  for(const s of [-1,1]){
    const x=s*(id===5?.124:.108),z=s*(id%2?.020:.039);
    b.ell([x,.061,z+.030],[.090,.061,.147],'#37434a',[0,s*.14,0],1);
    b.ell([x,.103,z+.023],[.085,.087,.134],blend(pants,'#2c3437',.38),[0,s*.14,0],1);
    b.ell([x,.069,z+.105],[.083,.039,.061],blend(pants,'#817765',.31));
    b.box([x,.157,z+.083],[.107,.018,.032],c.lining,[.15,0,s*.05]);
    const hip=[s*.100,.688,-.012],knee=[x+s*.015,.366,z+.037],boot=[x,.131,z];
    b.cylinder(boot,knee,.078,pants,.079,10);b.cylinder(knee,hip,.084,pants,.104,10);
    b.ell(knee,[.085,.079,.081],pants,null,0);
    b.line([[x+s*.066,.211,z+.046],[x+s*.081,.339,z+.048],[s*.165,.565,.043]],.011,blend(pants,white,.16),5);
    b.box([x,.192,z+.066],[.118,.026,.023],blend(pants,ink,.19),[.11,0,0]);
  }
  b.ell([0,.667,-.01],[.201,.119,.133],pants,null,1);
  const c0=blend(coat,'#172d33',.17),c1=blend(coat,white,.085);
  b.ringProfile([[.172,.655,.121],[.207,.674,.140],[.211,.722,.145],[.198,.747,.133],[.211,.769,.148],
    [.218,.831,.146],[.207,.856,.139],[.219,.897,.151],[.226,.958,.151],[.219,.984,.145],[.227,1.017,.143],
    [.214,1.064,.134],[.169,1.105,.122],[.103,1.124,.097]],
    [c0,c0,coat,c0,coat,c0,coat,c1,c1,coat,coat,stripe,c0],16);
  b.ell([0,1.134,.003],[.094,.083,.086],c.skin,null,1);
  b.ell([0,1.101,-.008],[.166,.072,.135],press?c.coat:stripe,null,1);
  for(const s of [-1,1]){
    b.line([[s*.094,.758,.126],[s*.149,.806,.111],[s*.166,.848,.095]],.010,c.lining,5);
    b.line([[s*.104,.752,.130],[s*.120,.761,.131]],.008,orange,5);
  }
  b.line([[0,.684,.143],[0,.831,.148],[0,.962,.151],[0,1.069,.132]],.008,press?dark:white,5);
  b.box([.010,.953,.156],[.014,.042,.011],dark,[0,0,-.20]);
  if(press){
    const vest=id===3?'#d28e4b':'#9ba878',trim='#e1ddaa';
    for(const s of [-1,1]){
      const points=[[s*.199,.726,.094],[s*.008,.719,.157],[s*.008,.981,.157],[s*.077,1.087,.115],[s*.165,1.075,.079],[s*.138,1.015,.113],[s*.190,.908,.093]];
      if(s>0)points.reverse();
      b.face(points,vest);
      b.line([[s*.181,.752,.113],[s*.061,.749,.152],[s*.016,.752,.158]],.012,trim,5);
      b.box([s*.101,.821,.143],[.105,.073,.021],blend(vest,ink,.13),[0,s*.23,0]);
    }
    b.box([0,.969,.154],[.273,.069,.023],'#224948');
    pressLabel(b,.950,.167,.0435);
    b.box([0,.950,-.149],[.278,.081,.017],'#224948');
    pressLabel(b,.928,-.1585,.044,true);
  }else{
    b.box([-.105,.969,.145],[.073,.066,.015],c.lining,[0,-.2,0]);

    const side=id%2?1:-1;
    b.box([side*.071,1.008,.141],[.073,.143,.030],stripe,[.012,.11,side*.17]);
    for(let i=0;i<3;i++)b.box([side*.078+(i-1)*.018,.932,.154],[.010,.031,.011],c.lining,[0,0,side*.15]);
  }
}
function locations(c,side,id){
  const shoulder=[side*.187,1.046,.001];
  if(c.kind==='press'){
    return {shoulder,elbow:[side*(side>0?.279:.265),.994,side>0?.143:.136],
      wrist:side>0?[.158,1.208,.235]:[-.042,1.169,.325]};}
  if(c.kind==='scarf')return {shoulder,elbow:[side*.316,1.013,.071],
    wrist:[side*.397,1.186+side*.060,.140]};
  if(c.kind==='flag'){
    if(side===(id===4?-1:1))return {shoulder,elbow:[side*.302,1.165,.079],wrist:[side*.367,1.378,.121]};
    return {shoulder,elbow:[side*.317,1.086,.092],wrist:[side*.346,1.263,.187]};
  }
  return {shoulder,elbow:[side*.251,.990,.116],wrist:[side*.099,1.143,.256]};
}
function arms(b,c,side,id){
  const {shoulder,elbow,wrist}=locations(c,side,id);
  const line=(a,d,t)=>a.map((v,i)=>v+(d[i]-v)*t);
  b.ell(shoulder,[.080,.079,.093],c.coat,null,0);
  b.cylinder(shoulder,elbow,.083,c.coat,.072,9);
  b.ell(elbow,[.075,.075,.075],c.coat);
  const cuff=line(elbow,wrist,.85);
  b.cylinder(elbow,cuff,.075,c.coat,.058,9);
  b.cylinder(line(elbow,wrist,.57),line(elbow,wrist,.67),.067,c.stripe,.065,9);
  b.cylinder(cuff,wrist,.061,blend(c.coat,ink,.29),.058,9);
  b.ell(wrist,[.054,.058,.050],c.kind==='press'?'#394847':c.stripe,[.12,0,-side*.19]);
  b.ell([wrist[0]-side*.037,wrist[1]+.014,wrist[2]+.025],[.023,.031,.022],
    c.kind==='press'?'#394847':c.stripe,[0,0,-side*.4],3);
  if(c.kind==='press'&&side>0)
    b.ell([wrist[0]-.043,wrist[1]+.038,wrist[2]+.015],[.027,.013,.012],c.skin,[0,-.21,0],3);
}
function heldScarf(b,c){
  const p=(t,h)=>[(t-.5)*.81,1.183+(t-.5)*.12-.083*Math.sin(t*Math.PI)+h,.139+.016*Math.sin(t*TAU+.5)];
  for(let i=0;i<14;i++){
    const a=i/14,d=(i+1)/14;
    const shade=i===1||i===12||i===4||i===9?c.stripe:i<3||i>10?c.lining:c.coat;
    b.face([p(a,0),p(d,0),p(d,.080),p(a,.080)],shade);
    b.face([p(a,.060),p(d,.060),p(d,.068),p(a,.068)],c.lining);
  }
  for(const s of [-1,1]){
    const x=s*.40,y=1.183+.06*s;
    b.box([x+s*.019,y-.045,.139],[.077,.140,.028],c.stripe,[0,0,s*.16]);
    for(let i=0;i<4;i++)b.cylinder([x+s*.026+(i-1.5)*.016,y-.099,.139],
      [x+s*.040+(i-1.5)*.016,y-.147,.145],.0042,i%2?c.lining:c.stripe,.0035,4);
  }

}
function heldCamera(b,c,id){
  const cx=.075,cy=1.246,cz=.246;
  b.box([cx,cy,cz],[.205,.127,.097],'#233745');
  b.box([cx+.077,cy,cz+.015],[.063,.139,.118],'#26353d');
  b.box([cx,cy+.071,cz-.002],[.078,.032,.066],'#3e5158');
  b.box([cx-.059,cy+.059,cz-.028],[.055,.019,.045],'#657575');
  b.box([cx+.075,cy+.074,cz+.008],[.030,.018,.022],orange);
  for(const [z,r,shade,len] of [[.285,.057,'#263941',.058],[.336,.063,'#48575a',.038],
    [.371,.068,'#384b52',.043],[.408,.067,'#af9e79',.013],[.418,.062,'#223944',.011],
    [.426,.052,'#487781',.005]]){
    b.cylinder([cx-.030,cy,z],[cx-.030,cy,z+len],r,shade,r,14);
  }
  b.ell([cx-.042,cy+.017,.433],[.016,.005,.0028],'#aedbd4',[0,0,.37],3);
  b.box([cx-.068,cy+.031,cz+.053],[.035,.015,.006],white);
  if(id===7){
    b.ell([cx+.012,cy+.115,cz],[.028,.024,.064],'#686b68',null,0);
    b.cylinder([cx+.012,cy+.063,cz],[cx+.012,cy+.103,cz],.009,'#273b3b');
  }
  b.line([[-.058,1.26,.224],[-.103,1.085,.181],[-.07,1.036,.161],[.079,1.062,.164],[.15,1.201,.218]],.0078,'#393c3e',5);
}
function flagPole(b,c,s){
  b.cylinder([s*.343,1.278,.115],[s*.405,1.619,.117],.0096,'#c29f6a',.0074,8);
  b.ell([s*.405,1.618,.117],[.014,.014,.014],c.lining,null,3);
}
function pennant(b,c,s){
  const p=(t,h)=>[s*(t*.269),h*(1-.39*t)-.027*t,.020*Math.sin(t*TAU+.12)+.035*t];
  for(let i=0;i<7;i++){
    const a=i/7,d=(i+1)/7;
    b.face([p(a,-.135),p(d,-.135),p(d,-.003),p(a,-.003)],i<2?c.lining:c.coat);
    b.face([p(a,-.134),p(d,-.134),p(d,-.115),p(a,-.115)],c.stripe);
  }

}
function part(variant,id,key,pivot,draw){
  const name='crew-'+variant.kind+'-'+id+'-'+key;
  if(!templates.has(name)){
    const b=batch();draw(b);
    const geo=b.build();geo.translate(-pivot[0],-pivot[1],-pivot[2]);templates.set(name,geo);
  }
  const m=new T.Mesh(templates.get(name),cloth);
  m.position.set(...pivot);m.name=name;m.castShadow=true;m.receiveShadow=true;return m;
}
let sequence=0;
export function makeCrew(variant=0){
  const id=typeof variant==='string'&&Object.hasOwn(seats,variant)?seats[variant]:
    ((Math.trunc(Number(variant)||0)%variants.length)+variants.length)%variants.length;
  const c=variants[id],object=new T.Group(),spine=new T.Group();
  object.name='supporter-'+c.kind+'-'+id;object.userData.role=c.kind;object.userData.variant=id;object.add(spine);
  const piece=(key,pivot,fn)=>part(c,id,key,pivot,fn);
  const coat=piece('uniform',[0,0,0],b=>uniform(b,c,id));spine.add(coat);
  const head=piece('face',[0,0,0],b=>faceModel(b,c,id));
  const headHeight=1.301+(id%3)*.008;head.position.set(0,headHeight,0);spine.add(head);
  const rigged=c.kind==='press'||c.kind==='scarf', rigPivot=[0,1.045,0];
  const shoulders=[];let yoke,flag=null;
  if(rigged){
    yoke=piece('both-arms-prop',rigPivot,b=>{
      arms(b,c,-1,id);arms(b,c,1,id);
      if(c.kind==='press')heldCamera(b,c,id);else heldScarf(b,c);
    });
    spine.add(yoke);
  }else{
    for(const s of [-1,1]){
      const shoulder=locations(c,s,id).shoulder,holdsFlag=c.kind==='flag'&&s===(id===4?-1:1);
      const arm=piece('arm'+s,shoulder,b=>{arms(b,c,s,id);if(holdsFlag)flagPole(b,c,s);});
      spine.add(arm);shoulders.push(arm);
      if(holdsFlag){
        flag=piece('pennant',[0,0,0],b=>pennant(b,c,s));
        flag.position.set(s*.405-shoulder[0],1.604-shoulder[1],.116-shoulder[2]);
        arm.add(flag);
      }
    }
  }
  // Separate seeds stop identical jackets in a distant row from moving in unison.
  const instance=sequence++, phase=((instance*.61803398875+id*.2391)%1)*TAU, tempo=1.83+(id%3)*.13+.075*(instance%5);
  function update(time,excitement=0,motion=true){
    const t=motion&&Number.isFinite(time)?time:0;
    const gain=motion?Math.max(0,Math.min(1,Number(excitement)||0)):0;
    const s=motion?Math.sin(t*tempo+phase):0;
    const slow=motion?Math.sin(t*.86+phase*.93):0;
    const beat=motion?Math.sin(t*(c.kind==='clap'?4.16:2.52)+phase):0;
    const strength=motion?(.18+.82*gain):0;
    // The feet remain planted. Sway is a small weight shift around the soles.
    spine.rotation.z=.010*slow*(.5+strength);
    head.position.y=headHeight+(motion?.0045*(.5+strength)*s:0);
    head.rotation.set((c.kind==='press'?-.046:.017)+.029*slow*strength,
      (c.kind==='press'?.022:.038)*Math.sin(id*2.35)+s*(c.kind==='press'?.073:.13)*(.32+strength),
      .018*Math.sin(id*1.1)+slow*.033*strength);
    if(c.kind==='press'){
      // Lens, shutter hand and supporting hand track the same optical axis.
      yoke.rotation.set(-.018+.046*s*(.42+gain),slow*(.048+.073*gain),.012*beat*strength);
    }else if(c.kind==='scarf'){
      yoke.rotation.set(-.065+beat*.102*strength,slow*.033*strength,.07*s*strength);
      yoke.position.y=rigPivot[1]+(motion?.011*(1+beat)*strength:0);
    }else if(c.kind==='clap'){
      for(let i=0;i<2;i++){
        const side=i?1:-1,close=.5+.5*beat;
        shoulders[i].rotation.set(-.068-.047*s*strength,-side*(.011+.16*strength+.17*close*strength),
          side*(.012+close*.018*strength));
      }
    }else{
      for(let i=0;i<2;i++){
        const side=i?1:-1,flagHand=side===(id===4?-1:1);
        shoulders[i].rotation.set(-.035+.067*(flagHand?beat:s)*strength,
          side*.048*slow*strength,side*(flagHand?.068+.210*s*strength:-.025+.075*beat*strength));
      }
      flag.rotation.y=.12+(.12*s+.23*beat)*strength;
      flag.rotation.x=.066*slow*strength;
    }
  }
  update(0,0,false);
  return {object,update};
}
