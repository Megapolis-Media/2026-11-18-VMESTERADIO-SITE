// Interactive compositing of native Seedance footage. No generated mesh fallback.
export const CLIP={fps:16,raw:[0,31],ready:[32,48],flip:[49,64],cooked:[65,86],burnt:[106,127]};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function pattyFrame(slot,speed=1,reduced=false){
 if(slot.state==='raw')return Math.round(clamp(slot.age/(1.9*speed),0,1)*31);
 if(slot.state==='ready')return 32+Math.floor(clamp(slot.age/3.8,0,1)*16);
 if(slot.state==='flipped')return reduced?65:49+Math.min(15,Math.floor(slot.age/.65*16));
 if(slot.state==='done')return 65+Math.floor(clamp(slot.age/3.8,0,1)*21);
 if(slot.state==='burnt')return 106+Math.min(21,Math.floor(slot.age*16));
 return -1;
}
export async function createGrillScene(host,{onTap,reduced=false}={}){
 const base='/assets/game-v33/',load=url=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Game image '+url));img.src=base+url;});
 const manifest=await fetch(base+'manifest.json').then(r=>{if(!r.ok)throw Error('Game manifest');return r.json()});
 const [grill,...pages]=await Promise.all([load('grill.webp'),...manifest.pages.map(load)]);
 const canvas=document.createElement('canvas');canvas.className='grill-canvas';canvas.setAttribute('aria-hidden','true');host.prepend(canvas);
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');
 let width=0,height=0,size=0,ox=0,oy=0,visible=true,lastGame=null,lastTime=0,frameKey='',pointerStart=null;
 const sparks=[];
 // Frame uses the same projected cooking positions as the generated appliance.
 function geometry(){width=host.clientWidth;height=host.clientHeight;const dpr=Math.min(2,devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);size=Math.min(width/.96,height/.72);ox=(width-size)/2;oy=(height-size*.72)/2-size*.16;frameKey='';}
 function point(i){const p=manifest.anchors[i];return{x:ox+p[0]*size,y:oy+p[1]*size};}
 function project(i){const p=point(i);return{x:p.x-size*.105,y:p.y-size*.035};}
 function drawPatty(index,frame,dy=0,opacity=1){if(frame<0)return;frame=clamp(frame,0,manifest.frames-1);const p=point(index),tile=manifest.tile,s=frame%manifest.perPage,sw=size*.323;
  ctx.save();ctx.translate(p.x,p.y+dy);ctx.rotate(-.14);ctx.globalAlpha=opacity;
  // Pure texture footprint. Shadow has no rectangular video bounds.
  if(dy===0){ctx.save();ctx.scale(1,.52);ctx.fillStyle='rgba(0,0,0,.22)';ctx.filter='blur(4px)';ctx.beginPath();ctx.ellipse(0,size*.015,size*.105,size*.09,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  ctx.drawImage(pages[Math.floor(frame/manifest.perPage)],(s%4)*tile,Math.floor(s/4)*tile,tile,tile,-sw/2,-sw*.555,sw,sw);ctx.restore();
 }
 function draw(game,time){if(!visible||!width||!height)return;lastGame=game;lastTime=time;
  const frames=game.slots.map(s=>game.status==='idle'?65:pattyFrame(s,game.speed,reduced));
  const active=sparks.some(s=>time-s.at<.55);const key=frames.join(',')+'|'+game.status+'|'+game.protected;
  if(key===frameKey&&!active)return;frameKey=key;ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(grill,ox,oy,size,size);
  // Back-to-front native footage, never an auto-playing shared game recording.
  [1,0,3,2].forEach(i=>drawPatty(i,frames[i]));
  for(const s of sparks){const p=(time-s.at)/.55;if(p<0||p>=1)continue;drawPatty(s.slot,70,-size*.15*p,1-p);}
  if(game.protected){ctx.save();ctx.strokeStyle='#00a77b';ctx.lineWidth=2;ctx.globalAlpha=.75;for(let i=0;i<4;i++){const p=point(i);ctx.beginPath();ctx.ellipse(p.x,p.y,size*.12,size*.065,-.14,0,Math.PI*2);ctx.stroke();}ctx.restore();}
 }
 const observer=new ResizeObserver(()=>{geometry();if(lastGame)draw(lastGame,lastTime)});observer.observe(host);geometry();
 function down(e){pointerStart={x:e.clientX,y:e.clientY};}
 function up(e){if(!pointerStart||Math.hypot(e.clientX-pointerStart.x,e.clientY-pointerStart.y)>12){pointerStart=null;return}pointerStart=null;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let found=-1,best=1;for(let i=0;i<4;i++){const p=point(i),d=((x-p.x)/(size*.135))**2+((y-p.y)/(size*.095))**2;if(d<best){best=d;found=i;}}if(found>=0)onTap?.(found);}
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',()=>pointerStart=null);
 return{canvas,kind:'seedance',resize:geometry,setVisible(v){visible=v;frameKey=''},project,frame:draw,event(e,time){if(e.type==='start'){sparks.length=0;frameKey=''}if(e.type==='serve'&&!reduced){sparks.push({slot:e.slot,at:time});if(sparks.length>8)sparks.shift();}frameKey='';},destroy(){observer.disconnect();canvas.remove();}};
}
