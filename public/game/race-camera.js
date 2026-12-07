import * as T from '../vendor/three/three.module.min.js';
import {center,centerSlope,clamp,surfaceHeight,rideHeight,flightDuration} from './engine.js';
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
    if(r.air&&r.fromRamp&&broadcast&&motion&&r.airTime-lastPrediction>.14){
      predicted=r.airTime+flightDuration(r);lastPrediction=r.airTime
    }
    const remaining=Math.max(0,Math.min(r.flightEstimate,predicted)-r.airTime);
    const requested=r.air&&r.fromRamp&&motion&&broadcast?orbitWeight(r.airTime,r.flightEstimate,remaining):0;
    blend=mix(blend,requested,1-Math.exp(-dt*(requested<blend?23:16)));
    const opening=1-intro;
    // Sport is an offset, slightly lower tracking shot; Chase is a calm, centered view.
    const sideBase=broadcast?(portrait?.105:.21):0;
    const orbit=opening*2.88+intro*(sideBase*(1-blend)+side*2.71*blend);
    const radius=mix(portrait?6.55:7.15,portrait?4.8:3.85,blend);
    const bearing=Math.atan(centerSlope(d));
    const across=radius*Math.sin(orbit),back=radius*Math.cos(orbit);
    wanted.set(across*Math.cos(bearing)-back*Math.sin(bearing),
      mix(broadcast?2.66:3.50,1.52,blend)+opening*.40,across*Math.sin(bearing)+back*Math.cos(bearing));
    // Keep the lens above the snow even when crossing in front of a steep landing.
    const cameraD=d-wanted.z,ground=surfaceHeight(cameraD,x+wanted.x-center(cameraD));
    wanted.y=Math.max(wanted.y,ground-r.y+.68);
    const forward=mix(broadcast?4.05:5.60,.05,blend)*intro;
    target.set((center(d+forward)-center(d))*.88,mix(.58,1.16,Math.max(blend,opening)), -forward);
    const high=r.y-rideHeight(d,r.u);
    if(r.air&&!blend&&motion)target.y-=clamp(high*.042,0,.7);
    if(motion&&shake>0){wanted.x+=shake*Math.sin(t*82);wanted.y+=shake*.65*Math.cos(t*69)}
    if(first){offset.copy(wanted);aim.copy(target);first=false}
    else{offset.lerp(wanted,1-Math.exp(-dt*(blend>.02?20:13)));aim.lerp(target,1-Math.exp(-dt*15))}
    camera.position.copy(origin).add(offset);target.copy(origin).add(aim);camera.lookAt(target);
    camera.aspect=w/h;camera.fov=mix((portrait?65:55)+clamp((r.speed-16)*.31,0,5),portrait?57:47,blend);
    camera.updateProjectionMatrix();return blend
  }}
}
