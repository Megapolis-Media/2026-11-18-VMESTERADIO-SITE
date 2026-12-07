import {test} from 'node:test';import assert from 'node:assert/strict';
import {GrillGame} from '../public/grill-engine.mjs';
import {pattyFrame} from '../public/grill-seedance.mjs';
test('Seedance visual states follow each independently played cooking position',()=>{
 const g=new GrillGame();g.start();g.advance(2.1);assert.equal(g.slots[0].state,'ready');assert.equal(g.slots[3].state,'raw');
 const untouched=pattyFrame(g.slots[3],g.speed);g.tap(0);assert.equal(pattyFrame(g.slots[0]),49);assert.equal(pattyFrame(g.slots[3],g.speed),untouched);
 g.advance(.7);assert.equal(pattyFrame(g.slots[0]),64);g.advance(1);assert.equal(g.slots[0].state,'done');assert.ok(pattyFrame(g.slots[0])>=65);g.tap(0);assert.equal(pattyFrame(g.slots[0]),-1);
});
test('pause freezes all native game footage, and four missed positions select charred frames',()=>{
 const g=new GrillGame();g.start();g.advance(2);g.pause();const before=g.slots.map(s=>pattyFrame(s));g.advance(10);assert.deepEqual(g.slots.map(s=>pattyFrame(s)),before);g.resume();g.advance(7);assert.equal(g.fire,true);assert.ok(g.slots.every(s=>pattyFrame(s)>=106));
});
test('reduced motion omits the aerial flip while retaining independent cooked feedback',()=>{assert.equal(pattyFrame({state:'flipped',age:.1},1,true),65);assert.equal(pattyFrame({state:'flipped',age:.1},1,false),51)});
