// One continuous page: entrance transforms act on the same Seedance surfaces
// that remain animated during reading and scrolling. No full-screen film.
export function installOrganicMotion({hero,props,rider,player,reduced=false,skipEntrance=false,isPaused=()=>false,ready=Promise.resolve()}){
 const running=new Set();let generation=0,entering=false;
 const prefersReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function animate(element,frames,options){
  if(!element||prefersReduced)return;
  const animation=element.animate(frames,{duration:900,easing:'cubic-bezier(.18,.75,.22,1)',fill:'both',...options});
  running.add(animation);animation.finished.then(()=>{running.delete(animation);animation.cancel()}).catch(()=>running.delete(animation));
 }
 function finish(){generation++;entering=false;document.body.classList.remove('scene-entering');for(const a of running){try{a.finish()}catch{a.cancel()}}running.clear()}
 async function enter(){
  finish();if(prefersReduced)return;const run=++generation;
  entering=true;document.body.classList.add('scene-entering');
  animate(hero.querySelector('.hero-copy'),[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:850});
  animate(player,[{opacity:0},{opacity:1}],{duration:700,delay:280});
  await Promise.race([ready,new Promise(r=>setTimeout(r,650))]);
  if(run!==generation)return;
  const order={note:0,vinyl:70,radio:120,medallion:190,star:220};
  for(const wrapper of props.filter(p=>p.closest('.scene')===hero)){
   const r=wrapper.getBoundingClientRect(),dx=(hero.clientWidth/2-r.left-r.width/2)*.18;
   animate(wrapper.querySelector('.prop-surface'),[
    {opacity:0,transform:`translate3d(${dx}px,28px,0) scale(.72) rotate(-7deg)`},
    {opacity:1,transform:'translate3d(0,-3px,0) scale(1.015) rotate(.6deg)',offset:.78},
    {opacity:1,transform:'translate3d(0,0,0) scale(1) rotate(0deg)'}
   ],{duration:1100,delay:order[wrapper.dataset.prop]||0});
  }
  animate(rider.querySelector('.rider-visual'),[
   {opacity:0,transform:'translate3d(-26px,-44px,0) scale(.82) rotate(-8deg)'},
   {opacity:1,transform:'translate3d(0,4px,0) scale(1.025,.98) rotate(2deg)',offset:.76},
   {opacity:1,transform:'translate3d(0,0,0) scale(1) rotate(0deg)'}
  ],{duration:1150,delay:250});
  document.body.classList.remove('scene-entering');
  // Finite entrance, no interaction blocker or movie-to-page swap.
  setTimeout(()=>{if(run===generation)entering=false},1450);
 }
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);
   const section=entry.target;section.dataset.appeared='true';if(reduced||prefersReduced||isPaused())continue;
   const content=section.querySelector('.content');
   // Do not create a new containing block for the restored absolute art slots.
   const frames=content?.querySelector('.art-slot')?[{opacity:.35},{opacity:1}]:[{opacity:.35,transform:'translateY(20px)'},{opacity:1,transform:'translateY(0)'}];
   animate(content,frames,{duration:750});
   for(const surface of section.querySelectorAll('.prop-surface'))animate(surface,[{opacity:0,transform:'translateY(34px) scale(.9)'},{opacity:1,transform:'translateY(0) scale(1)'}],{duration:1000,delay:80});
  }
 },{rootMargin:'0px 0px -8% 0px',threshold:.06});
 document.querySelectorAll('.scene:not(.hero)').forEach(s=>observer.observe(s));
 addEventListener('scroll',()=>{if(scrollY>40&&entering)finish()},{passive:true});
 if(skipEntrance||reduced||scrollY>40)finish();else requestAnimationFrame(()=>enter());
 return{replay:enter,finish};
}
