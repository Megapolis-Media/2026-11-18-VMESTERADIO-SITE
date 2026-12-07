// The renderer never awards points: all rules live in this deterministic clock.
export const SHIFTS = [
 {title:'Гости — наш приоритет',goal:3,brief:'Первые гости уже здесь. Приготовь 3 порции вовремя.'},
 {title:'Мы — команда',goal:4,brief:'Ещё 4 порции. Зови команду, когда нужна подстраховка.'},
 {title:'Забота о тех, кто рядом',goal:5,brief:'Финальные 5 порций — и праздничный сюрприз для всех!'}
];
export const LABELS={empty:'Скоро новая',raw:'Готовится',ready:'Перевернуть',flipped:'Вторая сторона',done:'Подать',burnt:'Очистить'};
export class GrillGame {
 constructor(){this.reset()}
 reset(){this.status='idle';this.fire=false;this.elapsed=0;this.remaining=60;this.served=0;this.points=0;this.combo=0;this.bestCombo=0;this.burnt=0;this.stage=0;this.stageServed=0;this.completed=[];this.charge=0;this.protectedUntil=0;this.bonusSerial=0;this.events=[];this.slots=Array.from({length:4},(_,i)=>({state:'empty',age:0,wait:i*.55,serial:0}));}
 start(){this.reset();this.status='playing';this.emit('start');}
 emit(type,data={}){this.events.push({type,...data});}
 drain(){return this.events.splice(0)}
 set(slot,state){slot.state=state;slot.age=0;if(state==='raw')slot.serial++;}
 get protected(){return this.protectedUntil>this.elapsed}
 get speed(){return [1,.92,.84][this.stage]}
 get window(){return 3.8}
 advance(dt){if(this.status!=='playing'||!Number.isFinite(dt)||dt<=0)return;while(dt>1e-8&&this.status==='playing'){const step=Math.min(dt,.05,this.remaining);this.step(step);dt-=step;}}
 step(dt){this.elapsed+=dt;this.remaining=Math.max(0,60-this.elapsed);for(let i=0;i<4;i++){const s=this.slots[i];if(!(this.protected&&(s.state==='ready'||s.state==='done')))s.age+=dt;
  if(s.state==='empty'&&s.age>=s.wait)this.set(s,'raw');
  else if(s.state==='raw'&&s.age>=1.9*this.speed){this.set(s,'ready');this.emit('ready',{slot:i});}
  else if(s.state==='flipped'&&s.age>=1.6*this.speed){this.set(s,'done');this.emit('done',{slot:i});}
  else if((s.state==='ready'||s.state==='done')&&s.age>=this.window){this.set(s,'burnt');this.combo=0;this.burnt++;this.emit('burnt',{slot:i});}
 }
 if(this.slots.every(s=>s.state==='burnt')){this.fire=true;this.status='lost';this.emit('fire');this.emit('finish',{won:false,reason:'fire'});return;}
 if(this.remaining<1e-7){this.remaining=0;this.status='lost';this.emit('finish',{won:false});}}
 tap(i){if(this.status!=='playing'||!Number.isInteger(i)||!this.slots[i])return false;const s=this.slots[i];
  if(s.state==='ready'){this.set(s,'flipped');this.emit('flip',{slot:i});return true;}
  if(s.state==='done'){const perfect=s.age<1.5;this.served++;this.stageServed++;this.combo++;this.bestCombo=Math.max(this.combo,this.bestCombo);this.charge=Math.min(3,this.charge+1);this.points+=10+(perfect?5:0)+Math.min(5,this.combo);this.set(s,'empty');s.wait=.65;this.emit('serve',{slot:i,perfect});
   if([4,8,10].includes(this.served)){const kind=['snow','gift','team'][this.bonusSerial++%3];if(kind==='snow')this.protectedUntil=this.elapsed+7;if(kind==='gift')this.points+=50;if(kind==='team')this.charge=3;this.emit('bonus',{kind});}
   if(this.stageServed>=SHIFTS[this.stage].goal){this.completed.push(this.stage);if(this.stage===2){this.status='won';this.emit('finish',{won:true});}else{this.stage++;this.stageServed=0;this.emit('stage',{stage:this.stage});}}
   return true;
  }
  if(s.state==='burnt'){this.set(s,'empty');s.wait=.45;this.emit('clean',{slot:i});return true;}
  this.emit('early',{slot:i});return false;
 }
 help(){if(this.status!=='playing'||this.charge<3)return false;const candidates=this.slots.map((s,i)=>({s,i})).filter(({s})=>s.state==='ready'||s.state==='burnt');if(!candidates.length)return false;this.charge=0;for(const{s,i}of candidates){this.set(s,s.state==='ready'?'flipped':'empty');s.wait=.4;this.emit(s.state==='flipped'?'flip':'clean',{slot:i,assisted:true});}this.protectedUntil=Math.max(this.protectedUntil,this.elapsed+4);this.emit('help');return true;}
 pause(){if(this.status==='playing'){this.status='paused';this.emit('pause');}}
 resume(){if(this.status==='paused'){this.status='playing';this.emit('resume');}}
}
