import{test}from'node:test';
import assert from'node:assert/strict';
import{WinterSound}from'../public/winter-sound.mjs';
globalThis.document={hidden:false};
const log=[];
globalThis.AudioContext=class{
 constructor(){this.state='suspended';this.currentTime=0;this.destination={}}
 resume(){log.push('resume');this.state='running';return Promise.resolve()}
 decodeAudioData(){return Promise.resolve({duration:5})}
 createGain(){return{connect(){},disconnect(){},gain:{value:.85,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}}}
 createBufferSource(){return{connect(){},disconnect(){},start(...args){log.push(['start',...args])},stop(){log.push('stop')}}}
};
globalThis.fetch=async()=>{log.push('fetch');return{ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}};
test('sound remains locked until a gesture; resume precedes network loads',async()=>{
 log.length=0;const s=new WinterSound();s.sync(1,true);assert.deepEqual(s.state.active,[]);
 const pending=s.enable();assert.equal(log[0],'resume');await pending;s.sync(2.1,true);
 assert.deepEqual(s.state.active,['winter-intro']);assert.deepEqual(log.find(x=>Array.isArray(x)),['start',0,2.1]);
 s.disable();assert.deepEqual(s.state.active,[]);assert.equal(s.enabled,false);
});
test('picture clock resynchronizes sound after a seek; stopping picture stops audio',async()=>{
 const s=new WinterSound();await s.enable();s.sync(.5,true);const old=s.sources.get('winter-intro');s.ctx.currentTime=.08;s.sync(.58,true);assert.equal(s.sources.get('winter-intro'),old);
 s.sync(2.4,true);assert.notEqual(s.sources.get('winter-intro'),old);assert.equal(s.sources.get('winter-intro').offset,2.4);
 s.sync(2.4,false);assert.deepEqual(s.state.active,[]);
});
test('radio and greetings suppress both intro and descent effects',async()=>{
 let busy=false;const s=new WinterSound({busy:()=>busy});await s.enable();s.sync(1,true);busy=true;s.sync(1.1,true);assert.deepEqual(s.state.active,[]);assert.equal(s.play('snowman-descent'),false);
});
test('snowman cue only triggers at forward descent and stops on return or landing',async()=>{
 const s=new WinterSound();await s.enable();s.scroll(0);s.scroll(.1);assert.deepEqual(s.state.active,[],'preparation poses must be silent');s.scroll(.3);assert.deepEqual(s.state.active,['snowman-descent']);const first=s.sources.get('snowman-descent');s.scroll(.5);assert.equal(s.sources.get('snowman-descent'),first);
 s.scroll(.99);assert.deepEqual(s.state.active,[]);s.scroll(.2);assert.deepEqual(s.state.active,[]);s.scroll(0);assert.equal(s.descentArmed,true);
});
test('mute while decoding cannot start playback afterwards; hidden tab is silent',async()=>{
 const s=new WinterSound();const pending=s.enable();s.disable();assert.equal(await pending,false);s.sync(1,true);assert.deepEqual(s.state.active,[]);
 await s.enable();document.hidden=true;s.sync(1,true);assert.deepEqual(s.state.active,[]);document.hidden=false;
});
