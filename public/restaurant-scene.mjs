import {restaurantLayout} from './restaurant-layout.mjs';
import {pattyFrame} from './grill-seedance.mjs';

// HTML owns the accessible hit areas. The renderer only projects the food.
export async function createRestaurantScene(host,options={}){
 if(!options.simple){
  try{
   const probe=document.createElement('canvas'),gl=probe.getContext('webgl2');
   if(gl){gl.getExtension('WEBGL_lose_context')?.loseContext();const m=await import('./restaurant-webgl.mjs');return await m.createRestaurantWebGL(host,options);}
  }catch(error){console.info('Restaurant uses the compatible renderer:',error.message);}
 }
 return createRestaurantCanvas(host,options);
}

export async function createRestaurantCanvas(host,{reduced=false}={}){
 const base='/assets/game-v33/';
 const manifest=await fetch(base+'manifest.json').then(r=>{if(!r.ok)throw Error('Game textures unavailable');return r.json()});
 const pages=await Promise.all(manifest.pages.map(name=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=base+name})));
 const griddle=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src='/assets/game-v39/griddle.webp'});
 const canvas=document.createElement('canvas');canvas.className='grill-canvas';canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');host.prepend(canvas);
 let w=1,h=1,dpr=1,visible=true,lastGame,lastTime=0,lastKey='';
 const point=i=>restaurantLayout(w,h).positions[i];
 function resize(){w=host.clientWidth;h=host.clientHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);lastKey='';if(lastGame)draw(lastGame,lastTime);}
 function draw(game,time){lastGame=game;lastTime=time;if(!visible||!w||!h)return;
  const frames=game.slots.map(s=>game.status==='idle'?70:pattyFrame(s,game.speed,reduced));
  const animate=!reduced&&game.status==='playing';const key=frames.join(',')+game.status+game.protected+(animate?Math.floor(time*15):'');if(key===lastKey)return;lastKey=key;
  ctx.clearRect(0,0,w,h);ctx.drawImage(griddle,0,0,w,h);
  const size=Math.min(w*.34,h*.51);
  frames.forEach((f,i)=>{if(f<0)return;const p=point(i),tile=manifest.tile,cell=f%manifest.perPage;
   ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle='#080d0880';ctx.shadowColor='#050e0a90';ctx.shadowBlur=10;ctx.beginPath();ctx.ellipse(0,size*.15,size*.32,size*.14,0,0,Math.PI*2);ctx.fill();ctx.restore();
   ctx.drawImage(pages[Math.floor(f/manifest.perPage)],(cell%4)*tile,Math.floor(cell/4)*tile,tile,tile,p.x-size/2,p.y-size*.5,size,size);
   if(game.protected){ctx.strokeStyle='#c2f4d0';ctx.globalAlpha=.7;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y+size*.12,size*.37,size*.19,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
   if(animate&&['raw','ready','flipped','done'].includes(game.slots[i].state)){for(let j=0;j<3;j++){const phase=(time*.55+j*.33+i*.17)%1;ctx.strokeStyle=`rgba(255,244,218,${.22*(1-phase)})`;ctx.lineWidth=2;ctx.beginPath();const x=p.x+(j-1)*size*.12,y=p.y-size*.1-phase*size*.35;ctx.moveTo(x,y);ctx.bezierCurveTo(x-9,y-12,x+12,y-20,x,y-32);ctx.stroke();}}
  });
 }
 const ro=new ResizeObserver(resize);ro.observe(host);resize();
 return{canvas,kind:'restaurant-canvas',resize,project:point,setVisible(v){visible=v;lastKey=''},frame:draw,event(){lastKey=''},destroy(){ro.disconnect();canvas.remove()}};
}
