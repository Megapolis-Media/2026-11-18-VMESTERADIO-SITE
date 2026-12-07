import test from 'node:test';
import assert from 'node:assert/strict';
import {restaurantLayout} from '../public/restaurant-layout.mjs';
import {PerspectiveCamera,Vector3} from '../public/vendor/three/three.module.min.js';
import {fitRestaurantCamera} from '../public/restaurant-webgl.mjs';

test('four food touch targets stay separate and usable across phone and desktop sizes',()=>{
 for(const [w,h] of [[314,268],[388,268],[724,373],[940,413],[1090,453]]){
  const {positions:p}=restaurantLayout(w,h);
  for(const a of p){assert.ok(a.width>=44&&a.height>=44);assert.ok(a.x-a.width/2>=0&&a.x+a.width/2<=w);assert.ok(a.y-a.height*.4>=0&&a.y+a.height*.6<=h);}
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)assert.ok(Math.abs(p[i].x-p[j].x)>=(p[i].width+p[j].width)/2||Math.abs(p[i].y-p[j].y)>=(p[i].height+p[j].height)/2,`${w}×${h}: positions ${i+1} and ${j+1} overlap`);
 }
});

test('the 3D appliance stays inside the camera on narrow and wide game surfaces',()=>{
 for(const [w,h] of [[296,268],[372,268],[724,373],[940,413],[1090,453]]){
  const camera=new PerspectiveCamera(36,1,.1,80);fitRestaurantCamera(camera,w,h);
  let extent=0;
  for(const x of [-3.05,3.05])for(const y of [-.5,.4])for(const z of [-1.95,2.1]){
   const p=new Vector3(x,y,z).project(camera);assert.ok(Math.abs(p.x)<.97&&Math.abs(p.y)<.97,`${w}×${h} clips the grill`);extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y));
  }
  assert.ok(extent>.82,`${w}×${h} makes the grill too small`);
 }
});
