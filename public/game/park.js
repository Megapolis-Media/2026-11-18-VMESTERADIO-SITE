import {Race,DT,LENGTH,SECTORS,FOOD_NAMES,TAU,clamp} from './engine.js';
import {ROUNDS,roundFor,missionValue,missionComplete,restoreTour,advanceTour,tourTotals} from './tour.js';
import {parkRadio} from './radio.js';
import {raceAudio} from './race-audio.js';
import {gameEvent} from '../station.mjs';
const $=id=>document.getElementById(id);
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches,coarse=matchMedia('(pointer:coarse)').matches;
let mode='poster',pausedFrom='run',race,world,renderer,canvas,loading=false,clock=0,previous=0,acc=0,intro=0,lastPaint=-1,noticeTimer,feedbackUntil=-1,jumpEdge=false,stick=0,stickId=null,driftId=null,trickId=null;
const keys=new Set(),audio=raceAudio();
const tourKey='vr-cup-rounds-v1';
function read(key){try{return localStorage.getItem(key)}catch{return null}}
function write(key,value){try{localStorage.setItem(key,value)}catch{}}
let results=restoreTour(read(tourKey)),resultAction=1,scoreBefore=0,missionFlag=false;
let broadcast=read('vr-descent-camera')!=='chase';
function nextLap(){return results.length>=ROUNDS.length?1:results.length+1}
function posterState(){
  const lap=nextLap(),next=roundFor(lap);
  $('saved-round').hidden=false;$('fresh').hidden=lap===1;
  $('saved-round').textContent=results.length===3?'Кубок пройден · '+number.format(tourTotals(results).score)+' очков':
    (lap>1?'Открыт круг ':'Круг ')+lap+' · '+next.title+' — '+(lap===1?'6 хитов меню':lap===2?'35 м в заносе':'сальто с трамплина');
  $('start').firstChild.textContent=lap===1?'На старт ':'Продолжить '
}
function cameraLabel(){const name=broadcast?'Спортэфир':'Погоня';$('view-name').textContent=name;$('view').setAttribute('aria-pressed',String(broadcast));$('view').setAttribute('aria-label','Камера «'+name+'». Переключить ракурс');$('view').title='Сменить ракурс (C)'}
function toggleView(){
  broadcast=!broadcast;write('vr-descent-camera',broadcast?'sport':'chase');cameraLabel();
  if(mode==='run')feedback(broadcast?'Камера «Спортэфир»':'Камера «Погоня»',1);
  canvas?.focus({preventScroll:true})
}
$('view').onclick=toggleView;
function note(message){$('status').textContent=message;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('status').textContent='',3500)}
const radio=parkRadio($('radio'),$('radio-text'),note);
function modeTo(next){mode=next;document.body.dataset.screen=next;
  for(const [id,on] of [['poster',next==='poster'],['guide',next==='guide'],['hud',next==='run'],['count',next==='count'],['view',next==='run'||next==='count'],['pause',next==='run'||next==='count'],['summary',next==='pause'||next==='result']])$(id).hidden=!on;
  previous=0;acc=0;if(next==='poster')posterState()
}
function resetInput(){keys.clear();stick=0;jumpEdge=false;stickId=driftId=trickId=null;for(const id of ['stick','drift','trick'])$(id).classList.remove('active');$('stick').querySelector('i').style.transform=''}
function clear(){resetInput();world?.dispose();world=null;race=null;audio.quiet();$('feedback').textContent='';$('air-info').textContent='';feedbackUntil=-1}
function setEffects(){$('effects').textContent='Звуки трассы '+(audio.enabled?'включены':'выключены');$('effects').setAttribute('aria-pressed',String(audio.enabled))}
$('effects').onclick=()=>{audio.set(!audio.enabled);setEffects()};
$('help').onclick=()=>{modeTo('guide');$('guide-back').focus({preventScroll:true})};
$('guide-back').onclick=()=>{modeTo('poster');$('help').focus({preventScroll:true})};
$('menu').onclick=()=>{clear();modeTo('poster');$('start').focus({preventScroll:true})};
$('start').onclick=$('guide-start').onclick=()=>start(nextLap());
$('fresh').onclick=()=>start(1);
$('again').onclick=()=>start(mode==='pause'?race.lap:resultAction);
function pause(){
  if(!['run','count'].includes(mode))return;pausedFrom=mode;resetInput();audio.quiet();modeTo('pause');setEffects();
  $('again').classList.remove('primary');$('summary-over').textContent='Круг '+race.lap+' из 3 · '+SECTORS[race.sector].name;$('summary-title').textContent='Пауза';$('summary-desc').textContent=race.round.briefing;$('stats').replaceChildren();$('resume').hidden=false;$('again').textContent='Начать круг заново';$('resume').focus({preventScroll:true})
}
function resume(){if(mode!=='pause')return;audio.start();modeTo(pausedFrom);canvas.focus({preventScroll:true})}
$('pause').onclick=pause;$('resume').onclick=resume;
const number=new Intl.NumberFormat('ru-RU'),elapsed=s=>Math.floor(s/60)+' мин '+String(Math.floor(s%60)).padStart(2,'0')+' с';
function finish(){
  if(mode==='result')return;audio.event({kind:'finish'});audio.quiet();resetInput();
  const passed=missionComplete(race),current=race.round;
  results=advanceTour(results,race);write(tourKey,JSON.stringify(results));
  const champion=passed&&race.lap===ROUNDS.length,total=tourTotals(results);
  gameEvent('descent',true,passed);modeTo('result');setEffects();$('resume').hidden=true;$('again').classList.add('primary');
  resultAction=passed?nextLap():race.lap;
  $('again').textContent=champion?'Новый чемпионат':passed?'На круг '+resultAction:'Повторить круг';
  $('summary-over').textContent='Кубок Красной Поляны · Круг '+race.lap+' из 3';
  $('summary-title').textContent=champion?'Кубок Ваш!':passed?'Круг пройден':'Ещё попытка';
  if(champion){
    const best=Math.max(total.score,Number(read('vr-descent-cup-best'))||0);write('vr-descent-cup-best',String(best));
    $('summary-desc').textContent='Все три миссии выполнены. '+number.format(total.score)+' очков за чемпионат. Личный рекорд — '+number.format(best)+'.'
  }else if(passed){$('summary-desc').textContent='Дальше — «'+roundFor(resultAction).title+'». '+roundFor(resultAction).briefing}
  else{$('summary-desc').textContent=current.unit+' — '+Math.min(current.goal,missionValue(race))+' из '+current.goal+'. '+current.briefing}
  const board=champion?total:race,stats=$('stats');stats.replaceChildren();
  for(const [v,k] of [[number.format(board.score),'Очки'],[elapsed(board.elapsed),'Время'],[Math.floor(board.driftMetres)+' м','В заносе'],[board.bestTrick+'×','Сальто за прыжок']]){
    const cell=document.createElement('div'),b=document.createElement('b'),s=document.createElement('small');b.textContent=v;s.textContent=k;cell.append(b,s);stats.append(cell)
  }
  $('again').focus({preventScroll:true})

}
function feedback(text,duration=1.5){$('feedback').textContent=text;feedbackUntil=race.elapsed+duration}
function consume(){
  for(const e of race.events.splice(0)){
    world.event(e);if(e.kind!=='finish')audio.event(e);
    if(e.kind==='food')feedback(FOOD_NAMES[e.o.type]+'  +'+e.gain,.83);
    if(e.kind==='hit')feedback(e.breakable?'Ёлочный шар вдребезги!':e.object.type==='ice'?'Удар о лёд':'Столкновение',1);
    if(e.kind==='sector')feedback(SECTORS[e.sector].name,1.8);
    if(e.kind==='takeoff'&&e.superJump)feedback('Большой перелёт!',1.3);
    if(e.kind==='landing'){if(e.rough)feedback('Жёсткое приземление');else if(e.count===2)feedback('Двойное сальто  +1 000',2);else if(e.count)feedback(e.count>2?e.count+' сальто  +'+number.format(e.count**2*250):'Чистое сальто  +250',1.8);else if(e.superJump&&race.gapCleared)feedback('Ущелье пройдено  +350')}
    if(e.kind==='finish'){paint(.016,true);finish()}
  }
}
const surfaceNames={ice:'Лёд',packed:'Вельвет',powder:'Целина'};
function hud(){
  $('lap').textContent='Круг '+race.lap+' / '+ROUNDS.length;
  $('sector').textContent=SECTORS[race.sector].name;$('dist').textContent=Math.floor(race.d)+' м';
  $('progress').style.transform='scaleX('+race.d/LENGTH+')';$('score').textContent=number.format(scoreBefore+race.score);
  $('picks').textContent='Меню × '+race.picks;$('speed').textContent=Math.round(race.speed*3.6);
  $('surface').textContent=race.air?'В полёте':surfaceNames[race.snowType];
  const value=missionValue(race),goal=race.round.goal;
  $('mission').classList.toggle('done',value>=goal);
  $('mission').textContent=race.round.unit+' '+Math.min(value,goal)+' / '+goal+(value>=goal?' ✓':'');
  if(value>=goal&&!missionFlag){missionFlag=true;feedback('Миссия выполнена',1.8)}
  $('air-info').textContent=race.air&&race.angle>.65?Math.round(race.angle/TAU*360)+'°':race.drifting?'Занос':'';
  if(race.elapsed>feedbackUntil)$('feedback').textContent=''
}

