// A depth-buffer renderer for devices that decline GPU contexts. It projects the same live
// Three.js meshes, camera and level collision positions as the WebGL renderer.
import {Matrix4,Frustum,Sphere} from '../vendor/three/three.module.min.js';
const palette=Array.from({length:1025},(_,i)=>Math.min(255,Math.round(255*Math.pow(i/600,1/2.2))));
const gamma=n=>palette[Math.max(0,Math.min(1024,Math.round(n*600)))];
const rgb=(r,g,b)=>(255<<24)|(b<<16)|(g<<8)|r;
const colorCache=new WeakMap();
function colorsFor(o){
  const g=o.geometry,mat=o.material;let bucket=colorCache.get(g);if(!bucket){bucket=new WeakMap();colorCache.set(g,bucket)}if(bucket.has(mat))return bucket.get(mat);
  const pos=g.attributes.position,col=g.attributes.color,n=g.attributes.normal,lit=!mat.isMeshBasicMaterial,base=mat.color||{r:1,g:1,b:1},out=new Uint32Array(pos.count);
  for(let i=0;i<pos.count;i++){
    const light=lit&&n?.count? .56+.59*Math.max(-.18,-.55*n.getX(i)+.72*n.getY(i)-.23*n.getZ(i)):1;
    out[i]=rgb(gamma((col?col.getX(i):1)*base.r*light),gamma((col?col.getY(i):1)*base.g*light),gamma((col?col.getZ(i):1)*base.b*light));
  }bucket.set(mat,out);return out;
}
const panoramas=new WeakMap(),screenTextures=new WeakMap();
function skyPixels(tex){
  if(panoramas.has(tex))return panoramas.get(tex);const c=document.createElement('canvas');c.width=Math.min(2560,tex.image.naturalWidth||1280);c.height=Math.round(c.width*.5);
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(tex.image,0,0,c.width,c.height);
  const out={pixels:new Uint32Array(ctx.getImageData(0,0,c.width,c.height).data.buffer),w:c.width,h:c.height};panoramas.set(tex,out);return out;
}
export function softwareRenderer(canvas){
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Не удалось создать графическую поверхность.');
  let limit=860,W=0,H=0,framebuffer,depth,buffer,sky,points=new Float32Array(0),shaded=new Uint32Array(0);
  const fogMix=new Float32Array(451);let lastDensity=-1,fogR=0,fogG=0,fogB=0;
  function readAtmosphere(fog){
    const density=fog?.density||0;
    if(lastDensity!==density){for(let d=0;d<fogMix.length;d++)fogMix[d]=1-Math.exp(-((density*d)**2));lastDensity=density}
    if(fog){const tint=fog.color.getHex();fogR=tint>>>16;fogG=(tint>>>8)&255;fogB=tint&255}
  }
  const vp=new Matrix4(),mvp=new Matrix4(),frustum=new Frustum(),sphere=new Sphere();
  function resize(w,h){if(w===W&&h===H)return;W=canvas.width=w;H=canvas.height=h;framebuffer=ctx.createImageData(w,h);buffer=new Uint32Array(framebuffer.data.buffer);depth=new Float32Array(w*h);sky=new Uint32Array(h);
    for(let i=0;i<h;i++){const f=Math.min(1,i/h*1.6);sky[i]=rgb(97+Math.round(104*f),164+Math.round(65*f),199+Math.round(41*f))}}
  function paintSky(tex,camera,rotation){
    const env=skyPixels(tex),m=camera.matrixWorld.elements,proj=camera.projectionMatrix.elements;
    function uv(x,py){const px=(2*x/W-1)/proj[0],rx=m[0]*px+m[4]*py-m[8],ry=m[1]*px+m[5]*py-m[9],rz=m[2]*px+m[6]*py-m[10];return [env.w*(.5+(Math.atan2(rz,rx)+rotation)/(2*Math.PI)),env.h*(.5-Math.atan2(ry,Math.hypot(rx,rz))/Math.PI)]}
    for(let y=0;y<H;y++){const py=(1-2*(y+.5)/H)/proj[5];let [u,v]=uv(.5,py);
      for(let x=0;x<W;x+=24){const n=Math.min(24,W-x),[u1,v1]=uv(x+n+.5,py);let du=u1-u;if(du>env.w/2)du-=env.w;else if(du< -env.w/2)du+=env.w;du/=n;const dv=(v1-v)/n;
        for(let j=0;j<n;j++,u+=du,v+=dv){const ix=((u|0)+env.w*2)%env.w,iy=Math.max(0,Math.min(env.h-1,v|0));buffer[y*W+x+j]=env.pixels[iy*env.w+ix]}u=u1;v=v1;}}
  }
  function softShadow(o){
    const m=mvp.multiplyMatrices(vp,o.matrixWorld).elements,w=m[15];if(w<.18)return;const rx=o.geometry.parameters.width*.5;
    const sx=(1+m[12]/w)*W*.5,sy=(1-m[13]/w)*H*.5;
    function axis(i){const ww=w+m[i+3]*rx;return [(1+(m[12]+m[i]*rx)/ww)*W*.5-sx,(1-(m[13]+m[i+1]*rx)/ww)*H*.5-sy]}
    const [ax,ay]=axis(0),[bx,by]=axis(4),det=ax*by-ay*bx;if(Math.abs(det)<.5)return;
    const dx=Math.abs(ax)+Math.abs(bx),dy=Math.abs(ay)+Math.abs(by);
    for(let y=Math.max(0,sy-dy|0);y<Math.min(H,sy+dy+1);y++)for(let x=Math.max(0,sx-dx|0);x<Math.min(W,sx+dx+1);x++){
      const a=((x-sx)*by-(y-sy)*bx)/det,b=((y-sy)*ax-(x-sx)*ay)/det,r=a*a+b*b;if(r>=1)continue;
      const pixel=y*W+x,z=1/(w+m[3]*a*rx+m[7]*b*rx);if(depth[pixel]>z+.00015)continue;
      const k=.35*(1-r)**2,old=buffer[pixel];buffer[pixel]=rgb((old&255)*(1-k)|0,((old>>>8)&255)*(1-k*.78)|0,((old>>>16)&255)*(1-k*.55)|0);
    }
  }
  // Sample groomer grooves in ground UV space. They stay anchored as the camera moves.
  const corduroy=new Uint8Array(128*128);
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const grain=((x*29 ^ y*71 ^ x*y*17)&7)/7;
    const ridges=.5+.5*Math.cos(x*Math.PI/6.4+.22*Math.sin(y*Math.PI/64));
    corduroy[y*128+x]=Math.round(11*ridges+3*grain);
  }
  function tri(ax,ay,az,bx,by,bz,cx,cy,cz,color,cb=color,cc=color,uv=null,finish=null){
    const den=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(den)<.05)return;
    const xmin=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),xmax=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)-.5));if(xmin>xmax)return;
    const ymin=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),ymax=Math.min(H-1,Math.floor(Math.max(ay,by,cy)-.5));if(ymin>ymax)return;
    const dbx=(cy-ay)/den,dby=(ax-cx)/den,dcx=(ay-by)/den,dcy=(bx-ax)/den;
    let br=((xmin+.5-ax)*(cy-ay)-(ymin+.5-ay)*(cx-ax))/den,cr=((bx-ax)*(ymin+.5-ay)-(by-ay)*(xmin+.5-ax))/den;
    const smooth=(uv||((cb!==color||cc!==color)&&Math.abs(den)>24)),r=color&255,g=(color>>>8)&255,bl=(color>>>16)&255;
    const dr1=(cb&255)-r,dr2=(cc&255)-r,dg1=((cb>>>8)&255)-g,dg2=((cc>>>8)&255)-g,db1=((cb>>>16)&255)-bl,db2=((cc>>>16)&255)-bl;
    for(let y=ymin;y<=ymax;y++,br+=dby,cr+=dcy){let b=br,c=cr;for(let x=xmin,i=y*W+xmin;x<=xmax;x++,i++,b+=dbx,c+=dcx){
      if(b<0||c<0||b+c>1)continue;const z=az+b*(bz-az)+c*(cz-az);if(z<=depth[i])continue;depth[i]=z;
      if(finish?.rgba&&uv){const wa=(1-b-c)*az,wb=b*bz,wc=c*cz,u=(wa*uv[0]+wb*uv[2]+wc*uv[4])/z,v=(wa*uv[1]+wb*uv[3]+wc*uv[5])/z;const tx=Math.max(0,Math.min(finish.w-1,Math.floor(u*finish.w))),ty=Math.max(0,Math.min(finish.h-1,Math.floor((1-v)*finish.h)));buffer[i]=finish.pixels[ty*finish.w+tx];continue}
      if(!smooth){buffer[i]=color;continue}
      let grain=0;if(uv&&z>.025){const wa=(1-b-c)*az,wb=b*bz,wc=c*cz;
        const u=(wa*uv[0]+wb*uv[2]+wc*uv[4])/z,v=(wa*uv[1]+wb*uv[3]+wc*uv[5])/z;
        const strength=Math.min(1,(z-.025)*13),texel=((Math.floor(v*128)&127)<<7)+(Math.floor(u*128)&127);
        if(finish){grain=(255-finish[texel*4])*.46*strength}
        else{grain=corduroy[texel]*strength;}
      }
      buffer[i]=rgb(Math.max(0,r+b*dr1+c*dr2-grain)|0,Math.max(0,g+b*dg1+c*dg2-grain*.83)|0,Math.max(0,bl+b*db1+c*db2-grain*.59)|0)
    }}

  }
  function draw(o){if(!o.isMesh||o.material.isShaderMaterial||o.userData.shadow)return;const geom=o.geometry;
    if(o.frustumCulled){if(!geom.boundingSphere)geom.computeBoundingSphere();sphere.copy(geom.boundingSphere).applyMatrix4(o.matrixWorld);if(!frustum.intersectsSphere(sphere))return}
    const pos=geom.attributes.position,arr=pos.array,index=geom.index?.array,matColors=colorsFor(o),count=pos.count;
    if(points.length<count*5){points=new Float32Array(count*5);shaded=new Uint32Array(count)}const m=mvp.multiplyMatrices(vp,o.matrixWorld).elements;
    for(let n=0,i=0;n<count;n++,i+=3){const x=arr[i],y=arr[i+1],z=arr[i+2],a=points,off=5*n;
      const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],w=m[3]*x+m[7]*y+m[11]*z+m[15];const source=matColors[n],fog=fogMix[Math.min(450,Math.max(0,w|0))];
      if(fog>.01){const r=source&255,g=(source>>>8)&255,b=(source>>>16)&255;shaded[n]=rgb((r+(fogR-r)*fog)|0,(g+(fogG-g)*fog)|0,(b+(fogB-b)*fog)|0)}
      else shaded[n]=source;
      a[off+2]=w;a[off+3]=cx;a[off+4]=cy;a[off]=W*.5*(1+cx/w);a[off+1]=H*.5*(1-cy/w)}
    let finish=geom.userData.raceFinish?o.material.map.image.data:null;if(o.userData.chatScreen){const tex=o.material.map;let cached=screenTextures.get(tex);if(!cached||cached.version!==tex.version){const c=tex.image;cached={version:tex.version,rgba:true,w:c.width,h:c.height,pixels:new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)};screenTextures.set(tex,cached)}finish=cached}
    const end=index?index.length:count,p=points,uv=geom.userData.piste||finish?geom.attributes.uv.array:null;
    for(let i=0;i<end;i+=3){const na=index?index[i]:i,nb=index?index[i+1]:i+1,nc=index?index[i+2]:i+2,a=na*5,b=nb*5,c=nc*5,wa=p[a+2],wb=p[b+2],wc=p[c+2];
      if(wa<=.14&&wb<=.14&&wc<=.14)continue;const v=shaded[na];
      if(wa>.14&&wb>.14&&wc>.14){tri(p[a],p[a+1],1/wa,p[b],p[b+1],1/wb,p[c],p[c+1],1/wc,v,shaded[nb],shaded[nc],uv?[uv[na*2],uv[na*2+1],uv[nb*2],uv[nb*2+1],uv[nc*2],uv[nc*2+1]]:null,finish);continue}
      // Clip triangles crossing the near plane before perspective division.
      const clipped=[];let last=c;
      for(const cur of [a,b,c]){const w0=p[last+2],w1=p[cur+2];if((w0>.14)!==(w1>.14)){const f=(.14-w0)/(w1-w0);clipped.push([W*.5*(1+(p[last+3]+(p[cur+3]-p[last+3])*f)/.14),H*.5*(1-(p[last+4]+(p[cur+4]-p[last+4])*f)/.14),1/.14])}if(w1>.14)clipped.push([p[cur],p[cur+1],1/w1]);last=cur}for(let j=1;j<clipped.length-1;j++)tri(...clipped[0],...clipped[j],...clipped[j+1],v);
    }
  }
  return {render(scene,camera,w,h){const start=performance.now(),s=Math.min(1,limit/Math.max(w,h));resize(Math.max(1,w*s|0),Math.max(1,h*s|0));depth.fill(0);readAtmosphere(scene.fog);scene.updateMatrixWorld();camera.updateMatrixWorld();if(scene.userData.panorama)paintSky(scene.userData.panorama,camera,scene.backgroundRotation.y);else for(let y=0;y<H;y++)buffer.fill(sky[y],y*W,(y+1)*W);vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(vp);const shadows=[];scene.traverseVisible(o=>{if(o.userData.shadow)shadows.push(o);else draw(o)});for(const shadow of shadows)softShadow(shadow);ctx.putImageData(framebuffer,0,0);const ms=performance.now()-start;if(ms>65&&limit>510)limit-=40;else if(ms<18&&limit<970)limit+=10},dispose(){},software:true};
}
