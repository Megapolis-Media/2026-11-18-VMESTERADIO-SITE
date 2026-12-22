// One coordinator owns playback intent. A newer click cancels any in-flight
// start before claiming playback; native events (e.g. fullscreen controls) join
// the same coordinator.
export function mediaPlayback({change=()=>{}, silence=()=>{}}={}) {
 const media=new Set();
 let current=null, pending=null, version=0;
 const stopOthers=target=>{for(const other of media)if(other!==target&&!other.paused)other.pause()};
 function register(medium){
  if(media.has(medium))return;
  media.add(medium);
  medium.addEventListener('play',()=>{
   // A queued play event from a superseded request cannot reacquire playback.
   if(medium.paused)return;
   if(pending&&pending.medium!==medium){medium.pause();return}
   if(current!==medium)version++;
   current=medium;stopOthers(medium);silence();change();
  });
  for(const name of ['playing','pause','ended','error','emptied','volumechange'])medium.addEventListener(name,change);
 }
 async function start(medium){
  const token=++version;
  pending={medium,token};current=medium;
  stopOthers(medium);silence();change();
  try{
   await medium.play();
   if(token!==version){if(current!==medium)medium.pause();return false}
   return !medium.paused;
  }catch(error){if(token===version)throw error;return false}
  finally{if(pending?.token===token)pending=null;change()}
 }
 function pause(medium){
  if(!medium)return;
  if(current===medium){version++;pending=null}
  medium.pause();change();
 }
 return {register,start,pause,get current(){return current},get busy(){return [...media].some(m=>!m.paused&&!m.ended)}};
}

const clock=s=>{
 const n=Math.floor(Number.isFinite(s)&&s>0?s:0),h=Math.floor(n/3600),m=Math.floor(n%3600/60),sec=String(n%60).padStart(2,'0');
 return h?h+':'+String(m).padStart(2,'0')+':'+sec:m+':'+sec;
};
export function transport(root,{medium,toggle,live=()=>false}){
 const play=root.querySelector('[data-media-play]'),seek=root.querySelector('[data-media-seek]'),time=root.querySelector('[data-media-time]'),mute=root.querySelector('[data-media-mute]'),volume=root.querySelector('[data-media-volume]');
 const update=()=>{
  const m=medium(),canSeek=Boolean(m&&!live()&&Number.isFinite(m.duration)&&m.duration>0);
  const playing=Boolean(m&&!m.paused&&!m.ended);
  play.textContent=playing?'Пауза':'Играть';play.setAttribute('aria-pressed',String(playing));
  seek.disabled=!canSeek;
  if(canSeek){seek.max=m.duration;seek.value=m.currentTime}else seek.value=0;
  time.textContent=live()?'Прямой эфир':clock(m?.currentTime)+(canSeek?' / '+clock(m.duration):'');
  mute?.setAttribute('aria-pressed',String(Boolean(m?.muted)));
  if(mute)mute.textContent=m?.muted?'Включить звук':'Выключить звук';
  if(volume&&m)volume.value=m.volume;
 };
 play.onclick=toggle;
 seek.oninput=()=>{const m=medium();if(m&&!seek.disabled)try{m.currentTime=+seek.value}catch{}};
 if(mute)mute.onclick=()=>{const m=medium();if(m)m.muted=!m.muted;update()};
 if(volume)volume.oninput=()=>{const m=medium();if(m)m.volume=+volume.value;update()};
 return update;
}
