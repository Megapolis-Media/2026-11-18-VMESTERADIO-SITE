import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/vendor/three/three.module.min.js';
import {createChefAtmosphere} from '../public/chef-atmosphere.mjs';
import {createCatchWorld} from '../public/chef-catch-scene.mjs';
import {CatchShift} from '../public/chef-catch.mjs';

test('radio illumination follows playback and switches off without altering kitchen lighting',()=>{
 const world=createCatchWorld(),game=new CatchShift();
 const screen=world.scene.getObjectByName('amber-tuning-display');
 const ring=world.scene.getObjectByName('lit-speaker-ring');
 const bars=world.scene.getObjectByName('seven-decorative-vu-bars');
 const led=world.scene.getObjectByName('radio-power-led');
 const lamp=world.kitchen.radio.getObjectByProperty('isPointLight',true);
 world.update(game,1);assert.equal(screen.material.emissiveIntensity,0);assert.equal(lamp.intensity,0);
 game.radioPlaying=true;world.update(game,1.3);const activeBars=Array.from(bars.instanceMatrix.array);
 assert.ok(screen.material.emissiveIntensity>0);assert.ok(led.material.emissiveIntensity>0);assert.ok(lamp.intensity>0&&lamp.intensity<.1);
 world.update(game,1.7);assert.notDeepEqual(Array.from(bars.instanceMatrix.array),activeBars);
 game.radioPlaying=false;world.update(game,2);const stoppedBars=Array.from(bars.instanceMatrix.array);
 world.update(game,20);assert.deepEqual(Array.from(bars.instanceMatrix.array),stoppedBars);assert.equal(screen.material.emissiveIntensity,0);assert.equal(led.material.emissiveIntensity,0);assert.equal(lamp.intensity,0);assert.equal(ring.scale.x,1);
 assert.equal(world.scene.children.find(x=>x.isHemisphereLight).intensity,.48);world.dispose();
});

test('reduced motion keeps illuminated radio still and suppresses steam',()=>{
 const kitchen={radio:new T.Group()},a=createChefAtmosphere({kitchen});
 a.update({time:1,radioPlaying:true,reduced:true,playing:true});
 const bars=kitchen.radio.getObjectByName('seven-decorative-vu-bars');
 const before=Array.from(bars.instanceMatrix.array),screen=kitchen.radio.getObjectByName('amber-tuning-display');
 const brightness=screen.material.emissiveIntensity;
 a.update({time:30,radioPlaying:true,reduced:true,playing:true});
 assert.deepEqual(Array.from(bars.instanceMatrix.array),before);assert.equal(screen.material.emissiveIntensity,brightness);assert.equal(a.group.getObjectByName('rear-grill-steam-volumes').visible,false);
 a.dispose();assert.equal(kitchen.radio.children.length,0);
});

test('holiday detail stays within the small geometry budget and outside the flight corridor',()=>{
 const a=createChefAtmosphere();assert.ok(a.stats.drawCalls<=45);assert.ok(a.stats.triangles<40000);
 a.group.updateMatrixWorld(true);const p=new T.Vector3(),m=new T.Matrix4();
 a.group.traverse(o=>{if(!o.isMesh)return;const pos=o.geometry.attributes.position;
  for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
   if(o.isInstancedMesh){o.getMatrixAt(j,m);m.premultiply(o.matrixWorld)}else m.copy(o.matrixWorld);
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(m);
    assert.ok(!(Math.abs(p.x)<1.2&&p.y>1.05&&p.y<3.3&&Math.abs(p.z-1.28)<.31),'decoration intersects flying food');
   }
  }
 });a.dispose();
});
