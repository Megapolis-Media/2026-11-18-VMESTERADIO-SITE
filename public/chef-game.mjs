import {observeRadioActivity} from './radio-activity.mjs?v=43';
import {CatchShift,CATCH} from './chef-catch.mjs?v=41';
import {configuration,listen,gameEvent,gameStation} from './station.mjs';
import {applySiteCopy} from './copy.mjs';
const $=s=>document.querySelector(s),root=$('#game'),stage=$('#chef-stage'),action=$('#chef-action'),game=new CatchShift();
const embedded=new URLSearchParams(location.search).has('embed');
let view,config,ready=false,visible=true,gesture=null,last=0,worldTime=0,frame=0,lastPaint=0,sound=false,audioContext,initializing=false,wonReported=false;
let sourceKey='',radio,radioMode='',noticeTimer,radioActivity;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||!config?.settings.animation||config?.settings.lite;
function notice(text){$('#chef-notice').textContent=text;$('#chef-notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#chef-notice').hidden=true,5000)}
function parentRadio(){try{return embedded&&parent!==window?parent.document.querySelector('#radio-button'):null}catch{return null}}
function parentRound(finish=false,won=false){if(embedded&&parent!==window){parent.dispatchEvent(new CustomEvent('vmeste-round',{detail:{game:'grill',finish,won}}))}else gameEvent('grill',finish,won)}
function audibleRadio(){const p=parentRadio();return !!config?.settings.sound&&(p?p.dataset.audible==='true':radioActivity?.isActive()||false)}
function syncRadio(){const button=$('#chef-radio'),p=parentRadio(),playing=p?p.getAttribute('aria-pressed')==='true':radio&&!radio.paused;button.setAttribute('aria-pressed',String(!!playing));button.textContent=playing?'Ⅱ Радио':'▷ Радио';button.disabled=!!p?.disabled||!config?.settings.sound||config?.source==='off';button.title=config?.source==='demo'?'Демотрек до начала эфира':'Прямой эфир'}
async function applyConfig(next){config=next;window.vmesteSettings=next.settings;window.vmesteStage=next;const available=next.settings.profiles[next.active].visible.includes('game');
 root.dataset.available=String(available);if(!available){pause();$('#chef-error').hidden=false;$('#chef-error h2').textContent='Кухня откроется позже';$('#chef-error-copy').textContent='Игра отключена в настройках текущего периода.';$('#chef-retry').hidden=true;action.disabled=true}else if(ready){$('#chef-error').hidden=true;$('#chef-retry').hidden=false;updateUI()}
 if(!next.settings.sound){sound=false;radio?.pause()}$('#chef-sound').disabled=!next.settings.sound;$('#chef-sound').textContent=sound?'Звук вкл.':'Звук выкл.';$('#chef-sound').setAttribute('aria-pressed',String(sound));view?.setReduced(reduced());
 const key=[next.source,next.settings.stream,next.settings.sound].join('|');if(sourceKey!==key&&!parentRadio()){sourceKey=key;const resume=radio&&!radio.paused;radio?.pause();radioActivity?.dispose();radioMode=next.source;radio=new Audio();radio.preload='none';radio.loop=next.source==='demo';if(next.source!=='off')radio.src=next.source==='stream'?next.settings.stream:'/assets/radio-demo.mp3';listen(radio,next.source);radioActivity=observeRadioActivity(radio,syncRadio);for(const ev of ['play','pause','error','ended'])radio.addEventListener(ev,syncRadio);radio.addEventListener('error',()=>notice('Радио пока недоступно. Попробуйте позже.'));if(resume&&next.settings.sound&&next.source!=='off')radio.play().catch(()=>notice('Нажмите «Радио», чтобы продолжить.'))}
 syncRadio();await applySiteCopy(next.settings.copy).catch(()=>{});if(!embedded)gameStation(next);
}
function noise(kind){if(!sound||!config?.settings.sound)return;try{audioContext??=new AudioContext();audioContext.resume();const t=audioContext.currentTime,o=audioContext.createOscillator(),gain=audioContext.createGain();o.connect(gain);gain.connect(audioContext.destination);o.type=kind==='scrape'?'triangle':'sine';o.frequency.setValueAtTime(kind==='flip'?290:kind==='serve'?660:kind==='scrape'?90:105,t);o.frequency.exponentialRampToValueAtTime(kind==='serve'?880:kind==='flip'?510:55,t+.11);gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.001,t+.16);o.start(t);o.stop(t+.18)}catch{}}
function pause(){if(game.phase!=='playing')return;game.pause();gesture=null;updateUI()}
function resume(){game.resume();last=performance.now();updateUI()}
function fail(error){ready=false;game.pause();view?.dispose();view=null;root.dataset.renderer='unavailable';$('#chef-load').hidden=true;$('#chef-error').hidden=false;$('#chef-pause-panel').hidden=true;action.textContent='3D пока недоступно';action.disabled=true;$('#chef-pause').disabled=true;$('#chef-orbit').disabled=true;document.querySelectorAll('[data-lane]').forEach(b=>b.disabled=true);root.dataset.error=error?.name||'WebGLUnavailable'}
async function initialize(){if(initializing||ready)return;initializing=true;$('#chef-error').hidden=true;$('#chef-load').hidden=false;try{config??=await configuration();await applyConfig(config);const {createCatchView}=await import('./chef-catch-scene.mjs?v=43');view=await createCatchView(stage,{reduced:reduced(),onLost:()=>fail(new Error('WebGLContextLost'))});ready=true;root.dataset.renderer=view.kind;$('#chef-load').hidden=true;$('#chef-orbit').disabled=false;view.frame(game,0);updateUI()}catch(error){fail(error)}finally{initializing=false}}
let previousUI='',popUntil=0,best=0;const keys=new Set();try{best=Number(localStorage.getItem('vr-chef-catch-best'))||0}catch{}
const text=(selector,value)=>{const e=$(selector),s=String(value);if(e.textContent!==s)e.textContent=s};
function pop(message,kind='catch'){text('#chef-pop',message);$('#chef-pop').dataset.kind=kind;$('#chef-pop').hidden=false;popUntil=game.time+.65}
function updateUI(){
 const active=game.phase==='playing',done=game.phase==='finished',key=[game.phase,game.paused,ready,game.level,game.won,root.dataset.available].join('|');
 if(key!==previousUI){previousUI=key;
  text('#chef-label',done?'СМЕНА ЗАВЕРШЕНА':active?['','ДЕРЖИТЕ РИТМ','ТЕМП РАСТЁТ','ПИКОВЫЙ ЧАС'][game.level]:'60 СЕКУНД · ЦЕЛЬ 40 КОТЛЕТ');
  text('#chef-instruction',done?(game.won?'Вот это горячая смена!':'Ещё одна попытка?'):active?'Лопатка следует за Вами.':'Ловите вкусный ритм.');
  text('#chef-detail',done?`Поймано ${game.caught}. Лучшая серия — ${game.bestCombo}. Рекорд: ${Math.max(best,game.score)} очков.`:active?'Ловите над кольцами. Золотая котлета даёт тройные очки.':'Двигайте лопатку влево и вправо. Ловите котлеты на лету.');
  text('#chef-action',done?'Сыграть ещё':active?'Ещё котлета · пробел':'Начать смену');
  $('#chef-pause-panel').hidden=!game.paused||!ready;$('#chef-pause').disabled=!ready||!active;text('#chef-pause',game.paused?'Продолжить':'Пауза');
  root.dataset.state=game.phase;root.dataset.paused=String(game.paused);root.dataset.playing=String(ready&&active&&!game.paused);$('#chef-orbit').disabled=!ready||active&&!game.paused;
 }
 action.disabled=!ready||game.paused||root.dataset.available==='false'||active&&!game.burstReady;
 for(const b of document.querySelectorAll('[data-lane]')){b.disabled=!ready||!active||game.paused;b.setAttribute('aria-pressed',String(Math.abs(game.aim.x-CATCH.lanes[+b.dataset.lane])<.25))}
 text('#chef-score',game.score.toLocaleString('ru-RU'));text('#chef-count',game.caught);text('#chef-time',Math.ceil(game.remaining)+' сек');text('#chef-combo','×'+game.multiplier);text('#chef-streak','Серия: '+game.combo);text('#chef-wave',game.phase==='idle'?'РАЗМИНКА':done?'ГОТОВО':['','РАЗМИНКА','ГОРЯЧИЙ ПОТОК','ПИКОВЫЙ ЧАС'][game.level]);$('#chef-time-bar').style.transform='scaleX('+(game.remaining/60)+')';if(done||game.time>popUntil)$('#chef-pop').hidden=true;
 root.dataset.score=String(game.score);root.dataset.caught=String(game.caught);root.dataset.missed=String(game.missed);root.dataset.airborne=String(game.patties.filter(p=>p.state==='flying').length);root.dataset.toolX=game.tool.x.toFixed(3);
}
function act(){if(!ready||root.dataset.available==='false')return;if(game.paused){resume();return}if(game.phase!=='playing'){game.start();popUntil=0;$('#chef-pop').hidden=true;wonReported=false;parentRound();noise('scrape')}else game.burst();updateUI()}
action.onclick=act;$('#chef-pause').onclick=()=>game.paused?resume():pause();$('#chef-resume').onclick=resume;$('#chef-retry').onclick=()=>location.reload();$('#chef-orbit').onclick=()=>view?.orbit();
for(const b of document.querySelectorAll('[data-lane]'))b.onclick=()=>game.lane(+b.dataset.lane);
$('#chef-sound').onclick=()=>{if(!config?.settings.sound)return;sound=!sound;$('#chef-sound').setAttribute('aria-pressed',String(sound));$('#chef-sound').textContent=sound?'Звук вкл.':'Звук выкл.';noise('serve')};
$('#chef-radio').onclick=async()=>{const p=parentRadio();if(p){p.click();syncRadio();return}if(!radio||!config.settings.sound)return;if(!radio.paused)radio.pause();else try{await radio.play()}catch{notice('Не удалось включить радио. Попробуйте ещё раз.')}syncRadio()};
function move(e){if(!ready||game.paused||game.phase!=='playing')return;game.move(view.aimX(e.clientX))}
stage.addEventListener('pointerdown',e=>{if(e.target!==view?.canvas||!ready||game.paused||game.phase!=='playing')return;gesture=e.pointerId;view.canvas.setPointerCapture(e.pointerId);move(e);e.preventDefault()});
stage.addEventListener('pointermove',e=>{if(e.target!==view?.canvas)return;if(e.pointerType==='mouse'||gesture===e.pointerId)move(e)});
stage.addEventListener('pointerup',()=>{gesture=null});stage.addEventListener('pointercancel',()=>{gesture=null});
addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName))return;if(e.code==='Escape'){game.paused?resume():pause();return}if(['Digit1','Digit2','Digit3','Numpad1','Numpad2','Numpad3'].includes(e.code)){e.preventDefault();game.lane(Number(e.code.at(-1))-1)}if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){e.preventDefault();keys.add(e.code)}if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();if(!e.repeat)act()}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(!visible){keys.clear();pause()}view?.setVisible(visible);last=performance.now()});
addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.type!=='chef-visible')return;visible=e.data.visible&&!document.hidden;if(!visible){keys.clear();pause()}view?.setVisible(visible);last=performance.now()});
function loop(now){
 requestAnimationFrame(loop);const dt=last?(now-last)/1000:0;last=now;if(!ready||!visible)return;if(dt>1)pause();
 if(!game.paused){const direction=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));if(direction)game.move(game.aim.x+direction*Math.min(dt,.05)*3.7)}
 game.advance(dt);if(!game.paused)worldTime+=Math.min(.05,dt);
 for(const e of game.drain()){
  if(e.type==='catch'){noise(e.gold?'serve':'land');pop('+'+e.points+(e.combo>=5?' · СЕРИЯ '+e.combo:''),e.gold?'gold':'catch')}
  if(e.type==='miss'){noise('scrape');pop('Мимо! Ловите следующую','miss')}
  if(e.type==='launch')noise('flip');
  if(e.type==='level')pop(e.level===2?'ТЕМП РАСТЁТ!':'ПИКОВЫЙ ЧАС!','wave');
  if(e.type==='finish'&&!wonReported){wonReported=true;parentRound(true,game.won);best=Math.max(best,game.score);try{localStorage.setItem('vr-chef-catch-best',String(best))}catch{}noise('serve')}
 }
 updateUI();if(now-lastPaint<1000/(innerWidth<600?30:60))return;lastPaint=now;game.radioPlaying=audibleRadio();root.dataset.radioAudible=String(game.radioPlaying);view.frame(game,worldTime);root.dataset.frame=String(++frame);
}
requestAnimationFrame(loop);await initialize();
let fetching=false;setInterval(async()=>{syncRadio();if(document.hidden||fetching)return;fetching=true;try{const next=await configuration();if(next.revision>=0&&(next.revision!==config.revision||next.active!==config.active))await applyConfig(next)}finally{fetching=false}},3000);
addEventListener('pagehide',()=>{radio?.pause();radioActivity?.dispose();view?.dispose()},{once:true});
