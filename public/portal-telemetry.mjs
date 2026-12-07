export function browserId(){try{const id=JSON.parse(localStorage.getItem('vr-browser'));if(id)return id;const next=crypto.randomUUID();localStorage.setItem('vr-browser',JSON.stringify(next));return next}catch{return sessionId}}
const sessionId=crypto.randomUUID();
export function trackRun(mode){
 const id=crypto.randomUUID(),browser=browserId();let last=-20,closed=false,chain=Promise.resolve();
 function send(race,finished=false){if(closed)return;if(!finished&&race.elapsed-last<10)return;last=race.elapsed;closed=finished;
 const payload={id,browser,mode,score:race.score,seconds:Math.floor(race.elapsed),distance:Math.floor(race.d),finished};
 chain=chain.catch(()=>{}).then(async()=>{for(let n=0;n<3;n++){try{const res=await fetch('/api/runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true});if(res.ok||res.status<500)return}catch{}if(n<2)await new Promise(r=>setTimeout(r,750*(n+1)))}});
 }
 return {send};
}
export function observeBlocks(add){
 const sections=[...document.querySelectorAll('main>.scene,footer')],seen=new Set(),active=new Map();let last=performance.now();
 const key=el=>el.tagName==='FOOTER'||el.id==='legal'?'footer':el.id||'footer';
 const observer=new IntersectionObserver(entries=>{flush();for(const e of entries){if(e.isIntersecting&&e.intersectionRect.height>=Math.min(180,e.boundingClientRect.height*.35))active.set(key(e.target),e.target);else active.delete(key(e.target))}},{threshold:[0,.05,.15,.35,.5,.75,1]});
 for(const el of sections)observer.observe(el);
 function flush(){const now=performance.now(),dt=Math.min(15,(now-last)/1000);last=now;if(document.hidden||document.querySelector('#minute-game[open]'))return;for(const [id,el] of active){if(el.hidden)continue;const r=el.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)continue;el._visibleSeconds=(el._visibleSeconds||0)+dt;if(el._visibleSeconds>=1&&!seen.has(id)){seen.add(id);add('block_view',id)}if(el._visibleSeconds>=10){const n=Math.floor(el._visibleSeconds);el._visibleSeconds-=n;add('block_time',id,n)}}}
 document.addEventListener('click',e=>{const el=e.target.closest('main>.scene,footer');if(el&&e.target.closest('button,a,input,select,textarea'))add('block_click',key(el))});
 setInterval(flush,1000);addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{last=performance.now()});
}
