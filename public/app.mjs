import {configuration,station,staticView,staticScene,listen,gameEvent} from './station.mjs';
import {installPaperWhite} from '/paper-white.mjs?v=fix-v30';
installPaperWhite();
import {installMusicReactivity} from '/music-reactivity.mjs?v=fix-v32';
import{VideoActor,clamp,ease,useFramePlayback}from'/video-scroll.mjs?v=fix-v30';

import {installOrganicMotion} from '/organic-motion.mjs?v=fix-v30';
import {WinterSound} from '/winter-sound.mjs?v=fix-v30';
import {installCinematicIntro} from '/cinematic-intro.mjs?v=desktop35';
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
$('.dialog-close').onclick=()=>$('#info-dialog').close();$('#info-dialog').onclick=e=>{if(e.target===$('#info-dialog'))$('#info-dialog').close()};
$('#legal-copy').textContent=C.legal.text;
$('#rules-open').onclick=()=>{const list=el('ol');C.prize.rules.forEach(t=>list.append(el('li','',t)));dialog('Правила участия в розыгрыше',list)};
$$('[data-consent]').forEach(b=>b.onclick=()=>dialog(b.dataset.consent==='policy'?'Политика обработки персональных данных':'Согласие на обработку персональных данных',el('p','','Документ будет опубликован перед началом приёма заявок.')));
const prizeOpen=Date.now()>=new Date(C.prize.openAt)&&Date.now()<new Date(C.prize.closeAt);
$('#prize-submit').disabled=!prizeOpen;
$('#prize-status').textContent=Date.now()<new Date(C.prize.openAt)?'Приём заявок начнётся 4 декабря.':Date.now()>=new Date(C.prize.closeAt)?'Приём заявок завершён.':'Приём заявок пока не подключён.';
$('#prize-form').onsubmit=e=>{e.preventDefault();$('#prize-status').textContent='Заявка не отправлена: приём заявок пока не подключён.'};
C.guests.times.forEach(t=>{const d=el('div','guest');d.append(el('div','guest-time',t),el('b','','Гость эфира'),el('span','','Программу объявим скоро'));$('#guest-grid').append(d)});
$('#chat-form').onsubmit=e=>{e.preventDefault();$('#chat-status').textContent='Сообщение не отправлено: чат ещё не открыт. Текст сохранён в поле.'};
$('#request-form').onsubmit=e=>{e.preventDefault();$('#request-status').textContent='Музыкальное пожелание не отправлено: стол заказов ещё не открыт.'};
// Audio owns one radio element and one greeting element for the whole document.
const demoRadio=$('#radio-audio'),liveRadio=document.createElement('audio'),greeting=$('#greeting-audio');liveRadio.preload='none';let radio=demoRadio;let resumeRadio=false,currentGreeting=-1,radioRequested=false;
listen(demoRadio,'demo');listen(liveRadio,'stream');
const winterSound=new WinterSound({busy:()=>!radio.paused||!greeting.paused});
for(const audio of [demoRadio,liveRadio,greeting])audio.addEventListener('play',()=>{winterSound.stopAll();cinematic?.silence()});
let sourceKey='';
function selectSource(config){
 const mode=config.source,available=config.settings.sound&&mode!=='off';
 const key=[mode,mode==='stream'?config.settings.stream:'',available].join('|');
 if(key===sourceKey)return;sourceKey=key;
 const playing=!radio.paused;radio.pause();
 if(!available){radioRequested=false;resumeRadio=false}
 radio=mode==='stream'?liveRadio:demoRadio;
 if(mode==='stream'&&liveRadio.getAttribute('src')!==config.settings.stream)liveRadio.src=config.settings.stream;
 if(mode!=='stream'&&liveRadio.hasAttribute('src')){liveRadio.removeAttribute('src');liveRadio.load()}
 C.event.streamUrl=mode==='stream'?config.settings.stream:null;
 $('#radio-button').disabled=!available;
 $('#radio-status').textContent=!config.settings.sound?'Звук отключён':mode==='off'?'Радио выключено':mode==='demo'?'В эфирном плеере · демотрек':'Вместе радио · прямой эфир';
 if(!config.settings.sound){greeting.pause();winterSound.disable();cinematic?.silence();document.querySelectorAll('video').forEach(v=>v.muted=true)}
 if(playing&&available)playRadio();if(window.__siteQA)window.__siteQA.radio=radio;audioUI()
}
function audioUI(){const playing=!radio.paused;$('#radio-button').setAttribute('aria-pressed',String(playing));$('#radio-button').setAttribute('aria-label',playing?'Приостановить радио':C.event.streamUrl?'Слушать радио':'Слушать демозапись');$('#play-icon').setAttribute('d',playing?'M7 5H11V19H7ZM14 5H18V19H14Z':'M8 5L19 12L8 19Z');$('#player-label').textContent=$('#player').classList.contains('sticky')?'ВМЕСТЕ РАДИО':playing?'МЫ НА ВОЛНЕ':'СЛУШАТЬ ЗДЕСЬ';$$('.greeting-button').forEach((b,i)=>{const on=i===currentGreeting&&!greeting.paused;b.innerHTML=on?pauseIcon:playIcon;b.setAttribute('aria-label',(on?'Приостановить':'Слушать')+' поздравление '+C.leaders.items[i].name);b.setAttribute('aria-pressed',String(on))})}
async function playRadio(){if($('#radio-button').disabled)return;if(radio===demoRadio)music?.unlock();try{await radio.play()}catch{toast('Нажми кнопку радио, чтобы продолжить прослушивание.')}audioUI()}
$('#radio-button').onclick=async()=>{if(!radio.paused){radioRequested=false;resumeRadio=false;radio.pause()}else{radioRequested=true;resumeRadio=false;greeting.pause();currentGreeting=-1;await playRadio()}audioUI()};
async function finishGreeting(){const shouldResume=resumeRadio&&radioRequested;resumeRadio=false;currentGreeting=-1;if(shouldResume)await playRadio();audioUI()}
C.leaders.items.forEach((p,i)=>{const card=el('article','leader'),photo=el('div','portrait'),img=el('img');img.src='/assets/content/'+p.photo;img.alt=p.name;img.loading='lazy';photo.append(img);const controls=el('div'),b=el('button','audio-play greeting-button');b.innerHTML=playIcon;b.setAttribute('aria-label','Слушать поздравление '+p.name);b.setAttribute('aria-pressed','false');b.onclick=async()=>{if(!window.vmesteSettings.sound)return;if(currentGreeting===i&&!greeting.paused){greeting.pause();await finishGreeting();return}if(currentGreeting!==i){if(currentGreeting<0)resumeRadio=!radio.paused;radio.pause();greeting.pause();greeting.src='/assets/content/'+p.audio;currentGreeting=i}try{await greeting.play()}catch{toast('Не удалось начать поздравление. Нажми ещё раз.')}audioUI()};controls.append(b,el('span','duration','0:'+Math.round(p.duration).toString().padStart(2,'0')));card.append(photo,el('h3','',p.name),el('p','',p.role),controls);$('#leaders-grid').append(card)});
greeting.addEventListener('ended',finishGreeting);greeting.addEventListener('error',()=>{toast('Запись временно недоступна.');finishGreeting()});for(const medium of [demoRadio,liveRadio]){['play','pause','ended'].forEach(e=>medium.addEventListener(e,audioUI));medium.addEventListener('error',()=>{if(medium===radio&&medium.getAttribute('src'))toast(medium===liveRadio?'Прямой поток пока недоступен. Попробуйте позже.':'Аудио временно недоступно. Попробуй ещё раз.')})}
C.stars.items.forEach(p=>{const card=el('article','star-person');card.append(el('h3','',p.name),el('p','','Поздравление скоро появится'));$('#stars-grid').append(card)});
// Deterministic quiz: one point per answer, last selected tied type wins.
let answers=[];
function quizIntro(){const box=$('#quiz-box');box.replaceChildren(el('p','',C.quiz.description));const b=el('button','button','НАЧАТЬ ТЕСТ');b.onclick=()=>{answers=[];gameEvent('quiz');quizQuestion()};box.append(b)}
function quizQuestion(){const index=answers.length,box=$('#quiz-box');box.replaceChildren();if(index===C.quiz.questions.length){gameEvent('quiz',true);const scores=[0,0,0];answers.forEach(t=>scores[t]++);const max=Math.max(...scores),winner=[...answers].reverse().find(t=>scores[t]===max),result=C.quiz.results[winner];const wrap=el('div','quiz-result');wrap.append(el('p','eyebrow','ТВОЙ НОВОГОДНИЙ СУПЕРНАВЫК'),el('h3','',result.title),el('p','',result.text));const b=el('button','button','ПРОЙТИ ЕЩЁ РАЗ');b.onclick=()=>{answers=[];gameEvent('quiz');quizQuestion()};wrap.append(b);box.append(wrap);return}const progress=el('div','quiz-progress');for(let i=0;i<5;i++)progress.append(el('i',i<=index?'done':''));progress.setAttribute('aria-label',`Вопрос ${index+1} из 5`);box.append(progress,el('p','eyebrow',`${index+1} / 5`),el('h3','quiz-question',C.quiz.questions[index].question));C.quiz.questions[index].answers.forEach((a,i)=>{const b=el('button','quiz-answer',a.text);b.onclick=()=>{answers.push(C.quiz.implementationMap[index][i]);quizQuestion()};box.append(b)})}
quizIntro();
// A real WebGL game; approved decorative scenes remain Seedance.
import {installGrillGame} from './grill-game.mjs?v=game33';
selectSource(initial);
station(initial,(next,prev)=>{
 selectSource(next);
 if(staticView(next)!==staticView(prev)){location.reload();return}
 if(next.settings.skipIntro&&!prev.settings.skipIntro&&cinematic?.active)cinematic.finish();
});
installGrillGame();
if(simple){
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
 $('.scroll-cue').style.opacity=String(1-ease(clamp(y/Math.max(1,geometry.prizeTop*.12))));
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
cinematic=installCinematicIntro({hero,player,fallbackLayers:[rider,hero.querySelector('.hero-art')],sound:winterSound,getGeometry:()=>geometry,disabled:pausedMotion||captureHero||skipEntrance,onError:toast,onFallback:loadLegacyFallback,isAudioPlaying:()=>!radio.paused||!greeting.paused,onAudioStart:()=>{radioRequested=false;resumeRadio=false;radio.pause();greeting.pause();currentGreeting=-1;audioUI()}});
measure();
music=installMusicReactivity({radio:demoRadio,actors:propActors,isPaused:()=>pausedMotion,cinematic:()=>cinematic});
window.__siteQA.cinematic=cinematic;window.__siteQA.sound=winterSound;
window.__vmesteAppReady?.();
$('#entrance-replay').onclick=()=>{scrollTo({top:0,behavior:'instant'});pausedMotion=false;$('#motion-toggle').textContent='Пауза анимации';$('#motion-toggle').setAttribute('aria-pressed','false');requestAnimationFrame(()=>cinematic.start({withSound:false}))};
$('#motion-toggle').addEventListener('click',()=>{if(pausedMotion){organic.finish();cinematic.finish();winterSound.stopAll()}});

}
