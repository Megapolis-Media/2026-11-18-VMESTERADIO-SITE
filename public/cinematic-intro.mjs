import {ScrollFilmTransport,filmTime,filmProgress,worldRect,openingRect,clamp01,idleSourceTime,idleTimeForPose,departIdleTime,scenePlacement} from './film-transport.mjs?v=fix-v30';
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x)};
export function installCinematicIntro({hero,player,sound,getGeometry,fallbackLayers=[],disabled=false,onError=()=>{},onFallback=()=>{},onAudioStart=()=>{},isAudioPlaying=()=>false}){
 const layer=document.createElement('div');layer.id='cinematic-intro';layer.setAttribute('aria-hidden','true');document.body.append(layer);
 const movie=document.createElement('video');movie.id='opening-film';movie.playsInline=true;movie.controls=false;movie.muted=true;movie.defaultMuted=true;movie.preload='auto';movie.disablePictureInPicture=true;movie.disableRemotePlayback=true;layer.append(movie);
 const button=document.querySelector('#intro-sound'),mute=document.querySelector('#effects-mute'),copy=hero.querySelector('.hero-copy'),header=document.querySelector('.header'),controls=document.querySelector('.intro-sound-control');
 const soundHint=document.createElement('button');soundHint.className='intro-audio-hint';soundHint.textContent='Включить звук';soundHint.hidden=true;document.body.append(soundHint);
 soundHint.onclick=()=>button.onclick();
 const assetRoot='/assets/film-v33/';
 let manifest,meta,variant,phase='loading',audible=false,progress=0,paused=disabled,started=false,failed=false,token=0,handoff=null;
 let displayedTime=0,displayedProgress=0,awaitingCopy=false,waitingForScene=false;
 let suspendedPlayback=false;
 const requestedFrames=new Map();
 const transport=new ScrollFilmTransport(movie,{onError:fail,onDecoded:({time})=>{if(!movie.requestVideoFrameCallback)acceptFrame(time)}});
 function acceptFrame(time){
  if(!meta)return;
  displayedTime=time;
  if(waitingForScene&&time>=meta.join-.5/meta.fps)waitingForScene=false;
  const sourceStart=meta.scrollStart??meta.join;
  displayedProgress=time>=sourceStart-.5/meta.fps&&time<=meta.end+.5/meta.fps?
   requestedFrames.get(Math.round(time*meta.fps))??filmProgress(time,meta):0;
  // Safari can present the preceding frame interval after seeking to the
  // last timestamp. Arrival must not require an impossible exact float match.
  if(progress>=1&&transport.target>=meta.end-.5/meta.fps&&time>=meta.end-1.5/meta.fps)displayedProgress=1;
  if(awaitingCopy&&time>=meta.join-.5/meta.fps){awaitingCopy=false;readyCopy()}
  renderGeometry();
 }
 function seekScene(time,atProgress=progress){
  const frame=Math.round(time*meta.fps);requestedFrames.set(frame,atProgress);
  // The map is bounded by the finite number of encoded frames. Keep an old
  // in-flight frame even if a slow decoder coalesces more than 32 requests.
  if(!movie.seeking&&!transport.inFlight&&Math.abs(displayedTime-time)<.45/meta.fps)displayedProgress=atProgress;
  transport.seek(time);
 }
 function renderGeometry(){
  // Keep near-lens/cropped flight frames full-bleed. Only fit the scene into
  // the page once the source has pulled back to its complete safe composition.
  const settleDuration=meta?.settleDuration??.7;
  const g=getGeometry(),settle=smooth((displayedTime-(meta?.join??8)+settleDuration)/settleDuration);
  const showingOpening=phase==='loading'||displayedTime<(meta?.join??8)-.5/(meta?.fps??24);
  // During the ride, position and scale share the presented-frame clock.
  // Once landed, the rider belongs to normal document scrolling again.
  if(phase==='scroll'||phase==='idle'){copy.style.opacity=String(1-smooth(progress/.18));copy.inert=progress>.06;}
  // Native wheel scrolling and video presentation can run before app rAF.
  // Use the current document position for attachment, but the presented
  // frame for the camera. Cached requested progress causes a one-frame jump
  // between absolute/fixed coordinates on a fast reverse at block two.
  const currentProgress=clamp01(scrollY/Math.max(1,g.prizeTop));
  const placement=scenePlacement(g,meta,{showingOpening,settle:phase==='loading'?0:settle,progress:currentProgress,displayedProgress,scroll:scrollY});
  const {rect:r,documentAnchored}=placement;
  layer.dataset.phase=phase;layer.dataset.presentedTime=displayedTime.toFixed(3);layer.dataset.progress=displayedProgress.toFixed(4);
  layer.dataset.attachment=documentAnchored?'prize-document':'viewport';
  // Never expose a near-lens opening frame over a restored/deep-linked page
  // while the decoder is still seeking to its requested scroll pose.
  layer.style.visibility=waitingForScene?'hidden':'visible';
  Object.assign(layer.style,{position:documentAnchored?'absolute':'fixed',left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  layer.hidden=r.y+r.h-(documentAnchored?scrollY:0)<0;

 }
 function ownScene(owned){for(const root of fallbackLayers)root.hidden=owned}
 ownScene(true);
 function chrome(value){if(header){header.style.opacity=String(value);header.inert=value<.8}if(controls)controls.inert=value<.8;copy.inert=value<.8;}
 if(!disabled&&scrollY<12){chrome(0);copy.style.opacity='0';player.style.opacity='0';player.inert=true;document.body.classList.add('film-loading')}
 document.body.classList.add('double-film-active');
 const timer=setTimeout(()=>{if(phase==='loading')fail()},20000);
 function fail(){
  if(failed)return;failed=true;soundHint.hidden=true;ownScene(false);onFallback();clearTimeout(timer);movie.pause();layer.hidden=true;readyCopy();document.body.classList.remove('double-film-active');button.disabled=false;button.hidden=false;button.textContent='Повторить вступление';onError('Вступление не загрузилось. Нажмите «Повторить вступление».');
 }
 function labels(){const enabled=audible||sound.enabled;soundHint.hidden=phase!=='intro'||enabled||failed;button.disabled=!meta;button.textContent=meta?(phase==='intro'?'Включить звук':'Повторить со звуком'):'Готовим вступление…';button.hidden=enabled;mute.hidden=!enabled;mute.textContent='Звук включён';mute.setAttribute('aria-label','Выключить звуки сайта')}
 sound.onChange=labels;
 function reveal(t){const ui=smooth((t-(meta.join-.75))/.65);chrome(ui);copy.style.opacity=ui;player.style.opacity=isAudioPlaying()?1:ui;player.inert=Number(player.style.opacity)<.8}
 function readyCopy(){chrome(1);copy.style.opacity='1';player.style.opacity='1';player.inert=false;document.body.classList.remove('cinematic-running','scene-entering','film-loading')}
 function enterIdle({continuous=false}={}){
  if(!meta?.idleSourceFrames||paused||document.hidden||progress>.0005)return false;
  const pose=phase==='scroll'?displayedTime:meta.scrollStart??meta.join;
  phase='idle';handoff=null;movie.muted=true;audible=false;
  if(continuous&&meta.continuousIdle&&movie.currentTime>=meta.idleStart-.05&&movie.currentTime<meta.idleEnd){
   // Intro and waiting are adjacent frames of ONE Seedance take. Do not
   // pause, seek, exchange a poster or replace the visible surface here.
   transport.release();
  }else{
   movie.pause();transport.seek(meta.continuousIdle?idleTimeForPose(pose,meta):meta.idleStart);
   if(!movie.seeking&&!transport.inFlight){transport.release();Promise.resolve(movie.play()).catch(()=>{})}
  }
  readyCopy();labels();return true;
 }
 function hold(){
  if(!meta)return;movie.pause();movie.muted=true;audible=false;handoff=null;
  waitingForScene=displayedTime<meta.join-.5/meta.fps;
  if(!enterIdle()){phase='scroll';awaitingCopy=displayedTime<meta.join-.5/meta.fps;seekScene(filmTime(progress,meta));if(!awaitingCopy)readyCopy();labels();}
 }
 function configure(){
  if(!manifest)return;const next=getGeometry().mobile?'portrait':'landscape';if(next===variant)return;
  const wasIntro=phase==='intro';variant=next;meta=manifest[variant];transport.release();transport.inFlight=false;transport.fps=meta.fps;requestedFrames.clear();
  movie.pause();movie.muted=true;audible=false;displayedTime=0;displayedProgress=0;waitingForScene=started||disabled||scrollY>10||wasIntro;movie.poster=assetRoot+(!started&&!disabled&&scrollY<12?meta.entry:meta.poster);
  movie.src=assetRoot+meta.file;movie.load();
  if(started||disabled||scrollY>10||wasIntro){phase='scroll';readyCopy();seekScene(filmTime(progress,meta))}
  labels();
 }
 function start({withSound=false}={}){
  if(!meta)return false;token++;failed=false;ownScene(true);started=true;phase='intro';paused=false;progress=0;handoff=null;layer.hidden=false;
  document.body.classList.add('double-film-active','cinematic-running');document.body.classList.remove('scene-entering','film-loading');chrome(0);copy.style.opacity='0';player.style.opacity=isAudioPlaying()?'1':'0';player.inert=!isAudioPlaying();
  requestedFrames.clear();awaitingCopy=false;waitingForScene=false;transport.release();if(movie.error)movie.load();movie.currentTime=0;movie.muted=!withSound;movie.defaultMuted=!withSound;movie.volume=.85;audible=withSound;
  if(withSound)onAudioStart();const run=token;
  // User-gesture play is synchronous; native AAC and picture share this clock.
  let playing;try{playing=movie.play()}catch(e){playing=Promise.reject(e)}
  if(withSound)sound.enable();
  Promise.resolve(playing).catch(()=>{if(run===token){hold();onError('Нажмите «Смотреть со звуком», чтобы запустить вступление.')}});labels();return true;
 }
 function silence(){audible=false;movie.muted=true;labels()}
 function finish(){token++;if(meta){if(phase==='intro'||paused||document.hidden)hold()}else{started=true;phase='scroll';readyCopy()}}
 function update({paused:motionPaused=false}={}){
  if(failed)return;paused=motionPaused;const g=getGeometry();progress=clamp01(scrollY/Math.max(1,g.prizeTop));configure();
  // Keep camera geometry attached to the frame actually decoded/presented.
  // currentTime changes at seek request time, before the picture is ready.
  if(!movie.requestVideoFrameCallback&&!movie.seeking&&!transport.inFlight)acceptFrame(movie.currentTime);
  if(!meta){renderGeometry();return}
  if(document.hidden){renderGeometry();return}
  if(phase==='intro'){
   if(scrollY>12||paused){hold()}
   else{reveal(displayedTime);if(displayedTime>=meta.join-.025){if(!enterIdle({continuous:true}))hold()}}
  }else if(phase==='idle'){
   if(paused||document.hidden){const pose=idleSourceTime(displayedTime,meta);phase='scroll';movie.pause();transport.seek(pose)}
   else if(progress>.0005){
    handoff={from:idleSourceTime(displayedTime,meta),progress};phase='scroll';movie.pause();transport.release();
    seekScene(progress>=(meta.scrollKnots?.[1]?.[0]??.15)?filmTime(progress,meta):handoff.from);
   }else if(movie.currentTime>=meta.idleEnd-.025&&!movie.seeking){transport.seek(meta.idleStart)}
  }else if(phase==='scroll'&&!paused&&!document.hidden){
   if(progress<=.0005){if(!enterIdle())transport.seek(meta.join)}
   else{
    let t=filmTime(progress,meta);
    if(handoff){if(progress>=(meta.scrollKnots?.[1]?.[0]??.15))handoff=null;else t=departIdleTime(progress,handoff.from,handoff.progress,meta)}
    seekScene(Math.round(t*meta.fps)/meta.fps);
   }
  }
  renderGeometry();
 }
 movie.addEventListener('loadeddata',()=>{
  if(failed)return;clearTimeout(timer);
  if(!started&&!disabled&&scrollY<12){if(!document.hidden)start()}else{hold()}
 });
 movie.addEventListener('error',fail);
 movie.addEventListener('seeked',()=>{if(phase==='idle'&&!paused&&!document.hidden&&progress<=.0005){transport.release();movie.muted=true;Promise.resolve(movie.play()).catch(()=>{phase='scroll';transport.seek(meta.join)})}});
 movie.addEventListener('ended',()=>{if(phase==='idle')transport.seek(meta.idleStart);else hold()});
 if(movie.requestVideoFrameCallback){
  const frame=(_now,{mediaTime})=>{
   if(!failed&&meta){acceptFrame(mediaTime)}
   if(!failed&&meta&&!document.hidden&&!paused){
    if(phase==='intro'&&scrollY<=12&&mediaTime>=meta.join-.025)enterIdle({continuous:true});
    else if(phase==='idle'&&mediaTime>=meta.idleEnd-.025&&!movie.seeking)transport.seek(meta.idleStart);
   }
   movie.requestVideoFrameCallback(frame);
  };
  movie.requestVideoFrameCallback(frame);
 }
 button.onclick=()=>{
  if(globalThis.window?.vmesteSettings?.sound===false)return;
  if(phase==='intro'){
   onAudioStart();movie.muted=false;movie.defaultMuted=false;movie.volume=.85;audible=true;
   Promise.resolve(movie.play()).catch(()=>{audible=false;movie.muted=true;onError('Нажмите ещё раз, чтобы включить звук.')});sound.enable();labels();
  }else{scrollTo({top:0,behavior:'instant'});start({withSound:true})}
 };
 mute.onclick=()=>{audible=false;movie.muted=true;sound.disable();labels()};
 // No player chrome over the opening. A genuine tap on the snow can unlock
 // sound without restarting it; controls become available in the final hero.
 document.addEventListener('pointerdown',e=>{
  if(globalThis.window?.vmesteSettings?.sound===false||phase!=='intro'||audible||e.target?.closest?.('a,button,input,textarea,select'))return;
  onAudioStart();movie.muted=false;movie.defaultMuted=false;movie.volume=.85;audible=true;
  Promise.resolve(movie.play()).catch(()=>{audible=false;movie.muted=true;labels()});sound.enable();labels();
 });
 document.addEventListener('visibilitychange',()=>{
  if(failed)return;
  if(document.hidden){
   // Hiding a tab is not a user request to skip. Preserve the exact pose and
   // phase; a newly opened background tab must wait for its first viewing.
   suspendedPlayback=(phase==='intro'||phase==='idle')&&!paused;
   movie.pause();sound.stopAll();return;
  }
  if(!started&&!disabled&&meta&&movie.readyState>=2&&scrollY<12){start();return}
  if(suspendedPlayback){
   suspendedPlayback=false;
   if(!paused&&scrollY<12&&(phase==='intro'||phase==='idle')){
    Promise.resolve(movie.play()).catch(()=>{movie.muted=true;audible=false;labels();Promise.resolve(movie.play()).catch(()=>hold())});
   }else hold();
  }
 });
 fetch(assetRoot+'manifest.json?v=fix-v30').then(r=>{if(!r.ok)throw Error();return r.json()}).then(m=>{manifest=m;configure();update({paused:disabled})}).catch(fail);
 labels();
 return{start,finish,silence,update,get active(){return phase==='intro'},get ownsScene(){return !failed},get progress(){return progress},get state(){return{phase,variant,progress,musicRegions:meta?.musicRegions,time:movie.currentTime,displayedTime,displayedProgress,muted:movie.muted,ready:movie.readyState,error:movie.error?.message||null,transport:transport.state}}};
}
