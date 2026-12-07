import * as T from '../vendor/three/three.module.min.js';
const maps=new Map();
function panorama(mode){if(!maps.has(mode)){const tex=new T.TextureLoader().load(mode==='descent'?'./day-env.webp':'./sunset-env.webp');tex.colorSpace=T.SRGBColorSpace;tex.mapping=T.EquirectangularReflectionMapping;maps.set(mode,tex)}return maps.get(mode)}
export function atmosphere(scene,mode){const tex=panorama(mode),horizon=scene.getObjectByName('alpine-horizon');return ()=>{if(tex.image?.complete&&tex.image.naturalWidth&&scene.background!==tex){horizon.visible=false;scene.background=tex;scene.environment=tex;scene.environmentIntensity=.34;scene.backgroundIntensity=.96;scene.backgroundRotation.y=mode==='hunt'?1.1:0;scene.userData.panorama=tex}}}
export function wake(){
  const capacity=42,positions=new Float32Array(capacity*3),sizes=new Float32Array(capacity),geo=new T.BufferGeometry();let cursor=0,lastD=-1;
  const particles=Array.from({length:capacity},()=>({age:1}));geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geo.setAttribute('size',new T.BufferAttribute(sizes,1).setUsage(T.DynamicDrawUsage));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{height:{value:640}},vertexShader:`attribute float size;uniform float height;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(height*size/max(.1,-p.z),0.,28.);}`,fragmentShader:`void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q)*4.;if(r>1.)discard;gl_FragColor=vec4(.9,.95,1.,.53*(1.-r)*(1.-r));}`});
  const obj=new T.Points(geo,mat);obj.frustumCulled=false;
  function update(g,dt,height){mat.uniforms.height.value=height;if(lastD<0||g.distance-lastD>.35){lastD=g.distance;for(const side of [-1,1]){
    const n=cursor%capacity,rand=Math.sin(n*81+g.distance)*.5+.5;particles[n]={x:g.x+side*.82,y:g.y+.18,z:g.z+.27,dx:side*(.7+rand*1.1),dy:.75+rand*.9,age:0};cursor++}}
    for(let i=0;i<capacity;i++){const p=particles[i];p.age+=dt;if(p.age>=.72){sizes[i]=0;continue}p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy-=2.7*dt;p.z+=dt*.28;positions[3*i]=p.x;positions[3*i+1]=p.y;positions[3*i+2]=p.z;sizes[i]=(.13+.32*p.age)*(1-p.age/.72)}geo.attributes.position.needsUpdate=true;geo.attributes.size.needsUpdate=true}
  return {obj,update,dispose(){geo.dispose();mat.dispose()}};
}
