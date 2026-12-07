import {balanceFrom} from './minute-settings.mjs';
export class MinuteGame{
 constructor(settings={},random=Math.random){this.settings=balanceFrom(settings);this.random=random;this.reset()}
 reset(){Object.assign(this,{phase:'idle',paused:false,time:0,countdown:3,score:0,cooked:0,streak:0,hotUntil:0,position:0,center:.5,success:.12,perfect:.02,result:null,transition:0,transitionDuration:this.settings.transition,age:0,events:[],number:0,finishCount:0});this.next()}
 start(){this.reset();this.phase='countdown'}
 get remaining(){return Math.max(0,60-this.time)}
 get hot(){return this.time<this.hotUntil}
 get cooking(){return this.age/this.life}
 next(){const s=this.settings,level=this.time<s.stage2?0:this.time<s.stage3?1:2;this.number++;this.age=0;this.result=null;this.transition=0;this.center=level===0?.5:.3+this.random()*.4;this.success=s.success*(level===2?s.lateWidth:1);this.perfect=s.perfect*(this.hot?s.hotWidth:1);this.speed=[s.speed1,s.speed2,s.speed3][level]*(1+(this.random()*2-1)*s.variation)*(this.hot?s.hotSpeed:1);this.direction=level>0&&this.random()<.5?-1:1;this.position=this.direction===1?0:1;this.life=Math.min(s.cookSeconds,s.passes/this.speed)}
 advance(dt){if(this.paused||!['countdown','playing'].includes(this.phase)||!Number.isFinite(dt)||dt<=0)return;
 if(this.phase==='countdown'){const used=Math.min(dt,this.countdown);this.countdown-=used;dt-=used;if(this.countdown<=1e-8){this.countdown=0;this.phase='playing';this.events.push({type:'start'})}else return}
 while(dt>1e-8&&this.phase==='playing'){
 const step=Math.min(dt,60-this.time,this.result?this.transitionDuration-this.transition:this.life-this.age),before=this.remaining;
 this.time+=step;dt-=step;
 for(const [at,key]of [[10,'last10'],[5,'last5'],[2,'last2']])if(before>at&&this.remaining<=at)this.events.push({type:'reaction',key});
 if(this.result)this.transition+=step;else{this.age+=step;const p=(this.age*this.speed)%2;this.position=this.direction===1?(p<=1?p:2-p):(p<=1?1-p:p-1)}
 if(this.time>=60-1e-8){this.time=60;this.phase='finished';this.finishCount++;this.events.push({type:'finish'});break}
 if(this.result&&this.transition>=this.transitionDuration-1e-8)this.next();else if(!this.result&&this.age>=this.life-1e-8)this.resolve('miss');
 }
 }
 hit(){if(this.phase!=='playing'||this.paused||this.result)return null;const d=Math.abs(this.position-this.center);return this.resolve(d<=this.perfect/2+1e-9?'perfect':d<=this.success/2+1e-9?'good':'miss')}
 resolve(result){this.result=result;this.transition=0;let points=0,key;
 if(result==='perfect'){points=this.hot?300:200;this.streak++;key='perfect'+(1+(this.number-1)%3);if(this.streak===3||this.streak===5||this.streak===10)key='streak'+this.streak;if(this.streak===3)this.hotUntil=this.time+this.settings.hotSeconds}
 else{this.streak=0;points=result==='good'?100:0;key=result==='good'?'good':'miss'+(1+(this.number-1)%3)}
 if(result!=='miss')this.cooked++;this.score+=points;this.events.push({type:'result',result,points,key});return result}
 pause(){if(['playing','countdown'].includes(this.phase))this.paused=true}
 resume(){this.paused=false}
 drain(){return this.events.splice(0)}
}
