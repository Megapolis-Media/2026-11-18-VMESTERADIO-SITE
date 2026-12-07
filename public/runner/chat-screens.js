import * as T from '../vendor/three/three.module.min.js';
import {center,snowHeight} from '../game/engine.js';
// Five reusable, world-space screens. Only the public, moderated feed is fetched.
export function chatScreens(scene,copy){
 let messages=[],cursor=0,lastPoll=0,busy=false,disposed=false;
 const screens=[];
 for(let i=0;i<5;i++){
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=576;const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}),mesh=new T.Mesh(new T.PlaneGeometry(10.2,5.74),material),group=new T.Group();
  mesh.userData.chatScreen=true;
  const poleMat=new T.MeshStandardMaterial({color:'#123d39',roughness:.5});const backing=new T.Mesh(new T.BoxGeometry(10.7,6.2,.25),poleMat);backing.position.y=6;mesh.position.set(0,6,.16);group.add(backing,mesh);
  for(const x of [-3.6,3.6]){const pole=new T.Mesh(new T.CylinderGeometry(.13,.2,6,6),poleMat);pole.position.set(x,3,0);group.add(pole)}scene.add(group);screens.push({canvas,texture,material,poleMat,group,slot:-999,version:0,t:0});
 }
 const wrap=(ctx,text,x,y,width,maxLines,size)=>{ctx.font=`600 ${size}px sans-serif`;let line='',n=0;for(const word of String(text).split(/\s+/)){const trial=line+word+' ';if(ctx.measureText(trial).width>width&&line){ctx.fillText(line,x,y+n*size*1.35);line=word+' ';n++;if(n>=maxLines-1)break}else line=trial}ctx.fillText(line.trim().slice(0,120),x,y+n*size*1.35)};
 function paint(s,msg){const c=s.canvas.getContext('2d');c.fillStyle='#073f38';c.fillRect(0,0,1024,576);c.fillStyle='#ff681f';c.fillRect(0,0,1024,14);c.fillStyle='#a5d9c8';c.font='700 25px sans-serif';c.fillText(msg?.official?'РЕДАКЦИЯ · ВМЕСТЕ РАДИО':copy.chatBoard,40,62);c.fillStyle='#fff7e8';wrap(c,msg?.author||'Вместе радио',40,128,930,1,39);wrap(c,msg?.body||copy.chatEmpty,40,205,msg?.image?540:930,msg?.image?6:7,34);s.texture.needsUpdate=true;const version=++s.version;
  if(msg?.image){const img=new Image();img.onload=()=>{if(disposed||s.version!==version)return;const scale=Math.min(370/img.width,340/img.height);c.drawImage(img,620+(370-img.width*scale)/2,185+(340-img.height*scale)/2,img.width*scale,img.height*scale);s.texture.needsUpdate=true};img.src=msg.image}
 }
 async function poll(){if(busy||Date.now()-lastPoll<7000)return;busy=true;lastPoll=Date.now();try{const r=await fetch('/api/chat',{cache:'no-store'});if(r.ok){messages=(await r.json()).slice(-30);const ids=new Set(messages.map(m=>m.id));for(const s of screens)if(s.message&&!ids.has(s.message)){s.message=null;paint(s,null)}}}catch{}finally{busy=false}}
 return {frame(race,dt){if(disposed)return;poll();const base=Math.max(0,Math.floor((race.d-45)/90));screens.forEach((s,i)=>{const slot=base+((i-base%5+5)%5),d=slot*90+100;if(slot!==s.slot){s.slot=slot;s.t=0;const side=slot%2?1:-1;s.group.position.set(center(d)+side*14,snowHeight(d,side*14),-d);s.group.rotation.y=-side*.28;const msg=messages.length?messages[cursor++%messages.length]:null;s.message=msg?.id;paint(s,msg)}s.t+=dt;s.group.scale.setScalar(Math.min(1,.85+.15*Math.min(1,s.t*3)));s.group.visible=d>race.d-25})},dispose(){disposed=true;for(const s of screens){scene.remove(s.group);s.group.traverse(o=>o.geometry?.dispose());s.texture.dispose();s.material.dispose();s.poleMat.dispose()}}};
}
