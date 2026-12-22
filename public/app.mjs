import {mediaPlayback,transport} from './media-playback.mjs';
import {tvPlayer} from './tv-player.mjs';
import {broadcastCopy} from './broadcast-copy.mjs';
import {installFigmaMusicMotion} from './figma-music.mjs?v=92';
import {installFigmaScene,installFigmaQuiz} from './figma-dec4.mjs?v=92';
import {installFigmaFilm} from './figma-film.mjs?v=84';
import {observeRadioActivity} from './radio-activity.mjs?v=43';
import {configuration,station,staticView,staticScene,listen,gameEvent} from './station.mjs?v=media1';
import {installPaperWhite} from '/paper-white.mjs?v=fix-v30';
installPaperWhite();
import {installMusicReactivity} from '/music-reactivity.mjs?v=92';
import{VideoActor,clamp,ease,useFramePlayback}from'/video-scroll.mjs?v=fix-v30';

import {installOrganicMotion} from '/organic-motion.mjs?v=fix-v30';
import {WinterSound} from '/winter-sound.mjs?v=fix-v30';
import {installCinematicIntro} from '/cinematic-intro.mjs?v=84';
import {sceneGeometry,worldRect} from '/film-transport.mjs?v=fix-v30';
let cinematic,music;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const [C,initial]=await Promise.all([fetch('/content.json').then(r=>r.json()),configuration()]);
window.vmesteSettings=initial.settings;window.vmesteStage=initial;
const simple=staticView(initial);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;let pausedMotion=reduced;
const skipEntrance=initial.settings.skipIntro||new URLSearchParams(location.search).has('skipIntro')||Boolean(window.__vmesteBootExpired);
const captureHero=new URLSearchParams(location.search).has('captureHero');if(captureHero){pausedMotion=true;document.body.classList.add('capture-hero');}
let lastScroll=scrollY,lastMove=0;const propActors=[];
const toast=(message)=>{const t=$('#toast');t.textContent=message;t.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.hidden=true,6000)};
function dialog(title,content){$('#dialog-title').textContent=title;$('#dialog-content').replaceChildren(content);$('#info-dialog').showModal()}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5L19 12L8 19Z"/></svg>';
const pauseIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5H11V19H7ZM14 5H18V19H14Z"/></svg>';
$('.menu-toggle').onclick=()=>{const on=$('.header').classList.toggle('menu-open');$('.menu-toggle').setAttribute('aria-expanded',String(on))};$$('.header nav a').forEach(a=>a.onclick=()=>{$('.header').classList.remove('menu-open');$('.menu-toggle').setAttribute('aria-expanded','false')});
$('.dialog-close').onclick=()=>$('#info-dialog').close();$('#info-dialog').onclick=e=>{if(e.target===$('#info-dialog')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()}};
$('#prize-submit').disabled=true;
$('#prize-form').onsubmit=e=>{e.preventDefault();$('#prize-status').textContent='Приём заявок пока закрыт.'};
$('#chat-form').onsubmit=e=>{e.preventDefault();$('#chat-status').textContent='Сообщение не отправлено: чат ещё не открыт. Текст сохранён в поле.'};
$('#request-form').onsubmit=e=>{e.preventDefault();$('#request-status').textContent='Музыкальное пожелание не отправлено: стол заказов ещё не открыт.'};
// Keep the verified radio transports and telemetry. A shared audio transport
// handles every recording, and a single controller arbitrates audio and video.
const demoRadio=$('#radio-audio'),liveRadio=document.createElement('audio'),greeting=$('#greeting-audio');
liveRadio.preload='none';liveRadio.id='radio-live';liveRadio.setAttribute('playsinline','');
document.body.append(liveRadio);
let radio=demoRadio,radioAvailable=false,selectedRecording=null;
const winterSound=new WinterSound({busy:()=>playback.busy});
const playback=mediaPlayback({change:audioUI,silence:()=>{winterSound.stopAll();cinematic?.silence()}});
const tv=tvPlayer(playback,toast);
const updateDock=transport($('#media-audio-controls'),{medium:()=>greeting,toggle:()=>selectedRecording&&playRecording(selectedRecording)});
for(const medium of [demoRadio,liveRadio,greeting])playback.register(medium);
for(const event of ['timeupdate','durationchange','loadedmetadata'])greeting.addEventListener(event,updateDock);
listen(demoRadio,'demo');listen(liveRadio,'stream');
for(const medium of [demoRadio,liveRadio])observeRadioActivity(medium,active=>{if(medium===radio){$('#radio-button').dataset.audible=String(active);audioUI()}});
$('#media-back').onclick=()=>$('#tv-report').scrollIntoView({block:'start'});
let sourceKey='';
function selectSource(config){
 const mode=config.source,available=config.settings.sound&&mode!=='off';
 const key=[mode,mode==='stream'?config.settings.stream:'',available].join('|');
 if(key===sourceKey)return;sourceKey=key;
 const playing=!radio.paused;playback.pause(radio);$('#radio-button').dataset.audible='false';
 radio=mode==='stream'?liveRadio:demoRadio;radioAvailable=available;
 if(mode==='demo'&&!demoRadio.hasAttribute('src'))demoRadio.src='/assets/radio-demo.mp3';
 if(mode==='stream'&&(liveRadio.dataset.stream!==config.settings.stream||liveRadio.getAttribute('src')!=='/api/radio-stream')){liveRadio.dataset.stream=config.settings.stream;liveRadio.src='/api/radio-stream';}
 if(mode!=='stream'&&liveRadio.hasAttribute('src')){liveRadio.removeAttribute('src');liveRadio.load()}
 C.event.streamUrl=mode==='stream'?config.settings.stream:null;
 $('#radio-button').disabled=!available;
 $('#radio-status').textContent=!config.settings.sound?'Звук отключён':mode==='off'?'Радио ещё не запущено':mode==='demo'?'В эфирном плеере · демотрек':'';
 if(!config.settings.sound){stopRecording();playback.pause(tv.video);winterSound.disable();cinematic?.silence()}
 if(playing&&available)playRadio();if(window.__siteQA)window.__siteQA.radio=radio;audioUI()
}
function recordingKey(r){return JSON.stringify([r.section,r.name,r.url])}
function audioUI(){
 const recording=playback.current===greeting&&selectedRecording,
  video=playback.current===tv.video&&!tv.video.paused&&!tv.video.ended,
  playing=!radio.paused&&!radio.ended,button=$('#radio-button');
 button.setAttribute('aria-pressed',String(playing));
 $('#play-icon').setAttribute('d',playing?'M6 6H18V18H6Z':'M8 5L19 12L8 19Z');
 const after=window.vmesteStage?.active==='after';
 const key=playing?(button.dataset.audible==='true'?'player.playing':'player.loading'):after?'player.after':'player.idle';
 const caption=radioAvailable&&(recording||video)?'Вернуться к радио':broadcastCopy(window.vmesteSettings,key);
 $('#player-label').textContent=caption;
 button.setAttribute('aria-label',button.disabled?'Радио ещё не запущено':caption);
 const dock=$('#media-dock'),now=$('#media-now');dock.hidden=!(recording||video);
 const label=recording?recording.name:video?$('#tv-report-title').textContent:'';
 if(now.textContent!==label)now.textContent=label;
 $('#media-audio-controls').hidden=!recording;$('#media-back').hidden=!video;updateDock();
 for(const b of $$('[data-recording-key]')){
  const on=Boolean(recording&&b.dataset.recordingKey===recordingKey(recording)&&!greeting.paused);
  if(b.getAttribute('aria-pressed')!==String(on)){
   b.innerHTML=on?pauseIcon:playIcon;
   b.setAttribute('aria-label',(on?'Приостановить: ':'Слушать: ')+b.dataset.recordingTitle);
   b.setAttribute('aria-pressed',String(on));
  }
 }
}
async function playRadio(){
 if(!radioAvailable)return;
 music?.unlock();const medium=radio;
 try{if(medium===liveRadio&&medium.paused)medium.load();await playback.start(medium)}catch{toast('Нажми кнопку радио, чтобы продолжить прослушивание.')}
 audioUI()
}
$('#radio-button').onclick=async()=>{
 radioChoice(radio.paused);
 if(!radio.paused)playback.pause(radio);else await playRadio();
 audioUI()
};
function stopRecording(){
 if(!selectedRecording)return;
 selectedRecording=null;playback.pause(greeting);greeting.removeAttribute('src');greeting.load()
}
async function playRecording(item){
 if(!window.vmesteSettings.sound||!item.url)return;
 const already=selectedRecording&&recordingKey(selectedRecording)===recordingKey(item);
 if(already&&!greeting.paused&&!greeting.ended){playback.pause(greeting);return}
 if(!already){playback.pause(greeting);selectedRecording=item;greeting.src=item.url}
 if(greeting.ended)greeting.currentTime=0;
 try{await playback.start(greeting)}catch{toast('Не удалось запустить запись. Попробуй ещё раз.')}
}
function recordButton(b,item){
 b.dataset.recordingKey=recordingKey(item);b.dataset.recordingTitle=item.name;b.dataset.mediaAvailable=String(Boolean(item.url));b.disabled=!item.url;
 b.onclick=()=>playRecording(item);b.innerHTML=playIcon;b.setAttribute('aria-label','Слушать: '+item.name);
 b.setAttribute('aria-pressed','false');
}
function renderArchive(settings){
 const list=settings.editor?.archive||[],archive=$('#archive-recordings'),signature=JSON.stringify(list);
 if(archive.dataset.signature===signature)return;
 archive.dataset.signature=signature;archive.replaceChildren();
 for(const rec of list){
  const card=el('article'),heading=el('h3','',rec.name),b=el('button','audio-play archive-play'),link=el('a','','Скачать запись');
  b.type='button';recordButton(b,{section:'archive',name:rec.name,url:rec.audio});
  link.href=rec.audio;link.download=rec.name;card.append(heading,b,link);archive.append(card);
 }
}
function syncMedia(config){
 const {settings,active}=config;
 tv.apply(settings);renderArchive(settings);
 if(selectedRecording&&!settings.profiles[active].visible.includes(selectedRecording.section))stopRecording();
 if(selectedRecording){
  const rows=selectedRecording.section==='archive'?settings.editor?.archive:settings.editor?.leaders;
  if(!rows?.some(r=>r.name===selectedRecording.name&&r.audio===selectedRecording.url))stopRecording();
 }
 for(const b of $$('[data-recording-key]'))b.disabled=!settings.sound||b.dataset.mediaAvailable!=='true';
 audioUI();
}
function renderMaterials(settings){
 const editor=settings.editor;if(!editor)return;
 for(const link of $$('[data-consent]')){const url=editor.documents[link.dataset.consent];if(url)link.href=url;else link.removeAttribute('href')}
 $('#legal-copy').textContent=editor.footerText;$('#legal-copy').hidden=!editor.footerVisible;
 $('#guest-grid').replaceChildren();for(const p of editor.guests){const d=el('article','guest');d.append(el('div','guest-time',p.time),el('b','',p.name),el('p','guest-role',p.role),el('p','guest-topic',p.topic));if(p.photo){const img=el('img','guest-photo');img.src=p.photo;img.alt=p.name;img.loading='eager';img.width=300;img.height=300;d.append(img)}else d.append(el('span','guest-photo'));$('#guest-grid').append(d)}
 C.greetings=editor.leaders;$('#leaders-grid').replaceChildren();
 C.greetings.forEach((p,i)=>{const card=el('article','leader'),photo=el('div','portrait');if(p.photo){const img=el('img');img.src=p.photo;img.alt=p.name;img.loading='lazy';photo.append(img)}
 {const deco=el('img','headphones-art');deco.src='/assets/figma-dec3/eb424.webp';deco.alt='';deco.loading='lazy';photo.append(deco)}
 const controls=el('div','greeting-controls'),b=el('button','audio-play greeting-button');b.type='button';recordButton(b,{section:'leaders',name:p.name,url:p.audio});
 const duration=el('span','duration',!p.audio?'Запись готовится':p.duration?Math.floor(p.duration/60)+':'+Math.floor(p.duration%60).toString().padStart(2,'0'):'');controls.append(b,duration);card.append(photo,el('h3','',p.name),el('p','',p.role),controls);$('#leaders-grid').append(card)});
}
renderMaterials(initial.settings);
greeting.addEventListener('error',()=>{if(selectedRecording)toast('Запись временно недоступна.')});for(const medium of [demoRadio,liveRadio]){['play','pause','ended'].forEach(e=>medium.addEventListener(e,audioUI));medium.addEventListener('error',()=>{if(medium===radio&&medium.getAttribute('src'))toast(medium===liveRadio?'Прямой поток пока недоступен. Попробуйте позже.':'Аудио временно недоступно. Попробуй ещё раз.')})}
installFigmaQuiz({content:C.quiz,gameEvent});
// A real WebGL game; approved decorative scenes remain Seedance.
import {saveRadio,takeRadio,seekDemo,radioChoice} from './game/handoff.js';
selectSource(initial);
station(initial,(next,prev)=>{
 selectSource(next);
 if(JSON.stringify(next.settings.editor)!==JSON.stringify(prev.settings.editor))renderMaterials(next.settings);
 syncMedia(next);
 if(staticView(next)!==staticView(prev)){location.reload();return}
 if(next.settings.skipIntro&&!prev.settings.skipIntro&&cinematic?.active)cinematic.finish();
});
syncMedia(initial);
function returnFromPark(){
 const handoff=takeRadio('landing');if(!handoff)return;
 radio.volume=handoff.volume??1;if(handoff.source==='demo'&&window.vmesteStage.source==='demo')seekDemo(radio,handoff.time);
 if(handoff.playing&&radioAvailable)playRadio();else playback.pause(radio);
}
returnFromPark();addEventListener('pageshow',e=>{if(e.persisted)returnFromPark()});
for(const link of document.querySelectorAll('a[href="/game/"]'))link.addEventListener('click',e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;saveRadio('game',window.vmesteStage.source,radio);});
if(document.body.classList.contains('figma-site')){
 const hasPrize=!$('#prize').hidden;installFigmaScene({refresh:audioUI,reduced:false,cinematic:hasPrize});window.__siteQA={mode:'figma',radio,greeting};if(hasPrize){cinematic=installFigmaFilm({skip:skipEntrance||captureHero,isAudioPlaying:()=>playback.busy});window.__siteQA.cinematic=cinematic;}const motion=installFigmaMusicMotion();music=installMusicReactivity({getRadio:()=>radio,isPaused:()=>document.body.classList.contains('motion-paused')||document.hidden,cinematic:()=>cinematic,onFrame:motion});window.__vmesteAppReady?.();
}else if(simple){
 staticScene($('#player'),audioUI);window.__siteQA={mode:'static',radio,greeting};window.__vmesteAppReady?.();
}else{
// Every decorative object is a Seedance video, no geometry or WebGL renderer.
for(const wrapper of $$('[data-prop]')){const name=wrapper.dataset.prop,video=el('video');video.muted=true;video.defaultMuted=true;video.playsInline=true;video.preload='none';video.dataset.poster='/assets/white-v22/'+name+'-clean-poster.png?v=fix-v30';video.dataset.src='/assets/white-v22/'+name+'-clean.mp4?v=fix-v30';video.setAttribute('aria-hidden','true');const surface=el('div','prop-surface');surface.append(video);wrapper.append(surface);const actor=new VideoActor(video);actor.mode='hold';propActors.push({wrapper,actor,section:wrapper.closest('.scene'),loaded:false,visible:false})}
const lazy=new IntersectionObserver(entries=>{for(const entry of entries){const a=propActors.find(a=>a.wrapper===entry.target);if(a&&entry.isIntersecting&&!a.loaded){a.loaded=true;a.actor.video.poster=a.actor.video.dataset.poster;a.actor.load()}}},{rootMargin:'450px'});propActors.filter(a=>a.section.id!=='hero').forEach(a=>lazy.observe(a.wrapper));
const rider=$('#rider'),hero=$('#hero'),prize=$('#prize'),player=$('#player');const idle=new VideoActor($('#idle-video'));
function loadLegacyFallback(){idle.load();for(const a of propActors.filter(a=>a.section===hero)){a.actor.video.poster=a.actor.video.dataset.poster;a.actor.load()}}
let previousSticky=null,geometry={};
function measure(){
 const anchor=$('#rider-landing').getBoundingClientRect(),mobile=innerWidth<=700,width=document.documentElement.clientWidth;
 const base=mobile?{w:375,h:810,rider:[270,650,202],props:{radio:[6,545,190],vinyl:[280,6,88],medallion:[300,510,60],note:[8,8,88],star:[16,510,55]}}:{w:1348,h:768,rider:[1080,585,410],props:{radio:[10,345,440],vinyl:[1030,6,300],medallion:[1125,295,195],note:[65,24,180],star:[25,275,110]}};
 const world=sceneGeometry({hero,prize,landing:$('#rider-landing'),mobile,width,viewportHeight:innerHeight,scroll:scrollY});
 const frame=worldRect({...world,scroll:0});
 const copyTop=frame.y-world.heroTop+frame.h*(mobile ? .29 : frame.w>=1100 ? .212 : .18);
 const playerTop=frame.y-world.heroTop+frame.h*(mobile ? .54 : frame.w>=1100 ? .50 : .485)-(!mobile&&frame.w<1100?20:0);
 hero.style.setProperty('--film-copy-width',frame.w*(mobile ? .60 : .50)+'px');
 hero.style.setProperty('--film-title-size',frame.w*(mobile ? .092 : frame.w>=1100 ? .040 : .045)+'px');
 hero.style.setProperty('--film-player-top',playerTop+'px');
 // Keep the entire date above the live player, including when brand fonts
 // load, a line wraps or the visitor increases the default text size.
 const copyHeight=$('.hero-copy').getBoundingClientRect().height;
 hero.style.setProperty('--film-copy-top',Math.min(copyTop,playerTop-copyHeight-16)+'px');
 player.style.setProperty('--hero-button-width',frame.w*(mobile ? .60 : .30)+'px');
 const scale=Math.min((width-16)/base.w,world.heroHeight/base.h),ox=(width-base.w*scale)/2,oy=(world.heroHeight-base.h*scale)/2;
 for(const [name,[x,y,w]] of Object.entries(base.props)){const e=$('.hero-'+name);Object.assign(e.style,{left:ox+x*scale+'px',top:oy+y*scale+'px',width:w*scale+'px',right:'auto',bottom:'auto',maxWidth:'none'});}
 hero.style.setProperty('--scene-scale',scale);hero.style.setProperty('--title-size',(mobile?54:100)*scale+'px');hero.style.setProperty('--copy-top',(oy+(mobile?120:62)*scale)+'px');
 geometry={...world,toX:anchor.left,toY:anchor.top+scrollY,startX:ox+base.rider[0]*scale,startY:world.heroTop+oy+base.rider[1]*scale,startSize:base.rider[2]*scale};
} 
const layoutObserver=new ResizeObserver(measure);layoutObserver.observe(document.body);layoutObserver.observe($('.hero-copy'));addEventListener('resize',measure);document.fonts.ready.then(measure);measure();
function pose(y){
 const g=geometry,p=clamp(y/Math.max(1,g.prizeTop-70));
 // A continuous downward path in document space. The old mobile / .38
 // acceleration pushed the rider beneath the viewport for half the transition.
 const t=1-(1-p)**3,size=g.startSize;
 return{p,size,x:clamp(g.startX+(g.toX-g.startX)*t,size/2+12,g.width-size/2-12),y:g.startY+(g.toY-g.startY)*t-y};
}
$('#motion-toggle').textContent=pausedMotion?'Включить анимацию':'Пауза анимации';$('#motion-toggle').setAttribute('aria-pressed',String(pausedMotion));$('#motion-toggle').onclick=()=>{pausedMotion=!pausedMotion;$('#motion-toggle').textContent=pausedMotion?'Включить анимацию':'Пауза анимации';$('#motion-toggle').setAttribute('aria-pressed',String(pausedMotion))};
function tick(now){cinematic?.update({paused:pausedMotion});const y=scrollY,scrollDelta=y-lastScroll;if(Math.abs(scrollDelta)>.5)lastMove=now;lastScroll=y;const moving=now-lastMove<160;
 const p=pose(y),filmOwnsScene=cinematic?.ownsScene!==false;rider.hidden=filmOwnsScene;
 if(filmOwnsScene){idle.visibility(false);idle.hold()}
 else{
  rider.style.width=p.size+'px';rider.style.transform=`translate3d(${p.x-p.size/2}px,${p.y-p.size/2}px,0)`;
  const visible=p.y>-p.size&&p.y<innerHeight+p.size;rider.style.visibility=visible?'visible':'hidden';rider.classList.add('landed');idle.visibility(visible);
  const bank=pausedMotion?0:-5*Math.sin(Math.PI*p.p)*Math.sin(Math.PI*p.p*1.3);rider.querySelector('.rider-visual').style.transform=`rotate(${bank}deg)`;
  if(pausedMotion||!visible)idle.hold();else idle.loop();
 }
 if(!cinematic?.active&&!pausedMotion)winterSound.scroll(cinematic?.ownsScene?cinematic.state.displayedProgress:p.p);
 const anchor=$('#player-anchor').getBoundingClientRect(),sticky=anchor.bottom<80||(filmOwnsScene&&!cinematic?.active&&cinematic?.progress>.12);
 const changed=sticky!==previousSticky,before=changed&&previousSticky!==null?$('#radio-button').getBoundingClientRect():null;
 player.classList.toggle('sticky',sticky);if(!sticky)player.style.top=anchor.top+'px';
 if(changed){previousSticky=sticky;audioUI();if(before&&!pausedMotion){const button=$('#radio-button'),after=button.getBoundingClientRect();button.getAnimations().forEach(a=>a.cancel());button.animate([{transform:`translate(${before.x-after.x}px,${before.y-after.y}px) scale(${Math.min(before.width/after.width,before.height/after.height)})`,transformOrigin:'top left'},{transform:'none',transformOrigin:'top left'}],{duration:320,easing:'cubic-bezier(.2,.7,.2,1)'});}}
 const typing=document.activeElement?.matches('input,textarea,select');document.body.classList.toggle('keyboard-open',typing&&innerWidth<=700);
 for(const a of propActors){const r=a.wrapper.getBoundingClientRect(),s=a.section.getBoundingClientRect(),active=r.bottom>0&&r.top<innerHeight&&s.bottom>0&&s.top<innerHeight;a.actor.visibility(active);if(cinematic?.ownsScene&&a.section===hero){a.actor.hold();continue}if(!active||pausedMotion||typing){a.actor.hold();a.wasMoving=false;continue}if(a.wrapper.dataset.motion==='scrub'){const progress=clamp((innerHeight-s.top)/(s.height+innerHeight));a.wrapper.style.transform=`translate3d(0,${(progress-.5)*28}px,0) rotate(${(progress-.5)*3}deg)`;}a.actor.loop();}
 requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
// Page-native entrance; the rendered objects remain the same before and after it.
window.__siteQA={mode:useFramePlayback?'seedance-frames':'seedance-video-only',sections:$$('main > .scene').length,actors:propActors.map(a=>a.actor),rider:{idle},radio,greeting,pose:()=>pose(scrollY)};

const organic=installOrganicMotion({hero,props:propActors.map(a=>a.wrapper),rider,player,skipEntrance:true,reduced:pausedMotion||captureHero,isPaused:()=>pausedMotion,ready:Promise.resolve()});
cinematic=installCinematicIntro({hero,player,fallbackLayers:[rider,hero.querySelector('.hero-art')],sound:winterSound,getGeometry:()=>geometry,disabled:pausedMotion||captureHero||skipEntrance,onError:toast,onFallback:loadLegacyFallback,isAudioPlaying:()=>playback.busy,onAudioStart:()=>{playback.pause(playback.current);audioUI()}});
measure();
music=installMusicReactivity({radio:demoRadio,actors:propActors,isPaused:()=>pausedMotion,cinematic:()=>cinematic});
window.__siteQA.cinematic=cinematic;window.__siteQA.sound=winterSound;
window.__vmesteAppReady?.();
$('#entrance-replay').onclick=()=>{scrollTo({top:0,behavior:'instant'});pausedMotion=false;$('#motion-toggle').textContent='Пауза анимации';$('#motion-toggle').setAttribute('aria-pressed','false');requestAnimationFrame(()=>cinematic.start({withSound:false}))};
$('#motion-toggle').addEventListener('click',()=>{if(pausedMotion){organic.finish();cinematic.finish();winterSound.stopAll()}});

}

if(!reduced){const reveal=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){e.target.classList.remove('reveal-pending');reveal.unobserve(e.target)}},{threshold:.08});for(const e of document.querySelectorAll('.leader,.guest,#requests>.content')){e.classList.add('reveal-ready','reveal-pending');reveal.observe(e)}}
