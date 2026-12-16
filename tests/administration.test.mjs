import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{defaults,phase} from '../server/api.mjs';
import {openDatabase as localDB} from '../server/database.mjs';

function fixture(){
 const email='owner@example.test',env={RADIO_ADMIN_EMAIL:email,DB:localDB()};
 const call=async(path,{method='GET',body,user=email,origin='https://radio.test'}={})=>{
 const request=new Request('https://radio.test'+path,{method,headers:{origin,'Content-Type':'application/json',...(user?{'oai-authenticated-user-email':user}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const r=await worker.fetch(request,env);return {status:r.status,value:await r.json()}};
 return {call,env}
}

test('automatic period boundaries are inclusive at start and exclusive at end',()=>{
 const s={...structuredClone(defaults),mode:'auto'};assert.equal(phase(s,Date.parse(s.start)-1),'before');
 assert.equal(phase(s,Date.parse(s.start)),'live');assert.equal(phase(s,Date.parse(s.end)),'after');
 s.mode='before';assert.equal(phase(s,Date.parse(s.end)),'before')
});
test('source and visibility persisted, simultaneous edits rejected, anonymous read is safe',async()=>{
 const {call}=fixture(),first=(await call('/api/config',{user:null})).value;
 assert.equal(first.source,'stream');assert.match(first.settings.stream,/vkusnoitochkam24m128\.mp3$/);
 const settings=first.settings;settings.mode='live';settings.profiles.live.source='stream';settings.profiles.live.visible=['game'];settings.copy={'game.label':''};
 const req={method:'PUT',body:{revision:0,settings}};
 assert.equal((await call('/api/admin/config',{...req,user:null})).status,403);
 assert.equal((await call('/api/admin/config',{...req,origin:'https://other.test'})).status,403);
 assert.equal((await call('/api/admin/config',req)).status,200);assert.equal((await call('/api/admin/config',req)).status,409);
 const fresh=(await call('/api/config')).value;assert.equal(fresh.revision,1);assert.equal(fresh.source,'stream');assert.deepEqual(fresh.settings.profiles.live.visible,['game']);
 assert.equal((await call('/api/admin/config',{method:'PUT',body:{revision:1,settings:{...settings,stream:'javascript:test'}}})).status,400)
});
test('pending message is private, moderation rights are limited and revocable',async()=>{
 const {call}=fixture(),user='staff@example.test',chat={id:crypto.randomUUID(),browser:crypto.randomUUID(),author:'Редактор',body:'Добрый вечер'};
 const closed=(await call('/api/config')).value;closed.settings.chatOpen=false;await call('/api/admin/config',{method:'PUT',body:closed});assert.equal((await call('/api/chat',{method:'POST',user:null,body:chat})).status,403);
 const cfg=(await call('/api/config')).value;cfg.settings.chatOpen=true;await call('/api/admin/config',{method:'PUT',body:cfg});
 assert.equal((await call('/api/chat',{method:'POST',user:null,body:chat})).value.status,'pending');assert.deepEqual((await call('/api/chat')).value,[]);
 assert.equal((await call('/api/admin/chat',{user})).status,403);assert.equal((await call('/api/admin/moderators',{method:'PUT',body:{email:user}})).status,200);
 const q=(await call('/api/admin/chat',{user})).value;assert.equal(q.items.length,1);assert.equal((await call('/api/admin/report',{user})).status,403);
 assert.equal((await call('/api/admin/config',{user})).status,403);assert.equal((await call('/api/admin/chat-access',{user})).value.owner,false);
 const action=(from,status)=>call('/api/admin/chat',{method:'PATCH',user,body:{id:chat.id,from,status}});
 assert.equal((await action('pending','published')).status,200);assert.equal((await action('pending','rejected')).status,409);
 const published=(await call('/api/chat',{user:null})).value;assert.equal(published[0].body,chat.body);assert.equal('browser' in published[0],false);
 await action('published','rejected');assert.deepEqual((await call('/api/chat')).value,[]);await call('/api/admin/moderators',{method:'DELETE',body:{email:user}});
 assert.equal((await call('/api/admin/chat',{user})).status,403);
});
test('public chat loads 60 at a time and paginates older published messages across equal timestamps',async t=>{
 const {call,env}=fixture();
 t.after(()=>env.DB.close());
 const insert=env.DB.prepare('INSERT INTO radio_messages(id,browser,author,body,status,created,changed) VALUES(?,?,?,?,?,?,?)');
 const id=n=>'chat-message-'+String(n).padStart(4,'0');
 const timestamp=1800000000;
 for(let n=1;n<=135;n++)await insert.bind(id(n),'chat-browser-fixture','Читатель','Привет','published',timestamp,timestamp).run();
 for(const [n,status] of [[136,'pending'],[137,'rejected']])await insert.bind(id(n),'chat-browser-fixture','Читатель','Привет',status,timestamp,timestamp).run();
 const path='/api/chat';
 const legacy=(await call(path,{user:null})).value;
 const first=(await call(path+'?pages=1',{user:null})).value;
 assert.deepEqual(first.items,legacy);
 assert.deepEqual(first.items.map(message=>message.id),Array.from({length:60},(_,index)=>id(76+index)));
 assert.equal(first.next,timestamp+'~'+id(76));
 // A newer arrival must not move this visitor's boundary for the history request.
 await insert.bind(id(138),'chat-browser-fixture','Читатель','Новое','published',timestamp+1,timestamp+1).run();
 const older=cursor=>call(path+'?before='+encodeURIComponent(cursor),{user:null});
 const second=(await older(first.next)).value;
 assert.deepEqual(second.items.map(message=>message.id),Array.from({length:60},(_,index)=>id(16+index)));
 const last=(await older(second.next)).value;
 assert.deepEqual(last.items.map(message=>message.id),Array.from({length:15},(_,index)=>id(1+index)));
 assert.equal(last.next,null);
 assert.equal((await older(timestamp+'~'+id(1))).value.items.length,0);
 assert.equal((await older('invalid')).status,400);
});
test('report deduplicates retried events and period-wide visitors, handles Moscow boundaries and empty days',async()=>{
 const {call,env}=fixture(),browser=crypto.randomUUID(),ev=(kind,subject,quantity=0)=>({id:crypto.randomUUID(),kind,subject,quantity});
 const batch={browser,events:[ev('visit','site'),ev('play','demo'),ev('listen','demo',31),ev('play','stream'),ev('round','grill'),ev('finish','grill',1),ev('round','quiz'),ev('finish','quiz')]};
 const submit=()=>call('/api/events',{method:'POST',user:null,body:batch});assert.equal((await submit()).status,200);await submit();
 const day='2026-11-10',t=Date.parse(day+'T21:00:00Z')/1000;
 await env.DB.prepare('UPDATE radio_events SET happened=?').bind(t).run();await env.DB.prepare("UPDATE radio_events SET happened=? WHERE kind='visit'").bind(t-1).run();
 const all=(await call('/api/admin/report')).value;assert.equal(all.days.length,2);assert.equal(all.totals.visitors,1);assert.equal(all.totals.listeners,1);assert.equal(all.totals.liveListeners,1);assert.equal(all.totals.demoListeners,1);assert.equal(all.totals.plays,2);assert.equal(all.totals.players,1);assert.equal(all.totals.rounds,2);assert.equal(all.totals.wins,1);assert.equal(all.totals.listenSeconds,31);
 const filtered=(await call('/api/admin/report?from='+day+'&to='+day)).value;assert.equal(filtered.totals.visits,1);assert.equal(filtered.totals.players,0);assert.equal((await call('/api/admin/report?from=2030-01-01')).value.totals.visitors,0);
 assert.equal((await call('/api/admin/report?from=2026-02-30')).status,400)
});

import {mergeCopy} from '../public/admin/copy-edits.mjs';
test('content editing merges unrelated changes and protects simultaneous edits to the same label',()=>{
 assert.deepEqual(mergeCopy({a:'В эфире'},{a:''},{a:'В эфире',b:'Чат'}),{a:'',b:'Чат'});
 assert.deepEqual(mergeCopy({a:'Текст'},{},{a:'Текст',b:'Чат'}),{b:'Чат'});
 assert.throws(()=>mergeCopy({a:'Текст'},{a:''},{a:'Новый текст'}));
});

test('arcade settings persist, reject invalid balance and retain old settings compatibility',async()=>{
 const {call}=fixture();const s=structuredClone(defaults);s.arcade.hotSeconds=9;s.copy['game.minute.title']='Новая минута';
 let r=await call('/api/admin/config',{method:'PUT',body:{revision:0,settings:s}});assert.equal(r.status,200);
 r=await call('/api/config',{user:null});assert.equal(r.value.settings.arcade.hotSeconds,9);assert.equal(r.value.settings.copy['game.minute.title'],'Новая минута');
 s.arcade.speed1=999;assert.equal((await call('/api/admin/config',{method:'PUT',body:{revision:1,settings:s}})).status,400);
 delete s.arcade;assert.equal((await call('/api/admin/config',{method:'PUT',body:{revision:1,settings:s}})).status,200);
 assert.equal((await call('/api/config')).value.settings.arcade.hotSeconds,7)
});
