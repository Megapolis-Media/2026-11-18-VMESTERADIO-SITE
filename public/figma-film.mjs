import {installCinematicIntro} from './cinematic-intro.mjs?v=84';
import {sceneGeometry} from './film-transport.mjs?v=74';
import {installSnowmanJourney} from './snowman-journey.mjs?v=72';
// Retain the approved continuous take: intro, idle and descent use ONE decoder.
// Its last pose remains the prize figure; there is no image swap at the seam.
export function installFigmaFilm({skip=false,isAudioPlaying=()=>false}={}){
 const hero=document.querySelector('#hero'),prize=document.querySelector('#prize'),landing=document.querySelector('#rider-landing'),player=document.querySelector('#player');
 const controls=document.createElement('div');controls.hidden=true;controls.innerHTML='<button id="intro-sound" type="button"></button><button id="effects-mute" type="button"></button>';document.body.append(controls);
 const sound={enabled:false,onChange:null,enable(){},disable(){},stopAll(){}};
 let measuredWidth=0;
 const geometry=()=>{const width=document.documentElement.clientWidth;if(width!==measuredWidth){measuredWidth=width;document.body.style.setProperty('--scene-viewport-width',width+'px')}return sceneGeometry({hero,prize,landing,width,mobile:innerWidth<=700,viewportHeight:innerHeight,scroll:scrollY})};
 let fallback=false;
 const film=installCinematicIntro({hero,player,sound,getGeometry:geometry,fallbackLayers:[hero.querySelector('.hero-art')],disabled:skip,allowSound:true,autoplaySound:true,isAudioPlaying,sceneClass:'figma-film-active',onFallback:()=>{if(!fallback){fallback=true;installSnowmanJourney()}},onError:()=>{}});

 const skipButton=document.createElement('button');skipButton.type='button';skipButton.className='intro-skip';skipButton.textContent='Пропустить вступление';document.body.append(skipButton);skipButton.onclick=()=>film.finish();

 // #hero is below the header. Native anchor navigation stops partway into
 // the ride, leaving faded copy and an unseated/half-moving figure on return.
 for(const link of document.querySelectorAll('a[href="#hero"]'))link.addEventListener('click',e=>{
  if(e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();if(location.hash!=='#hero')history.pushState(null,'','#hero');
  scrollTo({top:0,left:0,behavior:'smooth'});
 });
 let raf;
 function tick(){film.update({paused:document.body.classList.contains('motion-paused')});skipButton.hidden=!film.active;raf=requestAnimationFrame(tick)}
 const refresh=()=>film.update({paused:document.body.classList.contains('motion-paused')});
 addEventListener('scroll',refresh,{passive:true});addEventListener('resize',refresh);
 tick();addEventListener('pagehide',()=>cancelAnimationFrame(raf));addEventListener('pageshow',e=>{if(e.persisted)tick()});
 return film;
}
