import test from 'node:test';import assert from 'node:assert/strict';
import worker,{defaults} from '../server/api.mjs';import {openDatabase as localDB} from '../server/database.mjs';import {Runner,STEP} from '../public/runner/engine.js';import {RUNNER_DEFAULTS} from '../public/runner/settings-core.mjs';import {reportFile} from '../public/admin/reports.mjs';
const id=()=>crypto.randomUUID();
function fixture(){const files=new Map(),env={DB:localDB(),RADIO_ADMIN_EMAIL:'owner@test.invalid',BUCKET:{async put(k,b,m){files.set(k,{b,m})},async get(k){const f=files.get(k);return f&&{body:f.b,writeHttpMetadata(h){h.set('Content-Type',f.m.httpMetadata.contentType)}}}}};return {env,async call(path,method='GET',body,user='owner@test.invalid',headers={}){return worker.fetch(new Request('https://x.test'+path,{method,headers:{'Content-Type':'application/json',...(user?{'oai-authenticated-user-email':user}:{}),...headers},body:body===undefined?undefined:body instanceof Uint8Array?body:JSON.stringify(body)}),env)}}}
test('endless runner passes 30 minutes and extends multiple course boundaries with bounded objects',()=>{const r=new Runner(structuredClone(RUNNER_DEFAULTS),71,'radio');r.begin();for(let i=0;i<1800*30;i++){r.step(1/30);r.events.length=0;if(i%500===0){assert(r.objects.length<1100);assert(r.objects.some(o=>o.d>r.d+200))}}assert.equal(r.phase,'running');assert(r.elapsed>1799);assert(r.d>40000);assert.equal(r.remaining,Infinity);assert(r.nextSegment>10);assert(r.objects.some(o=>o.kind==='food'));assert(!r.objects.some(o=>o.kind==='timeBonus'))});
test('endless recovers after three hits while timed retains life limit',()=>{for(const mode of ['radio','timed']){const r=new Runner(structuredClone(RUNNER_DEFAULTS),4,mode);r.begin();for(let i=0;i<3;i++){r.grace=0;r.collide({type:'ice'})}assert.equal(r.phase,mode==='radio'?'running':'finished')}});
test('game settings survive existing-config upgrade and reject unsafe edits',async()=>{const {call}=fixture();const s=structuredClone(defaults);s.portal.timed=false;s.runner.rewardSpacing=9;assert.equal((await call('/api/admin/config','PUT',{revision:0,settings:s})).status,200);let v=await (await call('/api/config')).json();assert.equal(v.settings.runner.rewardSpacing,9);assert.equal(v.settings.portal.timed,false);s.portal.radio=false;assert.equal((await call('/api/admin/config','PUT',{revision:1,settings:s})).status,400)});
test('run heartbeats are idempotent and reports separate modes, deduplicate players and restrict admin',async()=>{const {call,env}=fixture(),browser=id(),run={id:id(),browser,mode:'radio',score:0,seconds:0,distance:0,finished:false};assert.equal((await call('/api/runs','POST',run,null)).status,200);await env.DB.prepare('UPDATE radio_runs SET started=started-100').run();Object.assign(run,{score:420,seconds:90,distance:2100,finished:true});await call('/api/runs','POST',run,null);await call('/api/runs','POST',run,null);const event={browser,events:[{id:id(),kind:'block_view',subject:'game'},{id:id(),kind:'block_time',subject:'game',quantity:11}]};await call('/api/events','POST',event,null);await call('/api/events','POST',event,null);const r=await (await call('/api/admin/report')).json();assert.equal(r.totals.players,1);assert.equal(r.totals.rounds,1);assert.equal(r.totals.gameSeconds,90);assert.equal(r.ranking[0].bestScore,420);assert.equal(r.blocks[0].seconds,11);assert.equal((await call('/api/admin/report','GET',undefined,null)).status,403);assert.equal((await call('/api/runs','POST',{...run,browser:id()},null)).status,409)});
test('new chat attachments are refused and only staff can post official replies',async()=>{
 const {call}=fixture(),browser=id();
 assert.equal((await call('/api/chat/image','POST',new Uint8Array(32),null)).status,410);
 const message={id:id(),browser,author:'Слушатель',body:'Привет!',official:1};
 assert.equal((await call('/api/chat','POST',{...message,image:'/chatmedia/test.png'},null)).status,400);
 await call('/api/chat','POST',message,null);
 assert.equal((await (await call('/api/admin/chat')).json()).items[0].official,0);
 await call('/api/admin/chat','PATCH',{id:message.id,from:'pending',status:'published'});
 await call('/api/admin/chat','POST',{id:id(),body:'На связи',replyTo:message.id});
 assert.equal((await (await call('/api/chat')).json()).filter(r=>r.official).length,1);
 assert.equal((await call('/api/admin/chat','POST',{id:id(),body:'fake'},null)).status,403);
});
test('moderator can reply/clear but cannot access analytics or settings',async()=>{const {call}=fixture(),email='mod@test.invalid';await call('/api/admin/moderators','PUT',{email});assert.equal((await call('/api/admin/chat','POST',{id:id(),body:'Привет от редакции'},email)).status,201);assert.equal((await call('/api/admin/chat','DELETE',{all:true},email)).status,200);assert.equal((await call('/api/admin/config','GET',undefined,email)).status,403);assert.equal((await call('/api/admin/report','GET',undefined,email)).status,403)});
test('full dashboard exports include new sections in PPTX and XLSX',async()=>{const r={totals:{players:1,gameSeconds:90},blocks:[{block:'game',visitors:1,views:2,clicks:1,seconds:90}],runs:[{mode:'radio',players:1,runs:1,finished:1,seconds:90,bestScore:420}],ranking:[{player:'12345678',mode:'radio',runs:1,seconds:90,bestScore:420,distance:1000}],chat:[{status:'published',messages:2,official:1,images:1}]};for(const format of ['pptx','xlsx','csv']){const blob=await reportFile(format,r);assert(blob.size>1000);assert((await blob.arrayBuffer()).byteLength>1000);if(format!=='csv'){const {default:Zip}=await import('../public/admin/report-zip.mjs');const zip=await Zip.loadAsync(await blob.arrayBuffer());const texts=await Promise.all(Object.values(zip.files).filter(f=>!f.dir&&f.name.endsWith('.xml')).map(f=>f.async('string')));const xml=texts.join('\n');for(const label of ['Радиопрогулка','Игрок 12345678','420','Вовлечённость по блокам','Чат и работа редакции'])assert(xml.includes(label),format+' missing '+label);assert(Object.keys(zip.files).some(p=>p=== (format==='pptx'?'ppt/presentation.xml':'xl/workbook.xml')))}}});
test('forms open by default, prize requires published documents and explicit consent',async()=>{const {call}=fixture(),s=structuredClone(defaults),submission={id:id(),browser:id(),kind:'requests',payload:{track:'Тестовая песня'}};assert.equal((await call('/api/submissions','POST',submission,null)).status,201);s.forms.requestsOpen=true;assert.equal((await call('/api/admin/config','PUT',{revision:0,settings:s})).status,200);assert.equal((await call('/api/submissions','POST',submission,null)).status,200);await call('/api/submissions','POST',submission,null);let rows=await(await call('/api/admin/submissions')).json();assert.equal(rows.length,1);s.forms.prizeOpen=true;s.editor.documents.rules='';assert.equal((await call('/api/admin/config','PUT',{revision:1,settings:s})).status,400);s.editor.documents={rules:'/rules.pdf',policy:'/policy.pdf',consent:'/consent.pdf'};assert.equal((await call('/api/admin/config','PUT',{revision:1,settings:s})).status,200);const prize={id:id(),browser:id(),kind:'prize',payload:{firstName:'Тест',lastName:'Тест',phone:'+79000000000',division:'Тест',city:'Тест'}};assert.equal((await call('/api/submissions','POST',prize,null)).status,400);prize.consent=true;assert.equal((await call('/api/submissions','POST',prize,null)).status,201);assert.equal((await call('/api/admin/submissions','GET',undefined,null)).status,403);const r=await(await call('/api/admin/report')).json();assert.equal(r.submissions.length,2)});
test('submission pagination keeps every entry sharing a timestamp',async()=>{const {call,env}=fixture();const t=Math.floor(Date.now()/1000);for(let i=0;i<205;i++)await env.DB.prepare('INSERT INTO radio_submissions VALUES(?,?,?,?,?,?)').bind(id(),id(),'requests',JSON.stringify({track:'Песня '+i}),'new',t).run();const a=await(await call('/api/admin/submissions')).json(),last=a.at(-1),b=await(await call('/api/admin/submissions?before='+last.created+'&afterId='+last.id)).json();assert.equal(a.length,200);assert.equal(b.length,5);assert.equal(new Set([...a,...b].map(x=>x.id)).size,205)});
test('operator desk receives named requests, restricts access and rejects stale transitions',async()=>{
 const {call,env}=fixture(),email='operator@test.invalid',trackId=id();
 const settings=structuredClone(defaults);
 settings.forms.requestsOpen=true;
 await call('/api/admin/config','PUT',{revision:0,settings});
 const payload={track:'Исполнитель — Трек',sender:'Анна',recipient:'Ночной смене'};
 assert.equal((await call('/api/submissions','POST',{id:trackId,browser:id(),kind:'requests',payload},null)).status,201);
 const desk='/api/admin/tracks',grants='/api/admin/operators';
 assert.equal((await call(desk,'GET',undefined,email)).status,403);
 assert.equal((await call(grants,'PUT',{email})).status,200);
 const feed=await (await call(desk,'GET',undefined,email)).json();
 assert.deepEqual(feed.rows[0].payload,payload);
 assert.equal(feed.owner,false);
 for(const path of [grants,'/api/admin/submissions','/api/admin/config'])assert.equal((await call(path,'GET',undefined,email)).status,403);
 const move={id:trackId,from:'new',to:'done'};
 assert.equal((await call(desk,'PATCH',move,email)).status,200);
 assert.equal((await call(desk,'PATCH',move,email)).status,409);
 assert.equal((await (await call(desk+'?status=done','GET',undefined,email)).json()).counts.done,1);
 const prize=id();
 await env.DB.prepare('INSERT INTO radio_submissions VALUES(?,?,?,?,?,?)').bind(prize,id(),'prize','{}','new',1).run();
 assert.equal((await call(desk,'PATCH',{...move,id:prize},email)).status,409);
 await call(grants,'DELETE',{email});
 assert.equal((await call(desk,'GET',undefined,email)).status,403);
});

