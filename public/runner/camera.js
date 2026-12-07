import * as T from '../vendor/three/three.module.min.js';
import {center,centerSlope,clamp,snowHeight} from '../game/engine.js';
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
// The last 0.44 s belong to the driver. Cross-slope entries can shorten the flight,
 // so the shot also observes the predicted physical touchdown, not just a timer.
export function orbitWeight(time,duration,remaining){
  if(duration<1.6||time<.10||remaining<=.44)return 0;
  return smooth((time-.10)/(.32*duration))*smooth((remaining-.44)/(.26*duration))
}
export function cameraRig(camera){
  const offset=new T.Vector3(),aim=new T.Vector3(),wanted=new T.Vector3(),target=new T.Vector3(),origin=new T.Vector3();
  let first=true,elapsedFlight=-1,side=1,predicted=0,lastPrediction=-1,blend=0;
  return {update(r,dt,t,w,h,motion,intro,broadcast,shake){
    const portrait=w/h<.85,d=r.d,x=center(d)+r.u,z=-d;origin.set(x,r.y,z);
    if(r.air&&elapsedFlight<0){side=r.u>2?-1:1;predicted=r.flightEstimate;lastPrediction=0}
    elapsedFlight=r.air?r.airTime:-1;
    if(r.air&&r.trickTurns>0&&broadcast&&motion&&r.airTime-lastPrediction>.14){
      predicted=r.flightEstimate;lastPrediction=r.airTime
    }
    const remaining=Math.max(0,Math.min(r.flightEstimate,predicted)-r.airTime);
    const requested=r.air&&r.trickTurns>0&&motion&&broadcast?orbitWeight(r.airTime,r.flightEstimate,remaining):0;
    blend=mix(blend,requested,1-Math.exp(-dt*(requested<blend?23:16)));
    const opening=1-intro;
    // Sport is an offset, slightly lower tracking shot; Chase is a calm, centered view.
    const sideBase=0;
    const orbit=opening*2.88+intro*(sideBase*(1-blend)+side*2.71*blend);
    const radius=mix(portrait?11.8:11.2,portrait?6.8:5.7,blend);
    const bearing=Math.atan(centerSlope(d));
    const across=radius*Math.sin(orbit),back=radius*Math.cos(orbit);
    wanted.set(across*Math.cos(bearing)-back*Math.sin(bearing),
      mix((portrait?8.6:7.2)+clamp((r.speed-50)/40,0,1),2.4,blend)+opening*.40,across*Math.sin(bearing)+back*Math.cos(bearing));
    // Keep the lens above the snow even when crossing in front of a steep landing.
    const cameraD=d-wanted.z,ground=snowHeight(cameraD,x+wanted.x-center(cameraD));
    wanted.y=Math.max(wanted.y,ground-r.y+.68);
    // Lock the lens onto the rider BEFORE crossing alongside. A linear look-ahead
    // lets the camera look past the snowman and lose him on portrait screens.
    const framing=smooth(Math.min(1,blend*2.7));
    const fast=clamp((r.speed-50)/40,0,1);
    const forward=mix((portrait?17:16)+fast*9,.05,framing)*intro;
    target.set((center(d+forward)-center(d))*.88,mix(snowHeight(d+forward,r.u)-r.y+1.6,1.16,Math.max(framing,opening)), -forward);
    const high=r.y-snowHeight(d,r.u);
    if(r.air&&!blend&&motion)target.y-=clamp(high*.042,0,.7);
    if(motion&&shake>0){wanted.x+=shake*Math.sin(t*82);wanted.y+=shake*.65*Math.cos(t*69)}
    if(first){offset.copy(wanted);aim.copy(target);first=false}
    else{offset.lerp(wanted,1-Math.exp(-dt*(blend>.02?20:13)));aim.lerp(target,1-Math.exp(-dt*15))}
    camera.position.copy(origin).add(offset);target.copy(origin).add(aim);camera.lookAt(target);
    camera.aspect=w/h;camera.fov=mix((portrait?64:55)+clamp((r.speed-18)*.24,0,7),portrait?57:50,blend);
    camera.updateProjectionMatrix();return blend
  }}
}
