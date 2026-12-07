import * as T from '../vendor/three/three.module.min.js';

const textures = new Map();

// A continuous object-space projection keeps the weave and grains attached to the moving rig.
// Its stored luminance is shared by the GPU material and the depth-buffer renderer.
export function raceFinish(mesh, type){
  if(!textures.has(type)){
    const size=128, values=new Uint8Array(size*size*4);let seed=9217;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const grain=seed/4294967296;
      const pits=Math.sin(x*Math.PI/16+.6*Math.sin(y*Math.PI/16))*Math.cos(y*Math.PI/8);
      const rib=(x%8===0||y%8===0)?1:0;
      const value=type==='snow'?Math.round(234+16*grain+5*pits-(grain<.09?22:0)):
        Math.round(238+6*Math.cos(x*Math.PI/2)*Math.cos(y*Math.PI/2)-13*rib+8*grain);
      const offset=4*(y*size+x);
      values[offset]=values[offset+1]=values[offset+2]=value;values[offset+3]=255;
    }
    const map=new T.DataTexture(values,size,size);map.wrapS=map.wrapT=T.RepeatWrapping;
    map.colorSpace=T.SRGBColorSpace;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
    map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;textures.set(type,map);
  }
  const geo=mesh.geometry, pos=geo.attributes.position, uv=new Float32Array(pos.count*2);
  const isSnow=type==='snow';
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    uv[i*2]=(x+.63*z)*(isSnow?1.85:2.55);
    uv[i*2+1]=(y-.47*z)*(isSnow?1.85:2.55);
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  mesh.material.map=textures.get(type);mesh.material.bumpMap=mesh.material.map;
  mesh.material.bumpScale=isSnow?.007:.0025;mesh.material.roughness=isSnow?.86:.8;
  mesh.material.metalness=0;geo.userData.raceFinish=true;
}