test('draws are private, atomic and idempotent, exclude prior winners and duplicate phones',async()=>{
 const {call,env}=fixture();
 for(const phone of ['+7 900 000 00 01','89000000001','89000000002','89000000003']){
  await env.DB.prepare('INSERT INTO radio_submissions VALUES(?,?,?,?,?,?)').bind(id(),id(),'prize',JSON.stringify({phone}),'new',1).run();
 }
 const endpoint='/api/admin/raffle';
 assert.equal((await call(endpoint,'GET',undefined,null)).status,403);
 const draw={id:id(),count:2};
 const replies=await Promise.all([call(endpoint,'POST',draw),call(endpoint,'POST',draw)]);
 for(const reply of replies)assert.deepEqual(await reply.json(),{round:1});
 const list=async()=>await(await call(endpoint)).json();
 assert.equal((await list()).eligible,1);
 assert.equal((await call(endpoint,'POST',{id:id(),count:2})).status,409);
 assert.deepEqual(await(await call(endpoint,'POST',{id:id(),count:1})).json(),{round:2});
 const final=await list();assert.equal(final.entries.length,4);assert.equal(final.entries.filter(r=>r.round).length,3);assert.equal(final.eligible,0);
});
test('likes toggle per browser and listener replies follow moderation',async()=>{
 const {call}=fixture(),browser=id(),other=id(),parent=id(),child=id();
 await call('/api/admin/chat','POST',{id:parent,body:'Здравствуйте'});
 const like=(viewer,liked)=>call('/api/chat/like','PUT',{id:parent,browser:viewer,liked},null);
 const feed=async(viewer)=>(await call('/api/chat','GET',undefined,null,{'X-Chat-Browser':viewer})).json();
 await like(browser,true);await like(browser,true);await like(other,true);
 assert.equal((await feed(browser))[0].likes,2);
 await like(other,false);assert.equal((await feed(other))[0].liked,0);
 assert.equal((await feed(browser))[0].liked,1);
 const reply={browser,id:child,author:'Гость',body:'Спасибо',replyTo:parent,official:1};
 assert.equal((await call('/api/chat','POST',reply,null)).status,201);
 assert.equal((await feed(browser)).length,1);
 await call('/api/admin/chat','PATCH',{id:child,from:'pending',status:'published'});
 const visible=(await feed(browser)).find(m=>m.id===child);
 assert.equal(visible.official,0);assert.equal(visible.reply_excerpt,'Здравствуйте');
 await call('/api/admin/chat','PATCH',{id:parent,from:'published',status:'rejected'});
 assert.equal((await feed(browser))[0].reply_excerpt,null);
 assert.equal((await call('/api/chat','POST',{...reply,id:id()},null)).status,404);
});
