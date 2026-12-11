import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../server/database.mjs';
import api from '../server/api.mjs';
import {deliverTicket,supportDestination} from '../server/support.mjs';

test('support intake is private, idempotent and can operate offline; forwarding retries the same external ID',async t=>{
 const db=openDatabase();t.after(()=>db.close());
 const env={DB:db,RADIO_ADMIN_EMAIL:'ops@example.test',SUPPORT_DESTINATION:false};
 const call=(path,method,body,admin=false)=>api.fetch(new Request('https://x.test'+path,{method,headers:{
  'Content-Type':'application/json',...(admin?{'oai-authenticated-user-email':env.RADIO_ADMIN_EMAIL}:{})},
  body:body?JSON.stringify(body):undefined}),env);
 const form={id:crypto.randomUUID(),browser:crypto.randomUUID(),category:'technical',name:'Тест',contact:'example@example.test',problem:'Тестовое обращение'};
 const desk='/api/admin/support';
 assert.equal((await call(desk,'GET')).status,403);
 assert.equal((await call('/api/support','POST',{...form,name:' '})).status,400);
 const saved=await (await call('/api/support','POST',form)).json();
 assert.deepEqual(await (await call('/api/support','POST',form)).json(),saved);
 assert.equal((await call(desk,'PATCH',{automatic:true},true)).status,400);
 const list=async()=>(await (await call(desk,'GET',null,true)).json()).items;
 assert.equal((await list()).length,1);assert.equal((await list())[0].delivery,'local');
 env.SUPPORT_DESTINATION=true;
 assert.equal((await call(desk,'PATCH',{number:saved.number,forward:true},true)).status,200);
 const destination=supportDestination('https://service.example.test/tickets','test-key');
 assert.equal(supportDestination('http://service.example.test','key'),null);
 let options;
 await deliverTicket(db,destination,async(url,o)=>{options=o;return new Response(null,{status:503})},100);
 assert.equal((await list())[0].delivery,'queued');
 assert.equal(await deliverTicket(db,destination,()=>assert.fail(),101),false);
 await deliverTicket(db,destination,async(url,o)=>{assert.deepEqual(o.headers,options.headers);assert.equal(JSON.parse(o.body).contact,form.contact);return new Response(null,{status:201})},200);
 assert.equal((await list())[0].delivery,'sent');
 assert.equal((await call(desk,'PATCH',{number:saved.number,from:'new',status:'working'},true)).status,200);
 assert.equal((await call(desk,'PATCH',{number:saved.number,from:'new',status:'closed'},true)).status,409);
 await call(desk,'PATCH',{automatic:true},true);
 await call('/api/support','POST',{...form,id:crypto.randomUUID(),category:'production'});
 assert.equal((await list())[0].delivery,'queued');
});
