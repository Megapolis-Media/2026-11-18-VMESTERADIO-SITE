// A gesture-unlocked audio bus. Radio and greetings always take priority.
export class WinterSound {
 constructor({busy=()=>false,onChange=()=>{}}={}){this.busy=busy;this.onChange=onChange;this.enabled=false;this.buffers=new Map();this.sources=new Map();this.ctx=null;this.loadPromise=null;this.previousP=0;this.descentArmed=true;this.lastCue=-Infinity;this.error=null;this.transport=null;}
 async enable(){
  try{
   const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)throw Error('AudioContext unavailable');
   this.ctx??=new Audio();this.enabled=true;this.onChange();
   // resume() is invoked synchronously inside the click, before any fetch.
   const resumed=this.ctx.resume();
   this.loadPromise??=Promise.all(['winter-intro','snowman-descent'].map(async name=>{const r=await fetch('/assets/sound/'+name+'.mp3?v=winter-sound-28');if(!r.ok)throw Error('Sound unavailable');this.buffers.set(name,await this.ctx.decodeAudioData(await r.arrayBuffer()))})).catch(e=>{this.loadPromise=null;throw e});
   await Promise.all([resumed,this.loadPromise]);return this.enabled;
  }catch(e){this.error=e;this.disable();return false}
 }
 disable(){this.enabled=false;this.stopAll();this.onChange()}
 stop(name){const item=this.sources.get(name);if(!item)return;this.sources.delete(name);try{item.gain.gain.cancelScheduledValues(this.ctx.currentTime);item.gain.gain.setValueAtTime(item.gain.gain.value,this.ctx.currentTime);item.gain.gain.linearRampToValueAtTime(0,this.ctx.currentTime+.018);item.source.stop(this.ctx.currentTime+.02)}catch{}if(name==='winter-intro')this.transport=null}
 stopAll(){for(const name of [...this.sources.keys()])this.stop(name)}
 play(name,offset=0){
  if(!this.enabled||!this.ctx||this.ctx.state!=='running'||this.busy()||document.hidden)return false;
  const buffer=this.buffers.get(name);if(!buffer||offset>=buffer.duration-.015)return false;
  this.stop(name);const source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=buffer;source.connect(gain);gain.connect(this.ctx.destination);gain.gain.setValueAtTime(0,this.ctx.currentTime);gain.gain.linearRampToValueAtTime(.85,this.ctx.currentTime+.012);
  const item={source,gain,at:this.ctx.currentTime,offset};this.sources.set(name,item);
  source.onended=()=>{if(this.sources.get(name)===item)this.sources.delete(name);source.disconnect();gain.disconnect()};source.start(0,Math.max(0,offset));return true;
 }
 sync(time,playing){
  if(!playing||!this.enabled||this.busy()||document.hidden){this.stop('winter-intro');return}
  const now=performance.now();if(this.transport&&time===this.transport.time&&now-this.transport.at>100){this.stop('winter-intro');return}
  if(!this.transport||time!==this.transport.time)this.transport={time,at:now};
  const item=this.sources.get('winter-intro');const clock=item?item.offset+this.ctx.currentTime-item.at:-1;
  if(!item||Math.abs(clock-time)>.11)this.play('winter-intro',time);
 }
 scroll(p,cue=.28){
  if(p<.015){this.descentArmed=true;this.stop('snowman-descent')}
  const forward=p>this.previousP,entered=forward&&this.previousP<cue&&p>=cue&&p<.8;
  if(this.descentArmed&&entered&&performance.now()-this.lastCue>5000){this.descentArmed=false;if(this.play('snowman-descent'))this.lastCue=performance.now()}
  if(p<this.previousP-.015||p>=.99)this.stop('snowman-descent');this.previousP=p;
 }
 get state(){return{enabled:this.enabled,context:this.ctx?.state||'locked',active:[...this.sources.keys()],error:this.error?.message||null}}
}
