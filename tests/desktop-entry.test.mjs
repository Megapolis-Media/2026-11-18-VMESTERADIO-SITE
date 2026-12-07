import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
const html=fs.readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
function entry({width=1440,reduced=false,hash='',search='',type='reload',y=940,restoration='auto'}={}){
 const script=html.match(/<script id="desktop-entry">([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script,'early desktop entry policy must run before browser scroll restoration');
 const c={document:{documentElement:{classList:{add(){}}}},URLSearchParams,location:{hash,search},history:{scrollRestoration:restoration},performance:{getEntriesByType:()=>[{type}]},matchMedia:q=>({matches:q.includes('reduced')?reduced:width>=701}),scrollTo:()=>{y=0}};
 vm.runInNewContext(script,c);return {y,restoration:c.history.scrollRestoration};
}
test('desktop root reload starts at the opening instead of restored block two',()=>{assert.deepEqual(entry(),{y:0,restoration:'manual'})});
test('new desktop hero navigation also starts the intro',()=>{assert.equal(entry({hash:'#hero',type:'navigate'}).y,0)});
test('deep links and browser history retain their destination',()=>{for(const x of [{hash:'#prize'},{hash:'#game'},{type:'back_forward'}])assert.deepEqual(entry(x),{y:940,restoration:'auto'})});
test('explicit capture/skip retain existing entry behaviour',()=>{for(const x of [{search:'?skipIntro'},{search:'?captureHero'}])assert.deepEqual(entry(x),{y:940,restoration:'auto'})});

test('a history visit releases a manual restoration policy from its prior root visit',()=>{assert.deepEqual(entry({type:'back_forward',restoration:'manual'}),{y:940,restoration:'auto'})});

test('phone root reload now restores the requested intro too',()=>{assert.deepEqual(entry({width:390}),{y:0,restoration:'manual'})});

test('new root visit starts animated even when OS requests reduced motion; the page switch remains available',()=>{assert.deepEqual(entry({reduced:true}),{y:0,restoration:'manual'})});
