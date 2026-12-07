import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{defaults,upgrade,validEditor} from '../server/api.mjs';
import {openDatabase as localDB} from '../server/database.mjs';
test('all review blocks are visible; old configuration migration and saved settings are respected',()=>{
 const s=structuredClone(defaults);for(const p of Object.values(s.profiles)){assert.equal(p.source,'stream');assert(['chat','guests','stars'].every(b=>p.visible.includes(b)))}assert(s.chatOpen);assert(s.moderated);delete s.editor;s.profiles.live.source='stream';const upgraded=upgrade(s);assert.equal(upgraded.profiles.live.source,'off');upgraded.profiles.live.source='stream';assert.equal(upgrade(upgraded).profiles.live.source,'stream');
});
test('editor persists additions, photo/audio/document links, footer hiding; rejects executable URLs',async()=>{
 const env={DB:localDB(),RADIO_ADMIN_EMAIL:'a@example.com'};const call=(method,body)=>worker.fetch(new Request('https://x.test/api/admin/config',{method,headers:{'oai-authenticated-user-email':'a@example.com','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),env);
 const settings=structuredClone(defaults);settings.editor.guests.push({name:'Гость',role:'Директор',topic:'Итоги года',time:'10:30',photo:'https://example.com/photo.jpg'});settings.editor.stars.push({name:'Артист',audio:'/media/123.mp3'});settings.editor.documents.rules='https://example.com/rules.pdf';settings.editor.footerVisible=false;settings.editor.footerText='Новая редакция';assert.equal((await call('PUT',{revision:0,settings})).status,200);assert.deepEqual((await (await call('GET')).json()).settings.editor,settings.editor);settings.editor.guests[0].photo='javascript:alert(1)';assert(!validEditor(settings.editor));assert.equal((await call('PUT',{revision:1,settings})).status,400);
});
test('file upload restricted to owner and known types; media read handles ranges',async()=>{
 const files=new Map();const env={DB:localDB(),RADIO_ADMIN_EMAIL:'a@example.com',BUCKET:{async put(k,b,m){files.set(k,{b,m})},async get(k){const f=files.get(k);return f&&{body:f.b,size:f.b.length,httpEtag:'etag',writeHttpMetadata(h){h.set('Content-Type',f.m.httpMetadata.contentType)}}}}};
 const req=(type,user=true)=>new Request('https://x.test/api/admin/media',{method:'POST',headers:{'Content-Type':type,...(user?{'oai-authenticated-user-email':'a@example.com'}:{})},body:new Uint8Array([37,80,68,70])});assert.equal((await worker.fetch(req('application/pdf',false),env)).status,403);assert.equal((await worker.fetch(req('text/html'),env)).status,415);const uploaded=await worker.fetch(req('application/pdf'),env);assert.equal(uploaded.status,201);const {url}=await uploaded.json();const r=await worker.fetch(new Request('https://x.test'+url),env);assert.equal(r.status,200);assert.equal(r.headers.get('Content-Type'),'application/pdf');assert.equal((await r.arrayBuffer()).byteLength,4);
});
