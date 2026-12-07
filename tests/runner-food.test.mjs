import test from 'node:test';
import assert from 'node:assert/strict';
import {food} from '../public/game/models.js';
const vertices=o=>{let n=0;o.traverse(m=>{if(m.isMesh)n+=m.geometry.attributes.position.count});return n};
test('plain food removes applied marks while keeping the original food body and default models',()=>{for(const type of ['fries','cola','nuggets']){const branded=vertices(food(type)),plain=vertices(food(type,{branded:false}));assert.ok(plain<branded,type);assert.ok(plain>branded*.85,type);assert.equal(vertices(food(type)),branded)}assert.equal(vertices(food('burger',{branded:false})),vertices(food('burger')))});
