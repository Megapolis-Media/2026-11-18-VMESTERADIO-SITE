import {TV_COVER,TV_DEFAULTS} from './media-settings.mjs';
import {transport} from './media-playback.mjs';

export function tvPlayer(playback,notify){
 const section=document.querySelector('#tv-report'),video=section.querySelector('video');
 const pane=section.querySelector('.tv-screen'),cover=section.querySelector('.tv-cover'),launch=section.querySelector('.tv-launch'),controls=section.querySelector('.tv-controls');
 const caption=section.querySelector('.tv-status'),fullscreen=section.querySelector('.tv-fullscreen');
 let url='',seen=false,sound=true;
 async function toggle(){
  if(!sound||!url)return;
  if(!video.paused&&!video.ended){playback.pause(video);return}
  if(!seen){seen=true;video.hidden=false;cover.hidden=true;launch.hidden=true;controls.hidden=false}
  if(video.ended)video.currentTime=0;
  caption.textContent='';
  try{await playback.start(video)}catch{caption.textContent='Не удалось запустить видео. Попробуйте ещё раз.';notify?.(caption.textContent)}
 }
 const update=transport(controls,{medium:()=>video,toggle});
 for(const event of ['timeupdate','durationchange','loadedmetadata','ended','play','pause','volumechange','emptied'])video.addEventListener(event,update);
 video.addEventListener('error',()=>{if(url)caption.textContent='Видео временно недоступно.'});
 launch.onclick=toggle;
 fullscreen.hidden=!(pane.requestFullscreen||video.webkitEnterFullscreen);
 fullscreen.onclick=async()=>{
  try{
   if(document.fullscreenElement){await document.exitFullscreen();return}
   if(pane.requestFullscreen){await pane.requestFullscreen();return}
   video.webkitEnterFullscreen?.();
  }catch{notify?.('Полноэкранный режим недоступен.')}
 };
 document.addEventListener('fullscreenchange',()=>fullscreen.textContent=document.fullscreenElement?'Выйти из полного экрана':'На весь экран');
 playback.register(video);
 return {video,apply(settings){
  const cfg={...TV_DEFAULTS,...settings.tv};
  section.querySelector('h2').textContent=cfg.title;
  const target=document.getElementById(cfg.before)||document.getElementById(TV_DEFAULTS.before);
  if(target?.parentElement===section.parentElement&&section.nextElementSibling!==target)section.parentElement.insertBefore(section,target);
  section.hidden=!cfg.enabled;
  const poster=cfg.cover||TV_COVER;
  if(cover.getAttribute('src')!==poster)cover.src=poster;
  sound=settings.sound!==false;
  if(cfg.video!==url){
   playback.pause(video);url=cfg.video;seen=false;
   if(url)video.src=url;else{video.removeAttribute('src');video.load()}
   video.hidden=true;cover.hidden=false;controls.hidden=true;
  }
  if(!cfg.enabled||!sound)playback.pause(video);
  launch.hidden=!sound||!url||seen;
  caption.textContent=!url?'Отчётный ролик скоро появится.':!sound?'Звук отключён в настройках сайта.':'';
  controls.querySelector('[data-media-play]').disabled=!sound;
  update();
 }};
}
