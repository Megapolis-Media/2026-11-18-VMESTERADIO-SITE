import {MinuteGame} from './minute-engine.mjs?v=44';
import {COPY} from './minute-settings.mjs?v=44';
import {configuration,listen,gameEvent,gameStation} from './station.mjs';
const $=s=>document.querySelector(s),root=$('#minute'),embedded=new URLSearchParams(location.search).has('embed');
let config,game=new MinuteGame(),view,ready=false,visible=!document.hidden,clock=performance.now(),worldTime=0,best=0,startBest=0,sound=false,audioContext,radio,radioKey='',message='',messageUntil=0,uiPhase='',roundReported=false,frame=0;
try{const n=Number(localStorage.getItem('vr-minute-best'));if(Number.isFinite(n)&&n>=0)best=Math.floor(n)}catch{}
const t=k=>config?.settings.copy?.['game.minute.'+k]??COPY[k]??k;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||!config?.settings.animation||config?.settings.lite;
const set=(id,value)=>{const e=$(id),s=String(value);if(e.textContent!==s)e.textContent=s};
function notice(text){set('#notice',text);$('#notice').hidden=false;clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#notice').hidden=true,5000)}
function parentRadio(){try{return embedded&&parent!==window?parent.document.querySelector('#radio-button'):null}catch{return null}}
function syncRadio(){const p=parentRadio(),on=p?p.getAttribute('aria-pressed')==='true':radio&&!radio.paused;$('#radio').setAttribute('aria-pressed',String(!!on));$('#radio').textContent=on?'Радио · вкл.':'Радио';$('#radio').disabled=!config?.settings.sound||config?.source==='off'||!!p?.disabled}
function configure(next){config=next;const allowed=next.settings.profiles[next.active]?.visible.includes('game');root.dataset.available=String(!!allowed);if(!allowed)game.pause();if(!next.settings.sound){sound=false;radio?.pause()}
 document.querySelectorAll('[data-copy]').forEach(e=>e.textContent=t(e.dataset.copy));view?.setReduced(reduced());
 const key=[next.source,next.settings.stream,next.settings.sound].join('|');if(key!==radioKey&&!parentRadio()){radioKey=key;const resume=radio&&!radio.paused;radio?.pause();radio=new Audio();radio.preload='none';radio.loop=next.source==='demo';if(next.source!=='off')radio.src=next.source==='demo'?'/assets/radio-demo.mp3':next.settings.stream;listen(radio,next.source);for(const ev of ['play','pause','error','ended'])radio.addEventListener(ev,syncRadio);radio.addEventListener('error',()=>notice('Радио пока недоступно. Попробуйте позже.'));if(resume&&next.settings.sound&&next.source!=='off')radio.play().catch(()=>notice('Нажмите «Радио», чтобы продолжить.'))}syncRadio();uiPhase='';paint()}
function report(finish=false){if(embedded&&parent!==window)parent.dispatchEvent(new CustomEvent('vmeste-round',{detail:{game:'grill',finish,won:false}}));else gameEvent('grill',finish,false)}
function beep(kind){if(!sound||!config.settings.sound)return;try{audioContext??=new AudioContext();audioContext.resume();const o=audioContext.createOscillator(),g=audioContext.createGain(),now=audioContext.currentTime;o.connect(g);g.connect(audioContext.destination);o.frequency.setValueAtTime(kind==='perfect'?760:kind==='good'?510:160,now);g.gain.setValueAtTime(.025,now);g.gain.exponentialRampToValueAtTime(.001,now+.13);o.start(now);o.stop(now+.15)}catch{}}
function events(){for(const e of game.drain()){
 if(e.type==='start'){report();roundReported=true}
 if(e.type==='reaction'||e.type==='result'){message=t(e.key);messageUntil=game.time+1.15;if(e.type==='result')beep(e.result)}
 if(e.type==='finish'){if(roundReported){report(true);roundReported=false}best=Math.max(best,game.score);try{localStorage.setItem('vr-minute-best',String(best))}catch{}set('#final-count',game.cooked);set('#final-score',game.score.toLocaleString('ru-RU'));set('#final-best',best.toLocaleString('ru-RU')+' очков');set('#record-message',t(game.score>startBest?'newRecord':'tryAgain'));message='';queueMicrotask(()=>$('#action').focus({preventScroll:true}))}
}}
function advance(now){let dt=(now-clock)/1000;clock=now;if(!visible||!ready)return;if(dt>1){game.pause();dt=0}game.advance(Math.max(0,dt));if(!game.paused)worldTime+=Math.min(.1,Math.max(0,dt));events()}
function paint(){
 const phase=game.phase,key=[phase,game.paused,ready,root.dataset.available,sound].join('|');if(key!==uiPhase){uiPhase=key;root.dataset.phase=phase;root.dataset.paused=String(game.paused);$('#intro').hidden=phase!=='idle';$('#result').hidden=phase!=='finished';$('#countdown').hidden=phase!=='countdown'||game.paused;$('#paused').hidden=!game.paused;$('#pause').disabled=!ready||!['playing','countdown'].includes(phase);$('#pause').textContent=t(game.paused?'resume':'pause');$('#sound').textContent=t(sound?'soundOn':'soundOff');$('#sound').setAttribute('aria-pressed',String(sound));$('#sound').disabled=!config?.settings.sound;$('#action').textContent=t(phase==='idle'?'play':phase==='finished'?'again':'stop')}
 $('#action').disabled=!ready||root.dataset.available==='false'||game.paused||phase==='countdown'||!!game.result&&phase==='playing';
 set('#time',Math.ceil(game.remaining));set('#count',game.cooked);set('#score',game.score.toLocaleString('ru-RU'));set('#best',best.toLocaleString('ru-RU'));set('#countdown',Math.max(1,Math.ceil(game.countdown)));
 $('#success-zone').style.left=((game.center-game.success/2)*100)+'%';$('#success-zone').style.width=game.success*100+'%';$('#perfect-zone').style.left=((game.center-game.perfect/2)*100)+'%';$('#perfect-zone').style.width=game.perfect*100+'%';$('#runner').style.left=(game.position*100)+'%';
 set('#reaction',game.phase==='playing'&&game.time<messageUntil?message:'');$('#hot').hidden=!game.hot||phase!=='playing';set('#hot',t('hot')+' · '+Math.ceil(Math.max(0,game.hotUntil-game.time))+' сек');$('#series').hidden=!game.streak||phase!=='playing';set('#series',t('series')+': '+game.streak);root.dataset.hot=String(game.hot);root.dataset.score=game.score;root.dataset.cooked=game.cooked;root.dataset.phase=phase;
 if(root.dataset.available==='false'){set('#notice',t('closed'));$('#notice').hidden=false}
}
function act(){if(!ready||root.dataset.available==='false'||game.paused)return;const before=game.phase;advance(performance.now());if(before==='playing'&&game.phase==='finished'){paint();return}if(game.phase==='idle'||game.phase==='finished'){game=new MinuteGame(config.settings.arcade);startBest=best;message='';game.start();clock=performance.now()}else game.hit();events();paint()}
$('#action').onclick=act;$('#playfield').addEventListener('pointerdown',e=>{if(e.target.closest('button,.sheet')||game.phase!=='playing')return;e.preventDefault();act()});$('#timing').addEventListener('pointerdown',e=>{if(game.phase!=='playing')return;e.preventDefault();act()});
function pause(){advance(performance.now());game.pause();paint()}
function resume(){if(!visible||root.dataset.available==='false')return;clock=performance.now();game.resume();paint()}
$('#pause').onclick=()=>game.paused?resume():pause();$('#resume').onclick=resume;$('#retry').onclick=()=>location.reload();
addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;if(e.code==='Escape'){game.paused?resume():pause()}if(e.code==='Space'){if(e.target.closest('button,a'))return;e.preventDefault();if(!e.repeat)act()}});
$('#sound').onclick=()=>{if(config.settings.sound){sound=!sound;beep('good');paint()}};
$('#radio').onclick=async()=>{const p=parentRadio();if(p){p.click();syncRadio();return}if(!radio||!config.settings.sound)return;try{if(radio.paused)await radio.play();else radio.pause()}catch{notice('Не удалось включить радио. Попробуйте ещё раз.')}syncRadio()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();visible=!document.hidden;clock=performance.now()});
addEventListener('message',e=>{if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='chef-visible')return;if(!e.data.visible)pause();visible=e.data.visible&&!document.hidden;clock=performance.now()});
addEventListener('blur',()=>{if(ready)pause()});
function failed(){ready=false;game.pause();view?.dispose();view=null;$('#loading').hidden=true;$('#error').hidden=false;root.dataset.renderer='unavailable';paint();$('#paused').hidden=true}
config=await configuration();configure(config);if(!embedded)gameStation(config);
try{const {createMinuteView}=await import('./minute-view.mjs?v=44');view=await createMinuteView($('#visual'),{reduced:reduced(),onLost:failed});ready=true;root.dataset.renderer=view.kind;$('#loading').hidden=true;paint()}catch{failed()}
function loop(now){requestAnimationFrame(loop);advance(now);if(!visible)return;paint();if(view){view.frame(game,worldTime);root.dataset.frame=String(++frame)}}requestAnimationFrame(loop);
let fetching=false;setInterval(async()=>{syncRadio();if(document.hidden||fetching)return;fetching=true;try{const next=await configuration();if(next.revision>=0&&(next.revision!==config.revision||next.active!==config.active))configure(next)}finally{fetching=false}},4000);
addEventListener('pagehide',()=>{radio?.pause();view?.dispose()},{once:true});
