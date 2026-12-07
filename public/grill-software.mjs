// CPU projection of the same Three scene. Used only when WebGL is unavailable.
// No prerendered board: camera, geometry, hit testing and game objects are shared.
import * as T from './vendor/three/three.module.min.js';
export function createSoftwareRenderer(){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});
 if(!ctx)throw new Error('Canvas unavailable');
 let w=1,h=1,dpr=1,buffer,depthBuffer;const raster=document.createElement('canvas'),rctx=raster.getContext('2d');const cache=new WeakMap(),clip=new T.Matrix4(),model=new T.Matrix4(),inst=new T.Matrix4(),normalMatrix=new T.Matrix3(),point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color();
 const light=new T.Vector3(-.4,.85,.45).normalize(),rim=new T.Vector3(.75,.5,-.3).normalize();
 function data(g){if(cache.has(g))return cache.get(g);const p=g.attributes.position,n=g.attributes.normal,idx=g.index;const count=idx?idx.count:p.count,a=new Int32Array(count);for(let i=0;i<count;i++)a[i]=idx?idx.getX(i):i;const d={p,n,a,screen:new Float32Array(p.count*3)};cache.set(g,d);return d;}
 function screen(v){return v.project(activeCamera)}let activeCamera;
 function collect(mesh,matrix,faces){const material=mesh.material;if(Array.isArray(material)||!material?.visible||material.opacity===0||material.isShadowMaterial)return;
  // Texture billboards are rendered as soft particles below, not opaque polygons.
  if(material.isMeshBasicMaterial&&material.transparent)return;
  const {p,n,a,screen:s}=data(mesh.geometry);clip.multiplyMatrices(activeCamera.projectionMatrix,activeCamera.matrixWorldInverse).multiply(matrix);normalMatrix.getNormalMatrix(matrix);
  for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(clip);s[i*3]=(point.x+1)*w/2;s[i*3+1]=(1-point.y)*h/2;s[i*3+2]=point.z;}
  for(let k=0;k<a.length;k+=3){const ia=a[k],ib=a[k+1],ic=a[k+2],ai=ia*3,bi=ib*3,ci=ic*3;const ax=s[ai],ay=s[ai+1],bx=s[bi],by=s[bi+1],cx=s[ci],cy=s[ci+1];const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(area)<.025||(material.side!==T.DoubleSide&&area>=0))continue;const depth=(s[ai+2]+s[bi+2]+s[ci+2])/3;if(depth< -1||depth>1)continue;
   if(n){normal.set(n.getX(ia)+n.getX(ib)+n.getX(ic),n.getY(ia)+n.getY(ib)+n.getY(ic),n.getZ(ia)+n.getZ(ib)+n.getZ(ic)).applyMatrix3(normalMatrix).normalize();}else normal.set(0,1,0);
   const key=Math.max(0,normal.dot(light)),edge=Math.max(0,normal.dot(rim));let shade=.45+key*.57+edge*.13;if(material.map&&!material.transparent)shade*=.93+.07*Math.sin(k*17.31);
   color.copy(material.color||new T.Color(0xffffff)).multiplyScalar(shade);if(material.emissive){const e=material.emissiveIntensity*.3;color.r+=material.emissive.r*e;color.g+=material.emissive.g*e;color.b+=material.emissive.b*e;}if(material.metalness>.4)color.addScalar(Math.pow(key,18)*.3);
   color.convertLinearToSRGB();faces.push({ax,ay,bx,by,cx,cy,az:s[ai+2],bz:s[bi+2],cz:s[ci+2],depth,r:Math.min(255,Math.round(color.r*255)),g:Math.min(255,Math.round(color.g*255)),b:Math.min(255,Math.round(color.b*255)),opacity:material.opacity??1});
  }
 }
 return{domElement:canvas,kind:'software',setPixelRatio(v){dpr=1},setClearColor(){},setSize(x,y){const ratio=Math.min(1,880/x);w=Math.round(x*ratio);h=Math.round(y*ratio);canvas.width=w;canvas.height=h;canvas.style.width=x+'px';canvas.style.height=y+'px';raster.width=w;raster.height=h;buffer=rctx.createImageData(w,h);depthBuffer=new Float32Array(w*h);},dispose(){cache.clear?.();},render(scene,camera){activeCamera=camera;scene.updateMatrixWorld();camera.updateMatrixWorld();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
   // A broad, feathered ground contact belongs to the scene, never a video panel.
   point.set(0,0,0).applyMatrix4(scene.children[0].matrixWorld);screen(point);const sx=(point.x+1)*w/2,sy=(1-point.y)*h/2;ctx.save();ctx.translate(sx,sy);ctx.scale(w*.32,h*.13);const g=ctx.createRadialGradient(0,0,.08,0,0,1);g.addColorStop(0,'rgba(25,49,37,.2)');g.addColorStop(.5,'rgba(25,49,37,.08)');g.addColorStop(1,'rgba(25,49,37,0)');ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
   const faces=[],sprites=[];scene.traverseVisible(o=>{if(o.isMesh){if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,inst);model.multiplyMatrices(o.matrixWorld,inst);collect(o,model,faces);}}else collect(o,o.matrixWorld,faces);}else if(o.isSprite&&o.material.opacity>.001){point.setFromMatrixPosition(o.matrixWorld).project(camera);sprites.push({x:(point.x+1)*w/2,y:(1-point.y)*h/2,r:o.scale.x*h*.055,opacity:o.material.opacity});}});
   if(!buffer)return;buffer.data.fill(0);depthBuffer.fill(Infinity);const pixels=buffer.data;
   for(const f of faces){const minX=Math.max(0,Math.floor(Math.min(f.ax,f.bx,f.cx))),maxX=Math.min(w-1,Math.ceil(Math.max(f.ax,f.bx,f.cx))),minY=Math.max(0,Math.floor(Math.min(f.ay,f.by,f.cy))),maxY=Math.min(h-1,Math.ceil(Math.max(f.ay,f.by,f.cy)));const denom=(f.by-f.cy)*(f.ax-f.cx)+(f.cx-f.bx)*(f.ay-f.cy);if(!denom)continue;
    for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){const a=((f.by-f.cy)*(x+.5-f.cx)+(f.cx-f.bx)*(y+.5-f.cy))/denom,b=((f.cy-f.ay)*(x+.5-f.cx)+(f.ax-f.cx)*(y+.5-f.cy))/denom,c=1-a-b;if(a<0||b<0||c<0)continue;const z=a*f.az+b*f.bz+c*f.cz,offset=y*w+x;if(z>=depthBuffer[offset])continue;depthBuffer[offset]=z;const p=offset*4;pixels[p]=f.r;pixels[p+1]=f.g;pixels[p+2]=f.b;pixels[p+3]=255;}}
   rctx.putImageData(buffer,0,0);ctx.drawImage(raster,0,0);
   for(const s of sprites){const g=ctx.createRadialGradient(s.x,s.y,0,s.x,s.y,s.r);g.addColorStop(0,`rgba(209,224,218,${s.opacity*.8})`);g.addColorStop(1,'rgba(220,230,224,0)');ctx.fillStyle=g;ctx.fillRect(s.x-s.r,s.y-s.r,s.r*2,s.r*2);}
 }};
}
