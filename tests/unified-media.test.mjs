import assert from 'node:assert/strict';
import test from 'node:test';
import {mediaPlayback} from '../public/media-playback.mjs';
import {TV_DEFAULTS} from '../public/media-settings.mjs';
import {defaults,upgrade} from '../server/api.mjs';
import {openDatabase} from '../server/database.mjs';
import api from '../server/api.mjs';

class Medium extends EventTarget {
 constructor(){super();this.paused=true;this.ended=false}
 play(){
  this.paused=false;
  queueMicrotask(()=>this.dispatchEvent(new Event('play')));
  return new Promise((resolve,reject)=>{this.complete=resolve;this.reject=reject});
 }
 pause(){if(this.paused)return;this.paused=true;this.dispatchEvent(new Event('pause'))}
}
test('media changes stop previous media, including stale play promises and errors',async()=>{
 const radio=new Medium(),record=new Medium(),video=new Medium();
 const player=mediaPlayback();[radio,record,video].forEach(m=>player.register(m));
 const live=player.start(radio),finishFirst=radio.complete;
 const archive=player.start(record);
 assert.equal(radio.paused,true);
 const film=player.start(video);
 assert.equal(record.paused,true);
 const rewind=player.start(radio);
 assert.equal(video.paused,true);
 record.reject(new Error('interrupted'));video.complete();radio.complete();finishFirst();
 assert.equal(await archive,false);assert.equal(await film,false);assert.equal(await rewind,true);
 // The promise for the original radio click was replaced by the last click.
 // No earlier start can reacquire the playback slot.
 assert.equal(player.current,radio);assert.equal(player.busy,true);
 player.pause(radio);
 assert.equal(player.busy,false);
 assert.equal(await live,false);
});
test('native video controls join the same playback controller',async()=>{
 const first=new Medium(),second=new Medium(),player=mediaPlayback();
 player.register(first);player.register(second);
 const started=player.start(first);first.complete();await started;
 const native=second.play();second.complete();await native;
 assert.equal(first.paused,true);assert.equal(player.current,second);
 player.pause(second);assert.equal(player.busy,false);
});
test('TV settings are initially hidden, editable, and do not modify programme or archive',async t=>{
 const db=openDatabase();t.after(()=>db.close());
 const owner='tv-test@example.invalid';
 const publicConfig=()=>api.fetch(new Request('https://radio.test/api/config'),{RADIO_ADMIN_EMAIL:owner,DB:db}).then(r=>r.json());
 const put=(settings,revision)=>api.fetch(new Request('https://radio.test/api/admin/config',{method:'PUT',headers:{'Content-Type':'application/json','oai-authenticated-user-email':owner},body:JSON.stringify({settings,revision})}),{RADIO_ADMIN_EMAIL:owner,DB:db});
 const legacy=structuredClone(defaults);delete legacy.tv;
 assert.deepEqual(upgrade(legacy).tv,TV_DEFAULTS);
 const {settings,revision}=await publicConfig();assert.deepEqual(settings.tv,TV_DEFAULTS);
 const oldEditor=structuredClone(settings.editor),oldProfiles=structuredClone(settings.profiles);
 settings.tv={enabled:true,title:'Проверяем эфир',before:'chat',video:'/media/111.mp4',cover:''};
 assert.equal((await put(settings,revision)).status,200);
 const edited=await publicConfig();
 assert.deepEqual(edited.settings.tv,settings.tv);
 assert.deepEqual(edited.settings.editor,oldEditor);assert.deepEqual(edited.settings.profiles,oldProfiles);
 edited.settings.tv.before='missing';
 assert.equal((await put(edited.settings,edited.revision)).status,400);
 edited.settings.tv.before='family-gift';edited.settings.tv.video='';edited.settings.tv.enabled=false;
 assert.equal((await put(edited.settings,edited.revision)).status,200);
 assert.equal((await publicConfig()).settings.tv.enabled,false);
});
