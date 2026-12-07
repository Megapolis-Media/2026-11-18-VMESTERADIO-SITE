import test from 'node:test';import assert from 'node:assert/strict';
import {ChefPhysics,KITCHEN} from '../public/chef-physics.mjs';
function step(g,seconds){for(let t=0;t<seconds;t+=1/120)g.advance(1/120)}
function ready(){const g=new ChefPhysics();g.start();step(g,2.2);return g}
function flight(strength){const g=ready();assert.ok(g.scoop());step(g,.6);assert.ok(g.throw(strength));step(g,2);return g}

test('raw patty cannot be picked up or served; contact heats one side',()=>{const g=new ChefPhysics();g.start();assert.equal(g.scoop(),false);assert.equal(g.serve(),false);step(g,2.2);assert.equal(g.phase,'ready');assert.equal(g.heat[1],0)});
test('stronger wrist gesture changes the physical trajectory',()=>{const a=flight(.1),b=flight(.9);assert.ok(b.maxHeight>a.maxHeight+.3);assert.equal(a.side,1);assert.equal(b.side,1);assert.equal(a.flips,1);assert.ok(Math.abs(a.body.y-(KITCHEN.grillY+KITCHEN.halfHeight))<.001)});
test('pause freezes both the patty and cooking clock in mid air',()=>{const g=ready();g.scoop();step(g,.5);g.throw(.6);step(g,.2);g.pause();const s=JSON.stringify(g.body),t=g.time;step(g,2);assert.equal(JSON.stringify(g.body),s);assert.equal(g.time,t);g.resume();step(g,1.5);assert.equal(g.side,1)});
test('serving requires both cooked sides and continuous carry before awarding',()=>{const g=flight(.5);assert.equal(g.serve(),false);step(g,2.3);assert.equal(g.phase,'cooked');assert.ok(g.serve());step(g,.6);assert.equal(g.served,0);const x=g.body.x;step(g,.6);assert.ok(g.body.x>x);step(g,3);assert.equal(g.phase,'served');assert.equal(g.served,1);assert.equal(g.drain().filter(e=>e.type==='serve').length,1)});
test('early release queues a real throw after the blade finishes entering',()=>{const g=ready();g.scoop();g.throw(.75);assert.equal(g.phase,'scooping');step(g,.6);assert.equal(g.phase,'airborne');assert.ok(g.body.y>1.2)});
test('reset clears the physical object and result, and input is bounded',()=>{const g=ready();g.scoop();step(g,.5);g.move(500,-500);step(g,1);assert.ok(g.tool.x<=.75&&g.tool.z>=.78);g.reset();assert.equal(g.phase,'idle');assert.equal(g.flips,0);assert.equal(g.served,0);assert.equal(g.heat[0],0)});
