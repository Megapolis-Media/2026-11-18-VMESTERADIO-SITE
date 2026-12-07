// The sports mix sits under the station. No second music track plays in the race.
export function raceAudio(){
  let ctx,bus,buffer,wind,volume,filter,active=false,enabled=true,lastCheer=-10;
  try{enabled=localStorage.getItem('vr-descent-effects')!=='off'}catch{}
  function ensure(){
    if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
      ctx=new A();bus=ctx.createGain();bus.gain.value=.36;bus.connect(ctx.destination);
      buffer=ctx.createBuffer(1,ctx.sampleRate*1.6,ctx.sampleRate);const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      wind=ctx.createBufferSource();wind.buffer=buffer;wind.loop=true;filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=720;volume=ctx.createGain();volume.gain.value=0;wind.connect(filter).connect(volume).connect(bus);wind.start();
    }if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function noise(time,len,hz,amp,type='bandpass'){if(!ctx)return;const b=ctx.createBufferSource(),f=ctx.createBiquadFilter(),v=ctx.createGain();b.buffer=buffer;f.type=type;f.frequency.value=hz;v.gain.setValueAtTime(.0001,time);v.gain.exponentialRampToValueAtTime(amp,time+.012);v.gain.exponentialRampToValueAtTime(.0001,time+len);b.connect(f).connect(v).connect(bus);b.start(time);b.stop(time+len+.01);b.onended=()=>{b.disconnect();f.disconnect();v.disconnect()}}
  function bell(now,hz,amp){const o=ctx.createOscillator(),v=ctx.createGain();o.type='sine';o.frequency.value=hz;v.gain.setValueAtTime(amp,now);v.gain.exponentialRampToValueAtTime(.0001,now+.20);o.connect(v).connect(bus);o.start(now);o.stop(now+.21);o.onended=()=>{o.disconnect();v.disconnect()}}
  function cheer(force=false){
    if(!ctx||!active||!enabled)return;const now=ctx.currentTime;if(!force&&now-lastCheer<2)return;lastCheer=now;
    noise(now,.77,1100,.11);for(let i=0;i<13;i++)noise(now+.09+i*.052+Math.random()*.045,.046+Math.random()*.045,1600+Math.random()*1000,.065);
    bell(now+.15,780,.016);bell(now+.42,1050,.015)
  }
  return {get enabled(){return enabled},set(on){enabled=on;try{localStorage.setItem('vr-descent-effects',on?'on':'off')}catch{}if(on){ensure()}if(bus)bus.gain.setTargetAtTime(on?.36:0,ctx.currentTime,.025)},start(){active=true;if(enabled)ensure()},quiet(){active=false;if(volume)volume.gain.setTargetAtTime(0,ctx.currentTime,.05)},update(g){
    if(!volume)return;
    const rush=g.air?.037+Math.min(.035,Math.abs(g.vertical)*.002):.012+g.speed*.0009+g.slip*.0048;
    volume.gain.setTargetAtTime(active&&enabled?rush+Math.abs(g.wind)*.0018:0,ctx.currentTime,.11);
    filter.frequency.setTargetAtTime(g.air?1600+g.speed*18:g.snowType==='ice'?1400:740+g.slip*38,ctx.currentTime,.14)
  },event(e){if(!ctx||!enabled||!active)return;const t=ctx.currentTime;if(e.kind==='food'){bell(t,784,.043);bell(t+.058,1174,.032)}else if(e.kind==='hit'){noise(t,.24,e.breakable?2900:370,.22);if(e.breakable)bell(t,1960,.03)}else if(e.kind==='landing'){noise(t,.23,530,.17);if(e.count||e.superJump)cheer()}else if(e.kind==='sector'||e.kind==='finish')cheer()},cheer}
}
