import {ScrollFilmTransport,filmTime,filmProgress,worldRect,openingRect,clamp01,idleSourceTime,idleTimeForPose,departIdleTime,scenePlacement} from './film-transport.mjs?v=74';
import {heroPropRect,riderClip,isHeroCaptureFrame} from './hero-scroll-layers.mjs?v=76';
const smooth=x=>{x=clamp01(x);return x*x*(3-2*x)};
export function installCinematicIntro({hero,player,sound,getGeometry,fallbackLayers=[],disabled=false,allowSound=true,autoplaySound=false,sceneClass='double-film-active',onError=()=>{},onFallback=()=>{},onAudioStart=()=>{},isAudioPlaying=()=>false}){
 const layer=document.createElement('div');layer.id='cinematic-intro';layer.setAttribute('aria-hidden','true');document.body.append(layer);
 const movie=document.createElement('video');movie.id='opening-film';movie.playsInline=true;movie.controls=false;movie.muted=!(autoplaySound&&allowSound);movie.defaultMuted=movie.muted;movie.preload='auto';movie.disablePictureInPicture=true;movie.disableRemotePlayback=true;layer.append(movie);
 const button=document.querySelector('#intro-sound'),mute=document.querySelector('#effects-mute'),copy=hero.querySelector('.hero-copy'),header=document.querySelector('.header'),controls=document.querySelector('.intro-sound-control');
 const soundHint=document.createElement('button');soundHint.className='intro-audio-hint';soundHint.textContent='Включить звук';soundHint.hidden=true;document.body.append(soundHint);
 soundHint.onclick=()=>(autoplaySound?!userMuted:audible)?mute.onclick():button.onclick();
 const assetRoot='/assets/film-v33/';
 let manifest,meta,variant,phase='loading',audible=false,progress=0,paused=disabled,started=false,failed=false,token=0,handoff=null;
 let displayedTime=0,displayedProgress=0,awaitingCopy=false,waitingForScene=false,primingHero=false;
 let suspendedPlayback=false,userMuted=false,autoplayBlocked=false,audioAttempt=0,variantReady=false,frozenPlacement=null,frozenWidth=0,lastVideoFrameAt=null;
 const requestedFrames=new Map();
 // Present pixels and geometry atomically; native video can advance between
 // rVFC and the next layout frame on mobile. It remains the only decoder.
 let presentedCanvas=null,heroProps=null,propsReady=false;
 function captureHeroProps(source){
  if(!meta?.musicRegions?.length)return;
  if(!heroProps){const c=document.createElement('canvas');if(!c.getContext)return;
   c.className='film-hero-props';c.setAttribute('aria-hidden','true');
   Object.assign(c.style,{position:'absolute',pointerEvents:'none',zIndex:'3',mixBlendMode:'multiply',objectFit:'contain'});document.body.append(c);heroProps=c;
  }
  const width=source.videoWidth||source.naturalWidth||source.width,height=source.videoHeight||source.naturalHeight||source.height;
  if(!width||!height)return;const scale=1;
  const w=Math.round(width*scale),h=Math.round(height*scale);
  if(heroProps.width!==w||heroProps.height!==h){heroProps.width=w;heroProps.height=h}
  const ctx=heroProps.getContext('2d');ctx.clearRect(0,0,w,h);
  for(const {box:[x0,y0,x1,y1]} of meta.musicRegions)ctx.drawImage(source,x0*width,y0*height,(x1-x0)*width,(y1-y0)*height,x0*heroProps.width,y0*heroProps.height,(x1-x0)*heroProps.width,(y1-y0)*heroProps.height);
  // Capture the exact displayed frame, including its material, lighting and
  // silhouette. Replacing these props with still artwork creates a visible cut.
  propsReady=true;
 }
 function renderHeroProps(g,showingOpening){
  const split=!showingOpening&&propsReady&&phase==='scroll';
  if(presentedCanvas)presentedCanvas.style.clipPath=split?riderClip(displayedTime,g.mobile):'none';
  if(!heroProps)return;
  const r=heroPropRect(g);heroProps.hidden=!split||waitingForScene||!variantReady||failed;
  Object.assign(heroProps.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
 }
 function paintPresented(){
  if(!presentedCanvas){const c=document.createElement('canvas');if(!c.getContext)return;
   c.className='film-presented-frame';c.setAttribute('aria-hidden','true');
   Object.assign(c.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'contain'});layer.append(c);presentedCanvas=c;
  }
  if(!movie.videoWidth||!movie.videoHeight)return;
  const scale=1;
  const w=Math.round(movie.videoWidth*scale),h=Math.round(movie.videoHeight*scale);
  if(presentedCanvas.width!==w||presentedCanvas.height!==h){presentedCanvas.width=w;presentedCanvas.height=h}
  const ctx=presentedCanvas.getContext('2d');ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(movie,0,0,w,h);
  // Intro, idle and descent share the same native-resolution image. No asset
  // replacement, independent recolouring or per-object refit at the boundary.
  movie.style.opacity='0';
 }

 // Prefer compositor callbacks while they arrive. A completed native seek
 // recovers browsers that expose rVFC but stop dispatching it for paused media.
 const frameClockMissing=()=>!movie.requestVideoFrameCallback||lastVideoFrameAt===null||performance.now()-lastVideoFrameAt>200;
 const transport=new ScrollFilmTransport(movie,{onError:fail,onDecoded:({time})=>{if(phase==='scroll'||frameClockMissing())acceptFrame(time)}});
 function acceptFrame(time){
  if(!meta||!variantReady||!Number.isFinite(time))return false;
  if(phase==='intro'&&(movie.seeking||Math.abs(time-movie.currentTime)>2/meta.fps))return false;
  // Decoder callbacks can outlive a seek/phase change (especially on reverse
  // and after tab restore). Never promote an opening frame into the hero.
  const sourceStart=meta.scrollStart??meta.join;
  const inIdle=time>=meta.idleStart-.5/meta.fps&&time<meta.idleEnd+.5/meta.fps;
  const inRide=time>=sourceStart-.5/meta.fps&&time<=meta.end+.5/meta.fps;
  if(phase==='scroll'&&!inRide)return false;
  if(phase==='idle'&&!inIdle)return false;
  if(phase==='loading')return false;
  if(meta.width&&movie.videoWidth!==meta.width)return false;
  if(meta.height&&movie.videoHeight!==meta.height)return false;
  paintPresented();displayedTime=time;
  // Capture the last native idle pose before departure. The props retain this
  // hero layout; only the separately clipped rider follows the landing camera.
  if(isHeroCaptureFrame(phase,time,meta,propsReady))captureHeroProps(presentedCanvas||movie);
  if(primingHero){
   if(!propsReady)return false;
   primingHero=false;seekScene(filmTime(progress,meta),progress);
   if(movie.seeking||transport.inFlight){renderGeometry();return true;}
  }
  if(waitingForScene&&time>=meta.join-.5/meta.fps)waitingForScene=false;
  displayedProgress=time>=sourceStart-.5/meta.fps&&time<=meta.end+.5/meta.fps?
   requestedFrames.get(Math.round(time*meta.fps))??filmProgress(time,meta):0;
  // Safari can present the preceding frame interval after seeking to the
  // last timestamp. Arrival must not require an impossible exact float match.
  if(progress>=1&&transport.target>=meta.end-.5/meta.fps&&time>=meta.end-1.5/meta.fps)displayedProgress=1;
  if(awaitingCopy&&time>=meta.join-.5/meta.fps){awaitingCopy=false;readyCopy()}
  renderGeometry();return true;
 }
 function clearMusicSurface(){for(const c of layer.children){if(c.tagName!=='CANVAS'||c===presentedCanvas)continue;c.getContext('2d')?.clearRect(0,0,c.width,c.height);c.dataset.active='false'}}
 function seekScene(time,atProgress=progress){
  clearMusicSurface();
  const frame=Math.round(time*meta.fps);requestedFrames.set(frame,atProgress);
  // The map is bounded by the finite number of encoded frames. Keep an old
  // in-flight frame even if a slow decoder coalesces more than 32 requests.
  if(!movie.seeking&&!transport.inFlight&&Math.abs(displayedTime-time)<.45/meta.fps)displayedProgress=atProgress;
  // An interrupted opening has never displayed the idle pose. Decode its
  // anchor once before the descent so decoration crops never follow the rider.
  if(meta?.musicRegions?.length&&!propsReady&&phase==='scroll'){
   primingHero=true;waitingForScene=true;transport.seek(meta.scrollStart??meta.join);return;
  }
  transport.seek(time);
 }
 function renderGeometry(){
  // Keep near-lens/cropped flight frames full-bleed. Only fit the scene into
  // the page once the source has pulled back to its complete safe composition.
  const settleDuration=meta?.settleDuration??.7;
  const g=getGeometry(),settle=smooth((displayedTime-(meta?.join??8)+settleDuration)/settleDuration);
  const showingOpening=phase==='loading'||(phase==='intro'&&displayedTime<(meta?.join??8)-.5/(meta?.fps??24));
  // During the ride, position and scale share the presented-frame clock.
  // Once landed, the rider belongs to normal document scrolling again.
  if(phase==='scroll'||phase==='idle'){copy.style.opacity=paused?'1':String(1-smooth(progress/.18));copy.inert=!paused&&progress>.06;}
  // Native wheel scrolling and video presentation can run before app rAF.
  // Use the current document position for attachment, but the presented
  // frame for the camera. Cached requested progress causes a one-frame jump
  // between absolute/fixed coordinates on a fast reverse at block two.
  const currentProgress=clamp01(scrollY/Math.max(1,g.prizeTop));
  let placement=scenePlacement(g,meta,{showingOpening,settle:phase==='loading'?0:settle,progress:currentProgress,displayedProgress,scroll:scrollY});
  // A paused picture belongs to the document. Scrolling must not secretly keep
  // seeking the ride or leave a frozen figure fixed over later sections.
  if(frozenWidth!==g.width){frozenPlacement=null;frozenWidth=g.width}
  if(paused&&!showingOpening){
   frozenPlacement??={rect:{...placement.rect,y:placement.rect.y+(placement.documentAnchored?0:scrollY)},documentAnchored:true};
   placement=frozenPlacement;
  }
  renderHeroProps(g,showingOpening);
  const {rect:r,documentAnchored}=placement;
  layer.dataset.phase=phase;layer.dataset.presentedTime=displayedTime.toFixed(3);layer.dataset.progress=displayedProgress.toFixed(4);
  layer.dataset.attachment=documentAnchored?'prize-document':'viewport';
  // Never expose a near-lens opening frame over a restored/deep-linked page
  // while the decoder is still seeking to its requested scroll pose.
  const outsideStory=scrollY>g.prizeTop+(g.landing?.height??g.heroHeight)+g.heroHeight;
  layer.style.visibility=waitingForScene||!variantReady||outsideStory||(phase==='intro'&&movie.seeking&&displayedTime===0)?'hidden':'visible';
  Object.assign(layer.style,{position:documentAnchored?'absolute':'fixed',left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
  // Keep the decoder mounted through the story even when an old pose is
  // briefly above the viewport. display:none can suppress paused-video frames
  // and deadlock the very seek needed to bring the rider back into view.
  layer.hidden=outsideStory||(paused&&r.y+r.h-(documentAnchored?scrollY:0)<0);

 }
 function ownScene(owned){for(const root of fallbackLayers)root.hidden=owned}
 ownScene(true);
 function chrome(value){if(header){header.style.opacity=String(value);header.inert=value<.8}if(controls)controls.inert=value<.8;copy.inert=value<.8;}
 if(!disabled&&scrollY<12){chrome(0);copy.style.opacity='0';player.style.opacity='0';player.inert=true;document.body.classList.add('film-loading')}
 document.body.classList.add(sceneClass);
 const timer=setTimeout(()=>{if(!variantReady)fail()},20000);
 function fail(){
  if(failed)return;failed=true;if(heroProps)heroProps.hidden=true;soundHint.hidden=true;ownScene(false);onFallback();clearTimeout(timer);movie.pause();layer.hidden=true;readyCopy();document.body.classList.remove(sceneClass);button.disabled=false;button.hidden=false;button.textContent='Повторить вступление';onError('Вступление не загрузилось. Нажмите «Повторить вступление».');
 }
 function labels(){const enabled=audible||sound.enabled;layer.dataset.audioState=userMuted?'muted':autoplayBlocked?'blocked':audible?'playing':'silent';soundHint.hidden=!allowSound||phase!=='intro'||(!autoplaySound&&enabled)||failed||isAudioPlaying();
  if(autoplaySound){const requested=!userMuted;soundHint.classList.add('intro-audio-toggle');soundHint.innerHTML=requested?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm5 4 5 6m0-6-5 6"/></svg>';soundHint.setAttribute('aria-label',requested?'Выключить звук заставки':'Включить звук заставки');soundHint.setAttribute('aria-pressed',String(requested));soundHint.title=requested?'Выключить звук заставки':'Включить звук заставки';soundHint.dataset.pending=String(autoplayBlocked&&!userMuted)}
  if(autoplayBlocked&&!userMuted){soundHint.title='Звук разрешён. Браузер включит его после касания страницы';soundHint.setAttribute('aria-description',soundHint.title)}else soundHint.setAttribute('aria-description','');
  button.disabled=!meta;button.textContent=meta?(phase==='intro'?'Включить звук':'Повторить со звуком'):'Готовим вступление…';button.hidden=enabled;mute.hidden=!enabled;mute.textContent='Звук включён';mute.setAttribute('aria-label','Выключить звуки сайта')}
 sound.onChange=labels;
 function reveal(t){document.body.style.setProperty('--intro-paper',String(1-smooth((t-(meta.join-.8))/.8)));const ui=smooth((t-(meta.join-.75))/.65);chrome(ui);copy.style.opacity=ui;player.style.opacity=isAudioPlaying()?1:ui;player.inert=Number(player.style.opacity)<.8}
 function readyCopy(){document.body.style.setProperty('--intro-paper','0');chrome(1);copy.style.opacity='1';player.style.opacity='1';player.inert=false;document.body.classList.remove('cinematic-running','scene-entering','film-loading')}
 function enterIdle({continuous=false}={}){
  if(!meta?.idleSourceFrames||paused||document.hidden||progress>.0005)return false;
  // Reverse must reach the hero pose before switching to its native idle.
  // Otherwise a delayed descent frame is suddenly fitted to the hero rectangle.
  if(phase==='scroll'&&(movie.seeking||transport.inFlight||displayedProgress>.0005||Math.abs(displayedTime-filmTime(0,meta))>1.5/meta.fps)){
   seekScene(filmTime(0,meta),0);return false;
  }
  const pose=phase==='scroll'?displayedTime:meta.scrollStart??meta.join;
  clearMusicSurface();phase='idle';handoff=null;audioAttempt++;movie.muted=true;audible=false;autoplayBlocked=false;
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
  if(!meta)return;audioAttempt++;movie.pause();movie.muted=true;audible=false;autoplayBlocked=false;handoff=null;
  waitingForScene=displayedTime<meta.join-.5/meta.fps;
  readyCopy();
  if(!enterIdle()){phase='scroll';awaitingCopy=displayedTime<meta.join-.5/meta.fps;seekScene(filmTime(progress,meta));if(!awaitingCopy)readyCopy();labels();}
 }
 function configure(){
  if(!manifest)return;const next=getGeometry().mobile?'portrait':'landscape';if(next===variant)return;
  const wasIntro=phase==='intro';variant=next;meta=manifest[variant];propsReady=false;primingHero=false;if(heroProps)heroProps.hidden=true;
  // Deep entries prime decorations from the native hero frame, not a poster.
  variantReady=false;lastVideoFrameAt=null;frozenPlacement=null;transport.release();transport.inFlight=false;transport.fps=meta.fps;requestedFrames.clear();
  audioAttempt++;movie.pause();movie.muted=!(autoplaySound&&allowSound&&!started&&!disabled&&!isAudioPlaying());movie.defaultMuted=movie.muted;audible=false;autoplayBlocked=false;displayedTime=0;displayedProgress=0;waitingForScene=started||disabled||scrollY>10||wasIntro;movie.poster=assetRoot+(!started&&!disabled&&scrollY<12?meta.entry:meta.poster);
  movie.src=assetRoot+meta.file;movie.load();
  if(started||disabled||scrollY>10||wasIntro){phase='scroll';readyCopy();seekScene(filmTime(progress,meta))}
  labels();
 }
 function start({withSound=autoplaySound}={}){
  document.body.style.setProperty('--intro-paper','1');
  if(!meta)return false;withSound=withSound&&allowSound&&globalThis.window?.vmesteSettings?.sound!==false&&!isAudioPlaying();userMuted=false;autoplayBlocked=false;const attempt=++audioAttempt;token++;failed=false;ownScene(true);started=true;phase='intro';paused=false;progress=0;handoff=null;layer.hidden=false;
  document.body.classList.add(sceneClass,'cinematic-running');document.body.classList.remove('scene-entering','film-loading');chrome(0);copy.style.opacity='0';player.style.opacity=isAudioPlaying()?'1':'0';player.inert=!isAudioPlaying();
  requestedFrames.clear();awaitingCopy=false;waitingForScene=false;displayedTime=0;displayedProgress=0;lastVideoFrameAt=null;propsReady=false;primingHero=false;if(heroProps)heroProps.hidden=true;clearMusicSurface();transport.release();if(movie.error)movie.load();movie.currentTime=0;movie.muted=!withSound;movie.defaultMuted=!withSound;movie.volume=.85;audible=withSound;
  if(withSound)onAudioStart();const run=token;
  // User-gesture play is synchronous; native AAC and picture share this clock.
  let playing;try{playing=movie.play()}catch(e){playing=Promise.reject(e)}
  if(withSound)sound.enable();
  Promise.resolve(playing).catch(()=>{
   if(run!==token||attempt!==audioAttempt||phase!=='intro')return;
   // Audible autoplay may be denied. Continue the SAME clock muted, then let
   // a real tap unlock audio; do not skip/restart the approved introduction.
   movie.muted=true;audible=false;autoplayBlocked=withSound;sound.disable();labels();
   Promise.resolve(movie.play()).catch(()=>{if(run===token&&attempt===audioAttempt&&phase==='intro'){hold();onError('Нажмите, чтобы запустить вступление.')}});
  });labels();return true;
 }
 function silence(){audioAttempt++;audible=false;movie.muted=true;autoplayBlocked=false;sound.disable();labels()}
 function finish(){started=true;token++;if(meta){if(phase==='intro'||paused||document.hidden)hold()}else{started=true;phase='scroll';readyCopy()}}
 function update({paused:motionPaused=false}={}){
  if(failed)return;paused=motionPaused;if(!paused)frozenPlacement=null;const g=getGeometry();progress=clamp01(scrollY/Math.max(1,g.prizeTop));
  // User navigation wins even before the manifest/media arrives. Latch it so
  // returning to the top cannot unexpectedly restart a late-loading intro.
  if((phase==='loading'||phase==='intro')&&scrollY>12){
   started=true;token++;readyCopy();
   if(meta)hold();else{phase='scroll';waitingForScene=true;}
  }
  configure();
  transport.sync();
  // Never read a requested seek as a decoded frame. Outside a pending seek,
  // native media time also recovers browsers with absent/stalled rVFC delivery.
  if(!movie.seeking&&!transport.inFlight&&frameClockMissing())acceptFrame(movie.currentTime);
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
   }else if((movie.currentTime>=meta.idleEnd-.025||movie.currentTime<meta.idleStart-.5/meta.fps)&&!movie.seeking){transport.seek(meta.idleStart)}
  }else if(phase==='scroll'&&!document.hidden&&!paused){
   if(progress<=.0005){enterIdle()}
   else{
    let t=filmTime(progress,meta);
    if(handoff){if(progress>=(meta.scrollKnots?.[1]?.[0]??.15))handoff=null;else t=departIdleTime(progress,handoff.from,handoff.progress,meta)}
    seekScene(Math.round(t*meta.fps)/meta.fps);
   }
  }
  renderGeometry();
 }
 movie.addEventListener('loadeddata',()=>{
  if(failed)return;
  // During a portrait/landscape change ignore callbacks from the old decoder.
  if(meta?.width&&movie.videoWidth!==meta.width)return;
  if(meta?.height&&movie.videoHeight!==meta.height)return;
  if(variantReady){transport.sync();return}
  variantReady=true;clearTimeout(timer);
  if(!started&&!disabled&&scrollY<12){if(!document.hidden)start()}else{hold()}
 });
 movie.addEventListener('error',fail);
 movie.addEventListener('seeking',clearMusicSurface);
 movie.addEventListener('seeked',()=>{if(phase==='idle'&&!paused&&!document.hidden&&progress<=.0005&&!transport.inFlight&&!movie.seeking&&movie.currentTime>=meta.idleStart-.5/meta.fps&&movie.currentTime<meta.idleEnd){transport.release();movie.muted=true;Promise.resolve(movie.play()).catch(()=>{phase='scroll';transport.seek(meta.join)})}});
 movie.addEventListener('ended',()=>{if(phase==='idle')transport.seek(meta.idleStart);else hold()});
 if(movie.requestVideoFrameCallback){
  const frame=(_now,{mediaTime})=>{
   // A delayed callback from the previous seek must not rewind the camera.
   const stale=movie.paused&&!movie.seeking&&Math.abs(mediaTime-movie.currentTime)>1.5/(meta?.fps??24);
   if(!failed&&phase==='intro'&&scrollY>12){started=true;token++;progress=clamp01(scrollY/Math.max(1,getGeometry().prizeTop));hold();}
   const accepted=!failed&&meta&&!stale&&acceptFrame(mediaTime);
   if(accepted)lastVideoFrameAt=performance.now();
   if(accepted&&!document.hidden&&!paused){
    if(phase==='intro'&&scrollY<=12&&mediaTime>=meta.join-.025)enterIdle({continuous:true});
    else if(phase==='idle'&&mediaTime>=meta.idleEnd-.025&&!movie.seeking)transport.seek(meta.idleStart);
   }
   movie.requestVideoFrameCallback(frame);
  };
  movie.requestVideoFrameCallback(frame);
 }
 function unlockSound(){
  const attempt=++audioAttempt;onAudioStart();movie.muted=false;movie.defaultMuted=false;movie.volume=.85;audible=true;autoplayBlocked=false;
  Promise.resolve(movie.play()).catch(()=>{if(attempt!==audioAttempt||phase!=='intro')return;audible=false;movie.muted=true;autoplayBlocked=true;sound.disable();labels()});sound.enable();labels();
 }
 button.onclick=()=>{
  if(!allowSound||globalThis.window?.vmesteSettings?.sound===false||isAudioPlaying())return;userMuted=false;
  if(phase==='intro'){
   unlockSound();
  }else{scrollTo({top:0,behavior:'instant'});start({withSound:true})}
 };
 mute.onclick=()=>{userMuted=true;silence()};
 // No player chrome over the opening. A genuine tap on the snow can unlock
 // sound without restarting it; controls become available in the final hero.
 function unlockOnGesture(e){
  if(!allowSound||globalThis.window?.vmesteSettings?.sound===false||isAudioPlaying()||userMuted||phase!=='intro'||audible||e.target?.closest?.('a,button,input,textarea,select'))return;
  if(e.type==='keydown'&&(e.repeat||e.metaKey||e.ctrlKey||e.altKey||['Shift','Control','Alt','Meta','Tab','Escape'].includes(e.key)))return;
  unlockSound();
 }
 // Touch browsers grant audio activation on release, desktops on press/key.
 // Register both; audible/userMuted keep a gesture from playing twice or
 // overriding the visitor's explicit mute choice.
 document.addEventListener('pointerdown',unlockOnGesture);
 document.addEventListener('pointerup',unlockOnGesture);
 document.addEventListener('click',unlockOnGesture);
 document.addEventListener('keydown',unlockOnGesture);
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
 return{start,finish,silence,update,get active(){return phase==='intro'},get ownsScene(){return !failed},get progress(){return progress},get state(){return{phase,variant,progress,paused,musicRegions:meta?.musicRegions,idleStart:meta?.idleStart,idleEnd:meta?.idleEnd,fps:meta?.fps,seeking:movie.seeking||transport.inFlight,time:movie.currentTime,displayedTime,displayedProgress,muted:movie.muted,ready:movie.readyState,error:movie.error?.message||null,transport:transport.state}}};
}
