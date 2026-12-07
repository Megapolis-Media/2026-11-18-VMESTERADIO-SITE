import test from 'node:test';
import assert from 'node:assert/strict';
import {journeyFrame} from '../public/snowman-journey.mjs';
const phone={standing:{x:118,y:437,width:118,height:119},tube:{x:223,y:475,width:134,height:70},landing:{x:213,y:645,width:142,height:87},heroBottom:574,viewportHeight:844};
const desktop={standing:{x:484,y:565,width:300,height:289},tube:{x:764,y:659,width:361,height:181},landing:{x:882,y:922,width:390,height:260},heroBottom:912,viewportHeight:936};
for(const [name,layout] of [['phone',phone],['desktop',desktop]]) {
 test(name+': arrival remains attached to the prize when scrolling further; reverse restores initial pose',()=>{
  const initial=journeyFrame(layout,0);assert.deepEqual(initial.figure,layout.standing);assert.deepEqual(initial.tube,layout.tube);
  for(const scroll of [1500,3000,5000]){const final=journeyFrame(layout,scroll);assert.equal(final.pose,'seated');assert.deepEqual(final.figure,layout.landing);assert.equal(final.angle,0)}
  const forward=new Map();for(let scroll=0;scroll<1400;scroll+=17)forward.set(scroll,journeyFrame(layout,scroll));
  for(const [scroll,state] of [...forward].reverse())assert.deepEqual(journeyFrame(layout,scroll),state);
  assert.deepEqual(journeyFrame(layout,0),initial);
 });
 test(name+': hidden prize keeps the original character; reduced motion uses one static endpoint',()=>{
  assert.deepEqual(journeyFrame(layout,1200,{enabled:false}).figure,layout.standing);
  const still=journeyFrame(layout,0,{reduced:true});assert.deepEqual(still.figure,layout.standing);
  const end=journeyFrame(layout,700,{reduced:true});assert.deepEqual(end.figure,layout.landing);assert.equal(end.angle,0);
 });
}
test('new measurements after resize/content edits control the landing; no stale viewport attachment',()=>{
 const changed={...phone,landing:{...phone.landing,y:phone.landing.y+235,width:phone.landing.width+34}};
 assert.deepEqual(journeyFrame(changed,2000).figure,changed.landing);
 assert.deepEqual(journeyFrame(desktop,2000).figure,desktop.landing);
});
