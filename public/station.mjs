import {broadcastCopy} from './broadcast-copy.mjs';
import {configureForms} from './site-forms.mjs?v=87';
import {observeBlocks} from './portal-telemetry.mjs?v=78';
import {applySiteCopy} from './copy.mjs';
const $=s=>document.querySelector(s), newId=()=>crypto.randomUUID();
function read(storage,key,fallback){try{return JSON.parse(storage.getItem(key))??fallback}catch{return fallback}}
function put(storage,key,value){try{storage.setItem(key,JSON.stringify(value))}catch{}}
function repository(name){try{return window[name]}catch{return null}}
const local=repository('localStorage'),session=repository('sessionStorage');
const browser=read(local,'vr-browser',null)||newId();put(local,'vr-browser',browser);
let events=read(session,'vr-queue',[]),sending=false,tabVisit,counter='',state;
const store=()=>put(session,'vr-queue',events);
async function send(){
 if(!events.length||sending)return;sending=true;const batch=events.slice(0,40);
 try{const r=await fetch('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({browser,events:batch}),keepalive:true});if(r.ok){const ids=new Set(batch.map(x=>x.id));events=events.filter(e=>!ids.has(e.id));store()}}catch{}finally{sending=false}
}
function add(kind,subject,quantity=0,id=newId()){
 events.push({id,kind,subject,quantity,time:Math.floor(Date.now()/1000)});if(events.length>1000)events.splice(0,events.length-1000);store();queueMicrotask(send)
}
function visit(){
 const t=Date.now(),v=read(local,'vr-visit',null),fresh=!v||t-v.last>=1800000,entry={id:fresh?newId():v.id,last:t};
 put(local,'vr-visit',entry);if(tabVisit!==entry.id){tabVisit=entry.id;add('visit','site',0,entry.id)}
}
export function goal(name){if(counter&&window.ym)window.ym(Number(counter),'reachGoal',name)}
const rounds={};export function gameEvent(game,finish=false,won=false){
 visit();if(!finish){rounds[game]=newId();add('round',game,0,rounds[game]);goal(game+'_start')}
 else if(rounds[game]){add('finish',game,Number(won&&['grill','descent','hunt'].includes(game)),rounds[game]+'-end');delete rounds[game];goal(game+'_finish')}
}
function metrika(id){if(counter===id)return;if(counter&&window.ym)window.ym(Number(counter),'destruct');counter=id;if(!id)return;
 if(!window.ym){const ym=function(){(ym.a??=[]).push(arguments)};ym.l=Date.now();window.ym=ym;const tag=document.createElement('script');tag.async=true;tag.src='https://mc.yandex.ru/metrika/tag.js';document.head.append(tag)}
 window.ym(Number(id),'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:false})
}
// Standalone kitchen uses the same visit and counter definitions as the site.
export function gameStation(config){visit();metrika(config.settings.counter)}
export function listen(media,subject){
 let active=false,last=0,frac=0,started=false;
 function flush(){if(!active)return;const t=performance.now();frac+=Math.max(0,Math.min(65,(t-last)/1000));last=t;const n=Math.floor(frac);if(n>0){frac-=n;visit();add('listen',subject,n)}}
 media.addEventListener('playing',()=>{if(!started){visit();add('play',subject);goal('radio_play');started=true}if(!active){active=true;last=performance.now()}});
 for(const e of ['waiting','stalled','seeking','pause','ended','error','emptied'])media.addEventListener(e,()=>{flush();active=false;if(['pause','ended','error','emptied'].includes(e))started=false});
 // An HTML media element can play in a background tab; count time only while it advances.
 let previous=0;media.addEventListener('timeupdate',()=>{if(!started||media.paused||media.seeking||media.readyState<2)return;if(media.currentTime!==previous&&!active){last=performance.now();active=true}previous=media.currentTime;if(active&&performance.now()-last>14000)flush()});
 addEventListener('pagehide',()=>{flush();send()})
}
export const staticView=s=>s.settings.lite||!s.settings.animation||!s.settings.profiles[s.active].visible.includes('prize');
const emergency={active:'before',revision:-1,source:'off',settings:{mode:'auto',profiles:{before:{visible:['prize','guests','chat','leaders','requests','stars','quiz','game']}},stream:'',sound:false,animation:false,lite:true,skipIntro:true,chatOpen:false,counter:'',copy:{}}};
export async function configuration(){try{const r=await fetch('/api/config',{cache:'no-store',signal:AbortSignal.timeout(5500)});if(!r.ok)throw Error();return await r.json()}catch{return emergency}}
const phaseNames={before:'До эфира',live:'В эфире',after:'Эфир завершён'};
function apply(s){
 window.vmesteSettings=s.settings;window.vmesteStage=s;document.documentElement.classList.toggle('no-sound',!s.settings.sound);
 document.querySelectorAll('main>.scene:not(#hero)').forEach(el=>{el.hidden=!s.settings.profiles[s.active].visible.includes(el.id);for(const a of document.querySelectorAll('a[href="#'+el.id+'"]'))a.hidden=el.hidden});
 const after=s.active==='after';document.body.classList.toggle('after-broadcast',after);
 $('.after-copy').hidden=!after;
 for(const node of document.querySelectorAll('[data-broadcast]'))node.textContent=broadcastCopy(s.settings,node.dataset.broadcast);
 const recordings=s.settings.editor?.archive||[],archive=$('#archive-recordings'),signature=JSON.stringify(recordings);
 if(archive.dataset.signature!==signature){
  archive.dataset.signature=signature;archive.replaceChildren();
  for(const rec of recordings){
   const card=document.createElement('article'),heading=document.createElement('h3'),audio=document.createElement('audio'),link=document.createElement('a');
   heading.textContent=rec.name;audio.controls=true;audio.preload='none';audio.src=rec.audio;link.href=rec.audio;link.download=rec.name;link.textContent='Скачать запись';card.append(heading,audio,link);archive.append(card);
  }
 }
 const phase=$('#site-period');if(phase)phase.textContent=phaseNames[s.active];const edits={...s.settings.copy};
 if(s.settings.start&&s.settings.end){
 const fmt=(v,options)=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',...options}).format(new Date(v));
 const date=v=>fmt(v,{day:'numeric',month:'long'}).toUpperCase();
 const clock=v=>fmt(v,{hour:'2-digit',minute:'2-digit'});
 const start=s.settings.start,end=s.settings.end;
 if(date(start)!=='16 ДЕКАБРЯ')edits['hero.b439923f1e43']??=date(start);
 const hours=clock(start)+'–'+(date(start)===date(end)?'':date(end)+' ')+clock(end)+' МСК';
 if(hours!=='10:00–16:00 МСК')edits['hero.79ed6c2d9e26']??=hours;
 }
 applySiteCopy(edits).then(()=>{if(s.settings.editor){$('#legal-copy').textContent=s.settings.editor.footerText;$('#legal-copy').hidden=!s.settings.editor.footerVisible}}).catch(()=>{});metrika(s.settings.counter);
 const form=$('#chat-form'),open=s.settings.chatOpen;form.querySelectorAll('input,textarea,button').forEach(el=>el.disabled=!open);
 if(!state||open!==state.settings.chatOpen||s.settings.moderated!==state.settings.moderated)$('#chat-status').textContent=open?(s.settings.moderated?'Сообщения публикуются после проверки.':'Чат открыт.'):'Приём сообщений закрыт.';
 configureForms(s.settings);state=s
}
export function station(initial,onChange){
 addEventListener('vmeste-round',e=>gameEvent(e.detail.game,e.detail.finish,e.detail.won));apply(initial);visit();observeBlocks(add);setInterval(send,5000);
 let lastActivity=0;for(const type of ['pointerdown','keydown','scroll'])addEventListener(type,()=>{if(Date.now()-lastActivity>30000){visit();lastActivity=Date.now()}},{passive:true});
 let busy=false,lastMessages=null;
 async function messages(){if($('#chat').hidden||document.querySelector('#minute-game[open]'))return;const response=await fetch('/api/chat',{cache:'no-store'});if(!response.ok)return;const rows=await response.json(),sig=JSON.stringify(rows);if(sig===lastMessages)return;lastMessages=sig;const box=$('#chat-messages');
 if(!rows.length){if(!box.querySelector('.empty')){const p=document.createElement('p');p.className='empty';p.textContent='Здесь будут ваши приветы и поздравления.';box.replaceChildren(p)}return}
 const atEnd=box.scrollHeight-box.clientHeight-box.scrollTop<30;const frag=document.createDocumentFragment();for(const r of rows){const p=document.createElement('p'),name=document.createElement('strong'),body=document.createElement('span');p.className='chat-message';name.textContent=r.author;body.textContent=r.body;p.append(name,body);if(r.official){p.classList.add('official');name.textContent='✦ '+r.author}if(r.reply_to){const reply=rows.find(x=>x.id===r.reply_to);if(reply){const quote=document.createElement('small');quote.textContent='Ответ '+reply.author+': '+reply.body.slice(0,100);p.prepend(quote)}}if(r.image){const img=document.createElement('img');img.src=r.image;img.alt='Изображение от '+r.author;img.loading='lazy';p.append(img)}frag.append(p)}box.replaceChildren(frag);if(atEnd)box.scrollTop=box.scrollHeight
 }
 let submission=null;$('#chat-form').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,button=f.querySelector('[type=submit]'),v=new FormData(f),author=v.get('name'),body=v.get('message');if(!submission||author!==submission.author||body!==submission.body)submission={browser,id:newId(),author,body};button.disabled=true;
 try{const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(submission)}),reply=await r.json();if(!r.ok)throw Error(reply.error||'Повторите отправку.');$('#chat-status').textContent=reply.status==='pending'?'Спасибо! Сообщение отправлено на проверку.':'Ваше сообщение опубликовано.';f.elements.message.value='';submission=null;goal('chat_submit');await messages()}catch(err){$('#chat-status').textContent=err.message||'Не удалось отправить сообщение. Повторите попытку.'}finally{button.disabled=!state.settings.chatOpen}};
 async function update(){if(busy)return;busy=true;try{const fresh=await configuration();if(fresh.revision>=0&&(fresh.revision!==state.revision||fresh.active!==state.active)){const prev=state;apply(fresh);onChange(fresh,prev)}if(!document.hidden)await messages()}catch{}finally{busy=false}}
 messages().catch(()=>{});setInterval(update,3000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){visit();update()}else send()});addEventListener('online',()=>{update();send()});addEventListener('pagehide',send)
}
export function staticScene(player,refresh){
 document.body.classList.remove('scene-entering','film-loading','cinematic-running');document.body.classList.add('light-scene');const anchor=$('#player-anchor');
 const update=()=>{const rect=anchor.getBoundingClientRect();player.classList.toggle('sticky',rect.bottom<68);if(rect.bottom>=68)player.style.top=rect.top+'px';refresh()};
 addEventListener('scroll',update,{passive:true});addEventListener('resize',update);document.fonts.ready.then(update);update()
}

const afterCopy=document.querySelector('.after-copy');
if(afterCopy)new ResizeObserver(()=>{if(!afterCopy.hidden)document.body.style.setProperty('--after-player-top',(afterCopy.offsetTop+afterCopy.offsetHeight+18)+'px')}).observe(afterCopy);
