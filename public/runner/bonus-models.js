import * as T from '../vendor/three/three.module.min.js';
// Original unbranded geometry; the two silhouettes remain distinct at a distance.
export function bonusModel(type){
  const g=new T.Group(),light=type==='lightning';g.name=light?'Скорость света':'Дополнительное время';
  const edge=new T.MeshStandardMaterial({color:light?'#ffc645':'#60f5ca',emissive:light?'#ff8b16':'#12c99d',emissiveIntensity:.8,metalness:.4,roughness:.22});
  const face=new T.MeshStandardMaterial({color:'#073748',roughness:.45,metalness:.25});
  const white=new T.MeshBasicMaterial({color:light?'#fff5b4':'#dffff6'});
  const ring=new T.Mesh(new T.TorusGeometry(.68,.075,8,40),edge);g.add(ring);
  if(light){
    const shape=new T.Shape();shape.moveTo(.12,.58);shape.lineTo(-.31,-.02);shape.lineTo(-.03,-.02);shape.lineTo(-.12,-.58);shape.lineTo(.35,.15);shape.lineTo(.06,.15);shape.closePath();
    const bolt=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.025}),white);bolt.position.z=-.08;g.add(bolt);
    const halo=new T.Mesh(new T.TorusGeometry(.86,.018,5,40),white);g.add(halo);
  }else{
    const dial=new T.Mesh(new T.CylinderGeometry(.63,.63,.17,36),face);dial.rotation.x=Math.PI/2;g.add(dial);
    const hand=(length,angle)=>{const h=new T.Mesh(new T.BoxGeometry(.055,length,.035),white);h.position.set(Math.sin(angle)*length/2,Math.cos(angle)*length/2,.12);h.rotation.z=-angle;g.add(h)};hand(.42,0);hand(.27,Math.PI/2);
    for(let i=0;i<12;i++){const a=i*Math.PI/6,tick=new T.Mesh(new T.BoxGeometry(.028,.075,.025),white);tick.position.set(Math.sin(a)*.52,Math.cos(a)*.52,.11);tick.rotation.z=-a;g.add(tick)}
    const cap=new T.Mesh(new T.BoxGeometry(.27,.12,.19),edge);cap.position.y=.79;g.add(cap);
    // Small plus symbol is part of the 3D collectible, never a brand mark.
    for(const [w,h] of [[.28,.07],[.07,.28]]){const plus=new T.Mesh(new T.BoxGeometry(w,h,.07),white);plus.position.set(.66,-.52,.16);g.add(plus)}
  }
  return g;
}
