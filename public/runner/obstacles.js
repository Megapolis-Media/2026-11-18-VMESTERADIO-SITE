import * as T from '../vendor/three/three.module.min.js';
import {obstacle} from '../game/champ-props.js';
const shapes=new Map();
export function winterObstacle(type){
  if(type==='ice')return obstacle('ice');
  if(!shapes.has(type)){
    const group=new T.Group(),material=new T.MeshStandardMaterial({color:'#a9c5d3',roughness:.92});
    const snow=(x,y,z,sx,sy,sz,color)=>{const m=new T.Mesh(new T.IcosahedronGeometry(1,2),material.clone());m.material.color.set(color);m.position.set(x,y,z);m.scale.set(sx,sy,sz);group.add(m)};
    if(type==='drift'){snow(0,.35,0,1.05,.6,.87,'#98b9ce');snow(-.22,.55,-.15,.85,.39,.61,'#d7e8ef');}
    else{snow(0,.78,0,.86,.78,.85,'#a4c7d7');snow(-.20,1.14,-.12,.62,.40,.65,'#e1eff0');}
    shapes.set(type,group);
  }
  return shapes.get(type).clone(true);
}
