// Activity follows actual HTMLMediaElement playback. No audio rerouting/CORS changes.
export function radioIsAudible(media,active){return !!(active&&media&&!media.paused&&!media.ended&&!media.seeking&&!media.muted&&media.volume>0&&media.readyState>=2)}
export function observeRadioActivity(media,onChange,{clock=()=>performance.now(),poll=true}={}){
 let playing=false,lastMove=0,lastPosition=Number(media.currentTime)||0,reported=false;const bindings=[];
 const isActive=()=>radioIsAudible(media,playing)&&clock()-lastMove<1600;
 function report(){const value=isActive();if(value!==reported){reported=value;onChange(value)}}
 function on(type,fn){media.addEventListener(type,fn);bindings.push([type,fn])}
 on('playing',()=>{playing=true;lastMove=clock();lastPosition=media.currentTime;report()});
 on('timeupdate',()=>{if(media.currentTime!==lastPosition){lastPosition=media.currentTime;lastMove=clock();if(!media.paused&&!media.seeking&&media.readyState>=2)playing=true}report()});
 for(const name of ['waiting','stalled','pause','ended','error','emptied','seeking'])on(name,()=>{playing=false;report()});
 on('volumechange',report);const timer=poll?setInterval(report,250):null;
 return{isActive,check:report,dispose(){if(timer!==null)clearInterval(timer);for(const[t,f]of bindings)media.removeEventListener(t,f)}};
}
