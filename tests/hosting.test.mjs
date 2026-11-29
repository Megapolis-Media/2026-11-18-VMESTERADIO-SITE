import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {createApplication} from '../server/index.mjs';
import {hashPassword,authenticate} from '../server/auth.mjs';
const execute=promisify(execFile),owner='owner@example.test',staff='staff@example.test',password='Fixture password 19!';
const credential=email=>'Basic '+Buffer.from(email+':'+password).toString('base64');
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'vmeste-host-')),accounts=join(dir,'accounts.json'),database=join(dir,'radio.sqlite');
 const hash=await hashPassword(password);await writeFile(accounts,JSON.stringify({[owner]:hash,[staff]:hash}));
 const options={accounts,database,admin:owner,origin:'https://radio.test'};
 let app;
 async function start(){app=await createApplication(options);app.server.listen(0,'127.0.0.1');await once(app.server,'listening')}
 async function stop(){app.server.closeAllConnections();await new Promise(r=>app.server.close(r));app.db.close()}
 await start();t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true})});
 const call=(path,options={})=>fetch('http://127.0.0.1:'+app.server.address().port+path,options);
 const headers={'Content-Type':'application/json',Authorization:credential(owner),Origin:'https://radio.test'};
 return {call,headers,accounts,database,dir,restart:async()=>{await stop();await start()}};
}
test('hosting rejects spoofed identity and incorrect passwords, owner can authenticate',async t=>{
 const {call,headers}=await fixture(t);
 const denied=await call('/api/admin/config',{headers:{'oai-authenticated-user-email':owner}});
 assert.equal(denied.status,401);assert.match(denied.headers.get('www-authenticate'),/Basic/);
 assert.equal((await call('/admin/')).status,401);
 assert.equal((await call('/api/admin/config',{headers:{Authorization:'Basic '+Buffer.from(owner+':wrong').toString('base64')}})).status,401);
 assert.equal((await call('/api/admin/config',{headers})).status,200);
 assert.equal((await call('/admin/',{headers})).status,200);
});
test('hosting preserves settings across restart and rejects cross-origin mutations',async t=>{
 const {call,headers,restart}=await fixture(t);
 const settings=(await (await call('/api/config')).json()).settings;settings.lite=true;settings.copy={'hero.title':'Проверка'};
 const options={method:'PUT',headers,body:JSON.stringify({revision:0,settings})};
 assert.equal((await call('/api/admin/config',{...options,headers:{...headers,Origin:'https://attacker.test'}})).status,403);
 assert.equal((await call('/api/admin/config',options)).status,200);
 await restart();const value=await (await call('/api/config')).json();
 assert.equal(value.settings.lite,true);assert.equal(value.settings.copy['hero.title'],'Проверка');assert.equal(value.revision,1);
});
test('hosting grants moderator only chat endpoints, not radio settings or reports',async t=>{
 const {call,headers}=await fixture(t),mod={...headers,Authorization:credential(staff)};
 assert.equal((await call('/api/admin/chat',{headers:mod})).status,403);
 assert.equal((await call('/api/admin/moderators',{method:'PUT',headers,body:JSON.stringify({email:staff})})).status,200);
 assert.equal((await call('/api/admin/chat',{headers:mod})).status,200);
 assert.equal((await call('/api/admin/report',{headers:mod})).status,403);
 assert.equal((await call('/api/admin/config',{headers:mod})).status,403);
});
test('hosting serves byte ranges, HEAD and conditional caching for media',async t=>{
 const {call}=await fixture(t),path='/assets/radio-demo.mp3';
 const head=await call(path,{method:'HEAD'});assert.equal(head.status,200);assert.equal((await head.arrayBuffer()).byteLength,0);
 const size=Number(head.headers.get('content-length'));assert.ok(size>10000);
 const partial=await call(path,{headers:{Range:'bytes=20-119'}});
 assert.equal(partial.status,206);assert.equal(partial.headers.get('content-range'),'bytes 20-119/'+size);assert.equal((await partial.arrayBuffer()).byteLength,100);
 const suffix=await call(path,{headers:{Range:'bytes=-40'}});assert.equal(suffix.status,206);assert.equal((await suffix.arrayBuffer()).byteLength,40);
 assert.equal((await call(path,{headers:{Range:'bytes=999999999-'}})).status,416);
 assert.equal((await call(path,{headers:{'If-None-Match':head.headers.get('etag')}})).status,304);
});
test('hosting keeps source code, environment and database outside public files',async t=>{
 const {call}=await fixture(t);
 for(const path of ['/.env','/server/api.mjs','/data/radio.sqlite','/.git/config','/%2e%2e/server/api.mjs'])assert.equal((await call(path)).status,404,path);
 assert.equal((await call('/api/events',{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(400001)})).status,413);
 assert.equal((await call('/healthz')).status,200);
});
test('online SQLite backup retains persisted content and can be reopened',async t=>{
 const {call,headers,database,dir}=await fixture(t),settings=(await (await call('/api/config')).json()).settings;
 settings.mode='live';await call('/api/admin/config',{method:'PUT',headers,body:JSON.stringify({revision:0,settings})});
 const destination=join(dir,'backup.sqlite');
 await execute(process.execPath,['scripts/backup.mjs',destination],{env:{...process.env,DATABASE_PATH:database}});
 const saved=new DatabaseSync(destination,{readOnly:true});
 try{assert.equal(JSON.parse(saved.prepare('SELECT value FROM radio_settings').get().value).mode,'live')}finally{saved.close()}
});
test('password verification uses salted hashes and responds to deleted account files',async t=>{
 const {accounts}=await fixture(t);
 assert.equal(await authenticate(credential(owner),accounts),owner);
 assert.notEqual((await hashPassword(password)).hash,(await hashPassword(password)).hash);
 await writeFile(accounts,'{}');assert.equal(await authenticate(credential(owner),accounts),null);
});
