import test from 'node:test';import assert from 'node:assert/strict';
import * as T from '../public/vendor/three/three.module.min.js';
import {createChefWorld} from '../public/chef-scene.mjs';import {ChefPhysics} from '../public/chef-physics.mjs';
test('hand remains on the physical handle throughout the complete cooking and serving episode',()=>{
 const w=createChefWorld(),g=new ChefPhysics(),actual=new T.Vector3();g.start();let worst=0,held=0,flight=0;
 for(let i=0;i<1600;i++){
  if(g.phase==='ready')g.scoop();if(g.phase==='held'&&!g.canServe){held++;if(held>8)g.throw(.9)}if(g.phase==='cooked')g.serve();
  g.advance(1/120);w.update(g,g.time);w.scene.updateMatrixWorld(true);w.avatar.rightGrip.getWorldPosition(actual);worst=Math.max(worst,actual.distanceTo(w.worldGrip));
  if(g.phase==='held'||g.phase==='carrying'){assert.ok(Math.abs(w.patty.position.x-w.tool.position.x)<.001);assert.ok(w.patty.position.y>w.tool.position.y)}
  if(g.phase==='airborne')flight++;if(g.phase==='served')break;
 }
 assert.equal(g.served,1);assert.ok(flight>80);assert.ok(worst<.001,`hand detached ${worst}`);assert.ok(w.patty.position.distanceTo(new T.Vector3(2.1,1.22,1.1))<.001);w.dispose();
});
test('both camera formats keep the grill action in frame and use actual mesh geometry',()=>{
 const w=createChefWorld(),g=new ChefPhysics();g.start();w.update(g,0);let meshes=0,vertices=0;w.scene.traverse(o=>{if(o.isMesh){meshes++;vertices+=o.geometry.attributes.position.count}});assert.ok(meshes>100&&vertices>50000);
 for(const [width,height,yaw,distance,y,fov] of [[1363,696,.28,6.5,3.85,36],[390,564,.08,6.2,4.1,50]]){
  const c=new T.PerspectiveCamera(fov,width/height,.1,45);c.position.set(Math.sin(yaw)*distance,y,.35+Math.cos(yaw)*distance);c.lookAt(0,1.38,.35);c.updateMatrixWorld();
  for(const p of [new T.Vector3(-.2,1.105,1.08),new T.Vector3(-.2,2.7,1.08),new T.Vector3(0,2.25,-.45)]){p.project(c);assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.9)}
 }w.dispose();
});
