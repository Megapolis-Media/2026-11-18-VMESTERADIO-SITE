import test from 'node:test';
import assert from 'node:assert/strict';
import {TILE,FAR,SNOW_AHEAD,SNOW_BEHIND,nextTileAfter,snowVisible} from '../public/runner/terrain-window.js';
test('snow coverage reaches beyond the far plane during the opening and orbit',()=>{
 for(const d of [0,18,24,88,115,137,160,240,850]){
  for(let offset=-60;offset<=FAR+12;offset+=2){
   const tile=Math.floor((d+offset)/TILE)*TILE;
   assert(snowVisible(tile,d),`missing snow at ${d}+${offset}`);
  }
  assert(!snowVisible(d+SNOW_AHEAD+TILE,d));
  assert(!snowVisible(d-SNOW_BEHIND-TILE*2,d));
 }
});
test('endless terrain appends the immediately adjacent tile, including nonaligned lengths',()=>{
 for(const length of [420,421,440,1240,3817]){
  let last=-120;for(let d=-120;d<=length+SNOW_AHEAD;d+=TILE)last=d;
  let next=nextTileAfter(length+SNOW_AHEAD);
  assert.equal(next,last+TILE);
  for(let i=0;i<200;i++){assert.equal(next,last+TILE);last=next;next+=TILE}
 }
});
