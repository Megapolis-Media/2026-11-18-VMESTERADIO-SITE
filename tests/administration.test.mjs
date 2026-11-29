import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{defaults,phase} from '../server/api.mjs';
import {openDatabase} from '../server/database.mjs';

function fixture(){
 const email='owner@example.test',env={RADIO_ADMIN_EMAIL:email,DB:openDatabase()};
 const call=async(path,{method='GET',body,user=email,origin='https://radio.test'}={})=>{
 const request=new Request('https://radio.test'+path,{method,headers:{origin,'Content-Type':'application/json',...(user?{'oai-authenticated-user-email':user}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const r=await worker.fetch(request,env);return {status:r.status,value:await r.json()}};
 return {call,env}
}

test('automatic period boundaries are inclusive at start and exclusive at end',()=>{
 const s=structuredClone(defaults);assert.equal(phase(s,Date.parse(s.start)-1),'before');
 assert.equal(phase(s,Date.parse(s.start)),'live');assert.equal(phase(s,Date.parse(s.end)),'after');
 s.mode='before';assert.equal(phase(s,Date.parse(s.end)),'before')
});
test('source and visibility persisted, simultaneous edits rejected, anonymous read is safe',async()=>{
 const {call}=fixture(),first=(await call('/api/config',{user:null})).value;
 assert.equal(first.source,'demo');assert.match(first.settings.stream,/vkusnoitochkam24m128\.mp3$/);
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
