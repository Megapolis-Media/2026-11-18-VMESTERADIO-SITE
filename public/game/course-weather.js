import * as T from '../vendor/three/three.module.min.js';
const memo=new Map(),paint=new Map();
function material(color,glow=false){
  if(!paint.has(color))paint.set(color,glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.65,metalness:.1}));
  return paint.get(color)
}
function rod(group,a,b,r,color){const dir=new T.Vector3().subVectors(b,a),mesh=new T.Mesh(new T.CylinderGeometry(r,r,dir.length(),7),material(color));mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());group.add(mesh)}
function mesh(group,g,color,x,y,z,glow=false){const m=new T.Mesh(g,material(color,glow));m.position.set(x,y,z);group.add(m);return m}
export function windsock(){
  if(!memo.has('sock')){
    const root=new T.Group(),fabric=new T.Group();fabric.name='fabric';
    rod(root,new T.Vector3(),new T.Vector3(0,3.8,0),.055,'#3f5967');
    fabric.position.y=3.63;root.add(fabric);
    let radius=.28;for(let i=0;i<5;i++){const next=radius-.032,m=mesh(fabric,new T.CylinderGeometry(next,radius,.36,12,1,true),i%2?'#fff1c8':'#dd5628',.18+i*.36,-.045*i,0);m.rotation.z=-Math.PI*.50-.12;radius=next}
    memo.set('sock',root)
  }return memo.get('sock').clone(true)
}
export function floodlight(){
  if(!memo.has('light')){
    const root=new T.Group();rod(root,new T.Vector3(),new T.Vector3(0,6.6,0),.125,'#39495a');mesh(root,new T.BoxGeometry(.8,.46,.74),'#8c9cab',0,.23,0);
    mesh(root,new T.BoxGeometry(2.15,.88,.40),'#2d3e51',0,6.55,0);
    for(const x of [-.70,-.23,.23,.70]){const bulb=mesh(root,new T.CylinderGeometry(.21,.17,.13,10),'#ffedab',x,6.55,.23,true);bulb.rotation.x=Math.PI/2}
    memo.set('light',root)
  }return memo.get('light').clone(true)
}
