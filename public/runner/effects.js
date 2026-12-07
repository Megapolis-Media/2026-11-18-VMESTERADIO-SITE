// A separate, opt-in effects bus. Never access or reroute the radio element.
export function gameEffects(settings,radioPlaying=()=>false){
  let context,bus,enabled=false;const voices=new Set();
  const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  function quiet(){for(const o of voices){try{o.stop()}catch{}}voices.clear()}
  async function set(on){
    if(!on){enabled=false;quiet();return false}
    if(ios&&radioPlaying())return false;
    try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
      if(!context){context=new Audio();bus=context.createGain();bus.gain.value=settings.volume;bus.connect(context.destination)}
      await context.resume();enabled=context.state==='running';return enabled;
    }catch{enabled=false;return false}
  }
  function tone(frequency,delay,duration,volume,type='sine'){
    const o=context.createOscillator(),v=context.createGain(),t=context.currentTime+delay;o.type=type;o.frequency.value=frequency;v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(volume,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(v).connect(bus);voices.add(o);o.start(t);o.stop(t+duration+.01);o.onended=()=>{voices.delete(o);o.disconnect();v.disconnect()};
  }
  function event(kind){if(!enabled||context?.state!=='running'||ios&&radioPlaying())return;
    if(kind==='food')tone(1174,0,settings.pickupSeconds,.65);
    if(kind==='hit')tone(110,0,settings.hitSeconds,.8);
    if(kind==='record'){tone(784,0,settings.recordSeconds*.48,.6);tone(1174,settings.recordSeconds*.4,settings.recordSeconds*.6,.5)}
  }
  return {set,event,quiet,get enabled(){return enabled},dispose(){enabled=false;quiet();context?.close().catch(()=>{})}};
}