let modules;
async function setup(){modules??=Promise.all([import('./world.js'),import('../vendor/three/three.module.min.js')]);const [worldModule,T]=await modules;
  if(!renderer){
    canvas=document.createElement('canvas');canvas.tabIndex=-1;canvas.setAttribute('aria-label','Снежный спуск, трёхмерная трасса');
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
    if(gl){const gpu=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:true});gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFSoftShadowMap;gpu.outputColorSpace=T.SRGBColorSpace;gpu.toneMapping=T.NeutralToneMapping;gpu.toneMappingExposure=.88;gpu.setPixelRatio(Math.min(window.devicePixelRatio||1,coarse?1.5:1.75));let W=0,H=0;
      renderer={render(s,c,w,h){if(w!==W||h!==H){gpu.setSize(w,h,false);W=w;H=h}gpu.render(s,c)}};
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();clear();renderer=null;canvas.remove();modeTo('poster');note('Графика перезапущена. Можно снова выйти на старт.')},{once:true})
    }else{const {softwareRenderer}=await import('./raster.js');renderer=softwareRenderer(canvas)}
    $('field').replaceChildren(canvas)
  }return worldModule
}
async function start(lap){
  if(loading)return;loading=true;clear();radio.start();audio.start();const button=mode==='guide'?$('guide-start'):mode==='poster'?$('start'):$('again');
  const label=button.innerHTML;button.disabled=true;button.textContent='Готовим трассу…';
  try{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const api=await setup();race=new Race(lap);world=api.createWorld(race,!!renderer.software);
    if(lap===1){results=[];write(tourKey,'[]')}
    scoreBefore=tourTotals(results).score;missionFlag=false;$('count-lap').textContent='Круг '+lap+' · '+race.round.title;
    $('count-goal').textContent=[null,'Соберите 6 хитов меню','Наберите 35 м в заносе','Посадите сальто с трамплина'][lap];clock=0;intro=0;lastPaint=-1;modeTo('count');$('count-num').textContent='3';resetInput();paint(1/60,true);if(document.hidden)pause();else canvas.focus({preventScroll:true})}
  catch(e){console.error('Не удалось подготовить трассу',e);clear();modeTo('poster');note('Не удалось запустить 3D-графику. Попробуйте ещё раз.')}
  finally{loading=false;button.disabled=false;button.innerHTML=label}
}
function paint(dt,force=false){if(!world||!renderer)return;if(!force&&renderer.software&&clock-lastPaint<.038)return;
  const delta=lastPaint<0?dt:Math.min(.2,clock-lastPaint);lastPaint=clock;const t=mode==='count'?intro:race.elapsed;
  const blend=mode==='count'&&motion?clamp(intro/2.5,0,1):1,curve=blend*blend*(3-2*blend);
  world.frame(Math.max(delta,1/1000),t,innerWidth,innerHeight,motion,curve,broadcast);renderer.render(world.scene,world.camera,innerWidth,innerHeight)
}
function tick(time){requestAnimationFrame(tick);if(!world||!['run','count'].includes(mode))return;const dt=previous?clamp((time-previous)/1000,0,.24):0;previous=time;clock+=dt;
  if(mode==='count'){intro+=dt;$('count-num').textContent=String(Math.max(1,Math.ceil(3-intro)));paint(dt);if(intro>=3){modeTo('run');hud();gameEvent('descent');feedback('Старт!',1.1);audio.cheer(true);canvas.focus({preventScroll:true})}return}
  acc+=dt;const steer=clamp(stick+Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA')),-1,1);
  while(acc>=DT&&race.phase==='running'){race.step(DT,{steer,drift:driftId!==null||keys.has('ShiftLeft')||keys.has('ShiftRight'),jump:jumpEdge,trick:trickId!==null||keys.has('Space')});jumpEdge=false;acc-=DT}
  consume();if(mode==='run'){hud();audio.update(race);paint(dt)}
}
addEventListener('keydown',e=>{if(mode==='pause'&&['Escape','KeyP'].includes(e.code)){e.preventDefault();resume();return}
  if(!['run','count'].includes(mode)||!['ArrowLeft','ArrowRight','KeyA','KeyD','ShiftLeft','ShiftRight','Space','KeyC','KeyP','Escape'].includes(e.code))return;
  if(e.code==='Space'&&document.activeElement?.matches('button,a'))return;e.preventDefault();if(!e.repeat&&['KeyP','Escape'].includes(e.code)){pause();return}
  if(e.code==='KeyC'){if(!e.repeat)toggleView();return}
  if(mode!=='run')return;if(!e.repeat&&e.code==='Space'&&!race.air)jumpEdge=true;keys.add(e.code)
});addEventListener('keyup',e=>keys.delete(e.code));
function stickMove(e){const r=$('stick').getBoundingClientRect();stick=clamp((e.clientX-r.left-r.width/2)/(r.width*.36),-1,1);$('stick').querySelector('i').style.transform='translateX('+Math.round(stick*r.width*.28)+'px)'}
const pad=$('stick');pad.onpointerdown=e=>{if(mode!=='run'||stickId!==null)return;e.preventDefault();stickId=e.pointerId;pad.setPointerCapture(stickId);pad.classList.add('active');stickMove(e)};pad.onpointermove=e=>{if(e.pointerId===stickId)stickMove(e)};pad.onlostpointercapture=()=>{stickId=null;stick=0;pad.classList.remove('active');pad.querySelector('i').style.transform=''};
for(const id of ['drift','trick']){const b=$(id);b.onpointerdown=e=>{if(mode!=='run')return;e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('active');if(id==='trick'){trickId=e.pointerId;jumpEdge=!race.air}else driftId=e.pointerId};b.onlostpointercapture=()=>{b.classList.remove('active');if(id==='trick')trickId=null;else driftId=null};b.onclick=e=>{if(!e.detail&&mode==='run'&&id==='trick'&&!race.air)jumpEdge=true}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});addEventListener('blur',pause);addEventListener('pagehide',pause);addEventListener('resize',()=>{if(world&&['pause','result'].includes(mode))paint(1/60,true)});
cameraLabel();posterState();setEffects();requestAnimationFrame(tick)
