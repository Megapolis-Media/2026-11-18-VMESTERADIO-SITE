// A single decoded video surface owns both films. Scroll never queues seeks.
export const clamp01=x=>Math.min(1,Math.max(0,Number.isFinite(x)?x:0));
// offsetTop is relative to the nearest positioned ancestor. main becomes
// positioned while the film owns the scene, so use document-space rectangles.
export function sceneGeometry({hero,prize,landing,width,mobile,viewportHeight,scroll=0}){
 const h=hero.getBoundingClientRect(),p=prize.getBoundingClientRect();
 const result={mobile,width,heroLeft:h.left??0,heroWidth:h.width??width,heroTop:h.top+scroll,heroHeight:h.height,prizeTop:p.top+scroll};
 if(viewportHeight)result.viewportHeight=viewportHeight;
 if(landing){const a=landing.getBoundingClientRect();result.landing={left:a.left,top:a.top+scroll,width:a.width,height:a.height}}
 return result;
}
export function filmTime(progress,{join,scrollStart=join,end,fps,scrollKnots}){
 const p=clamp01(progress);
 if(scrollKnots?.length){
  for(let i=1;i<scrollKnots.length;i++){
   const [b,tb]=scrollKnots[i],[a,ta]=scrollKnots[i-1];
   if(p<=b)return Math.round((ta+(tb-ta)*(p-a)/Math.max(.000001,b-a))*fps)/fps;
  }
 }
 return Math.round((scrollStart+(end-scrollStart)*p)*fps)/fps;
}
// Inverse mapping is used for PRESENTED frames, not the seek destination.
export function filmProgress(time,{join,scrollStart=join,end,scrollKnots}){
 if(scrollKnots?.length){
  for(let i=1;i<scrollKnots.length;i++){
   const [b,tb]=scrollKnots[i],[a,ta]=scrollKnots[i-1];
   if(time<=tb)return clamp01(a+(b-a)*(time-ta)/Math.max(.000001,tb-ta));
  }
 }
 return clamp01((time-scrollStart)/Math.max(.000001,end-scrollStart));
}
// The idle is copied from the same Seedance shot. Recover its source pose so
// scroll can depart from the displayed frame instead of snapping to the anchor.
export function idleSourceTime(time,meta){
 const frames=meta.idleSourceFrames;if(!frames?.length)return meta.join;
 const index=Math.max(0,Math.min(frames.length-1,Math.round((time-meta.idleStart)*meta.fps)));
 return frames[index]/meta.fps;
}
// An idle range contains the very same source poses as the scroll track.
// Find that pose when returning from reverse scroll or resuming motion.
export function idleTimeForPose(time,meta){
 const frames=meta.idleSourceFrames;if(!frames?.length)return meta.idleStart;
 const wanted=Math.round(time*meta.fps);let best=0,error=Infinity;
 for(let i=0;i<frames.length;i++){const d=Math.abs(frames[i]-wanted);if(d<error){best=i;error=d}}
 return meta.idleStart+best/meta.fps;
}
// Depart from the displayed idle pose using SCROLL distance, never a timed
// blend back to B. Advancing the wheel cannot rewind the prop animation.
export function departIdleTime(progress,from,atProgress,meta){
 const until=meta.scrollKnots?.[1]?.[0]??.15;
 if(progress>=until)return filmTime(progress,meta);
 const p=clamp01((progress-atProgress)/Math.max(.001,until-atProgress));
 return from+(filmTime(until,meta)-from)*p;
}
export function riderWidthAt(progress,track){
 if(!track?.length)return null;
 if(progress<=track[0][0])return track[0][1];
 for(let i=1;i<track.length;i++){const[a,wa]=track[i-1],[b,wb]=track[i];if(progress<=b)return wa+(wb-wa)*(progress-a)/(b-a)}
 return track.at(-1)[1];
}
export function worldRect({width,heroLeft=0,heroWidth=width,heroHeight,heroTop,prizeTop,scroll,mobile,landing,viewportHeight,poseProgress},meta={}){
 const ratio=mobile?9/16:16/9,w=Math.min(heroWidth,heroHeight*ratio),h=w/ratio;
 const start={x:heroLeft+(heroWidth-w)/2,y:heroTop+(heroHeight-h)/2,w,h};
 if(!landing||!meta.landingBounds)return {...start,y:start.y-Math.max(0,scroll-prizeTop)};
 // Fit the actual last-frame silhouette into a measured slot in the heading
 // grid. The white movie canvas can be larger; the rider remains in its slot.
 const [x0,y0,x1,y1]=meta.landingBounds;
 const fitW=Math.min(landing.width/(x1-x0),landing.height*ratio/(y1-y0));
 const track=meta.riderScaleTrack;
 // Calibrated tube width from actual source frames cancels an unintended
 // generated camera push. The same presented-frame clock drives the correction.
 const naturalEndW=track?.length?start.w*track[0][1]/track.at(-1)[1]:fitW;
 const endW=Math.min(fitW,naturalEndW);
 const endH=endW/ratio;
 const end={w:endW,h:endH,x:landing.left+(landing.width-(x1-x0)*endW)/2-x0*endW,
  y:landing.top+landing.height-y1*endH};
 const p=clamp01(poseProgress??scroll/Math.max(1,prizeTop)),t=p*p*(3-2*p);
 // Interpolate in document coordinates, then subtract the presented scroll
 // exactly once. Blending that subtraction introduced a second downward
 // movement and pushed the rider through the prize copy halfway down.
 const result={x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t-scroll,
  w:start.w+(end.w-start.w)*t,h:start.h+(end.h-start.h)*t};
 if(track?.length){
  const q=clamp01((p-track[0][0])/Math.max(.001,1-track[0][0]));
  const fitCorrection=1+(endW/naturalEndW-1)*q;
  const correctedW=start.w*track[0][1]/riderWidthAt(p,track)*fitCorrection;
  // Keep the currently interpolated canvas centre stable while correcting scale.
  result.x+=(result.w-correctedW)/2;result.y+=(result.h-correctedW/ratio)/2;
  result.w=correctedW;result.h=correctedW/ratio;
 }
 // When the original camera lets a prop cross the film border, that border
 // must be at the VIEWPORT edge, never a smaller white rectangle in the page.
 const guard=meta.viewportGuard;
 if(!guard||!viewportHeight||p<=guard.fadeIn||p>=guard.fadeOut)return result;
 const ease=x=>{x=clamp01(x);return x*x*(3-2*x)};
 const amount=p<guard.start?ease((p-guard.fadeIn)/(guard.start-guard.fadeIn)):
  p>guard.end?ease((guard.fadeOut-p)/(guard.fadeOut-guard.end)):1;
 // Only upper decorative props leave the corrected footage. Preserve the
 // measured scale all the way to the prize; never inflate to cover a crop.
 return {...result,y:result.y+(Math.min(0,result.y)-result.y)*amount};
}
export function openingRect(g,settle){
 const target=worldRect({...g,scroll:0});
 const ratio=g.mobile?9/16:16/9,vh=g.viewportHeight||g.heroTop+g.heroHeight;
 const w=Math.max(g.width,vh*ratio),h=w/ratio,t=clamp01(settle);
 return {w:w+(target.w-w)*t,h:h+(target.h-h)*t,
  x:(g.width-w)/2+(target.x-(g.width-w)/2)*t,
  y:(vh-h)/2+(target.y-(vh-h)/2)*t};
}
// A delayed terminal video callback must never keep a rider fixed over later
// sections. At the route boundary, transfer the CURRENT presented pose into
// document space without jumping. The decoder may then finish in that space.
export function scenePlacement(g,meta,{showingOpening=false,settle=0,progress=0,displayedProgress=0,scroll=0}={}){
 if(showingOpening)return {rect:openingRect(g,settle),documentAnchored:false};
 const boundary=Math.max(1,g.prizeTop),presented=clamp01(displayedProgress);
 const documentAnchored=progress>=1||presented>=1;
 // Pose follows decoding; document motion follows the actual scroll position.
 // Subtracting the old pose's scroll put a delayed rider above the hero on reverse.
 const rect=worldRect({...g,scroll:presented*boundary,poseProgress:presented},meta);
 rect.y+=presented*boundary-(documentAnchored?0:scroll);
 return {rect,documentAnchored};
}
export class ScrollFilmTransport {
 constructor(video,{fps=24,onError=()=>{},onDecoded=()=>{}}={}){
  this.video=video;this.fps=fps;this.target=null;this.inFlight=false;this.onError=onError;this.writes=0;this.onDecoded=onDecoded;
  video.addEventListener('seeked',()=>{this.inFlight=false;this.onDecoded({time:video.currentTime});this.flush()});
  video.addEventListener('loadeddata',()=>this.flush());
  video.addEventListener('error',()=>{this.inFlight=false;this.onError(video.error)});
 }
 seek(time){this.target=Math.max(0,time);this.video.pause();this.flush()}
 sync(){
  // Some embedded/WebKit views complete a seek without delivering seeked
  // after a background/foreground transition. Native seeking=false is enough
  // to release the queue and submit its latest target on the next scroll.
  if(this.inFlight&&!this.video.seeking&&this.video.readyState>=2){this.inFlight=false;this.onDecoded({time:this.video.currentTime})}
  this.flush();
 }
 flush(){
  const v=this.video;if(this.target===null||v.readyState<2||this.inFlight||v.seeking)return;
  if(Math.abs(v.currentTime-this.target)<.45/this.fps)return;
  this.inFlight=true;this.writes++;
  try{v.currentTime=this.target}catch(e){this.inFlight=false;this.onError(e)}
 }
 release(){this.target=null}
 get state(){return{target:this.target,time:this.video.currentTime,seeking:this.inFlight,writes:this.writes}}
}
