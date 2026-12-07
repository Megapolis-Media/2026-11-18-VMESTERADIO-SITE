export const useFramePlayback=false;
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const ease=p=>p*p*(3-2*p);
// One hardware-decoded Seedance clip per visible prop. No per-frame fetches.
export class VideoActor{
 constructor(video){this.video=video;this.mode='hold';this.active=true;this.ready=false;this.loading=null;this.error=null;this.playing=false;this.target=0;this.backend='seedance-native';video.muted=true;video.defaultMuted=true;video.playsInline=true;video.controls=false;video.disablePictureInPicture=true;video.disableRemotePlayback=true;
  video.addEventListener('pause',()=>{this.playing=false});
  video.addEventListener('error',()=>{this.error=video.error;this.playing=false});
  video.addEventListener('seeked',()=>{this.seeking=false;if(this.mode==='scrub'&&Math.abs(video.currentTime-this.target)>.04)this.flush()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.video.pause();this.playing=false}});
 }
 get currentTime(){return this.video.currentTime||0}
 get end(){return Number.isFinite(this.video.duration)?Math.max(0,this.video.duration-1/24):4}
 load(){
  if(this.ready)return Promise.resolve(true);if(this.loading)return this.loading;
  this.loading=new Promise(resolve=>{const v=this.video;let timer;
   const done=ok=>{clearTimeout(timer);v.removeEventListener('loadeddata',loaded);v.removeEventListener('error',failed);this.ready=ok;this.loading=null;if(ok&&this.mode==='loop')this.play();resolve(ok)};
   const loaded=()=>done(true),failed=()=>done(false);v.addEventListener('loadeddata',loaded,{once:true});v.addEventListener('error',failed,{once:true});timer=setTimeout(failed,12000);v.preload='auto';if(!v.getAttribute('src'))v.src=v.dataset.src;v.load();
  });return this.loading;
 }
 async prepare(){if(!await this.load())return false;this.seek(0);if(!this.video.seeking)return true;return new Promise(resolve=>{let t;const done=()=>{clearTimeout(t);this.video.removeEventListener('seeked',done);resolve(true)};this.video.addEventListener('seeked',done,{once:true});t=setTimeout(done,500)})}
 seek(p){this.mode='scrub';this.video.pause();this.playing=false;this.target=this.end*clamp(p);if(!this.ready){this.load().then(()=>this.flush());return}this.flush()}
 flush(){if(!this.ready||this.seeking||Math.abs(this.video.currentTime-this.target)<.025)return;this.seeking=true;this.video.currentTime=this.target}
 hold(){this.mode='hold';if(!this.video.paused)this.video.pause();this.playing=false}
 async play(){if(!this.active||document.hidden||!this.ready||this.playing)return;this.playing=true;try{await this.video.play()}catch{this.playing=false}}
 loop(){this.mode='loop';this.video.loop=true;if(!this.ready)this.load();else if(this.video.paused)this.play()}
 visibility(active){this.active=active;if(!active){this.video.pause();this.playing=false}}
}
