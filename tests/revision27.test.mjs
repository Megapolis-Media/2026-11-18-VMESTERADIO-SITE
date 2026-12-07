import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scenePlacement} from '../public/film-transport.mjs';
import {paperWhiteByte,paperWhiteTable} from '../public/paper-white.mjs';
const meta=JSON.parse(readFileSync(new URL('./fixtures/film-v28.json',import.meta.url)));
for(const [variant,width,height,heroHeight] of [['portrait',390,844,810],['landscape',1440,900,800]]){
 const g={mobile:variant==='portrait',width,viewportHeight:height,heroHeight,heroTop:82,prizeTop:heroHeight+82,landing:{left:width*.55,top:heroHeight+190,width:width*.35,height:variant==='portrait'?150:260}};
 test(`${variant}: a stalled last-frame callback cannot carry the rider beyond block two`,()=>{
  for(const p of [.7,.85,.97,1]){
   const before=scenePlacement(g,meta[variant],{progress:.999,displayedProgress:p,scroll:g.prizeTop});
   const landed=scenePlacement(g,meta[variant],{progress:1,displayedProgress:p,scroll:g.prizeTop});
   assert.equal(landed.documentAnchored,true);
   assert.ok(Math.abs(landed.rect.y-g.prizeTop-(before.rect.y-(before.documentAnchored?g.prizeTop:0)))<.001,'no jump when changing coordinate systems');
   for(const scroll of [g.prizeTop+200,g.prizeTop+900,g.prizeTop+2400]){
    const later=scenePlacement(g,meta[variant],{progress:1,displayedProgress:p,scroll});
    assert.deepEqual(later,landed,'document anchor must be independent of scroll after route end');
    if(scroll>g.prizeTop+2300)assert.ok(later.rect.y+later.rect.h-scroll<0,'no rider at footer, even if decoder stalls');
   }
  }
 });
 test(`${variant}: reverse scroll keeps the anchor until an earlier pose is presented`,()=>{
  assert.equal(scenePlacement(g,meta[variant],{progress:.8,displayedProgress:1}).documentAnchored,true);
  assert.equal(scenePlacement(g,meta[variant],{progress:.8,displayedProgress:.8}).documentAnchored,false);
 });
}
test('encoded #FDFDFD edges become exact page white; mids stay unchanged',()=>{
 for(const x of [252,253,254,255])assert.equal(paperWhiteByte(x),255);
 for(const x of [0,8,80,128,180,220,244])assert.equal(paperWhiteByte(x),x);
 const table=paperWhiteTable.split(' ').map(Number);assert.equal(table.length,256);assert.equal(table[253],1);
 for(let i=1;i<table.length;i++)assert.ok(table[i]>=table[i-1]);
});
test('music module cannot drive cinematic time, play/pause, rate or rider coordinates',()=>{
 const s=readFileSync(new URL('../public/music-reactivity.mjs',import.meta.url),'utf8');
 const hero=s.slice(s.indexOf(' function heroGlow'),s.indexOf(' function tick'));
 assert.doesNotMatch(hero,/video\.(playbackRate|currentTime)\s*=/);
 assert.doesNotMatch(hero,/video\.(play|pause)\(/);
 assert.doesNotMatch(hero,/(film|video)\.style\.(top|left|position|transform)\s*=/);
});
test('one white transfer wraps the film AND music overlay, and all lower object surfaces',()=>{
 const css=readFileSync(new URL('../public/style.css',import.meta.url),'utf8');
 assert.match(css,/\.prop-surface,#rider \.rider-visual,body\.double-film-active #cinematic-intro\{filter:url\(#paper-white\)\}/);
});
