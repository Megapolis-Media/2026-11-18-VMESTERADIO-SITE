// The hero decorations belong to the document, not to the rider's camera.
export function heroPropRect(g){
 const ratio=g.mobile?9/16:16/9,w=Math.min(g.heroWidth??g.width,g.heroHeight*ratio),h=w/ratio;
 return{x:(g.heroLeft??0)+((g.heroWidth??g.width)-w)/2,y:g.heroTop+(g.heroHeight-h)/2,w,h};
}
// Measured empty space in the approved film, never a stretched character mask.
// A notch on the right excludes the medallion while preserving the jump arc.
export function riderClip(time,mobile){
 if(mobile)return 'inset(60% 0 0 0)';
 const track=[[15,.53,.65],[15.8,.53,.65],[16.4,.28,.65],[17.8,.28,.65],[18,.38,.56],[18.25,.38,.42],[18.5,.38,.38],[21.55,.38,.38]];
 let top=track[0][1],right=track[0][2];
 for(let i=1;i<track.length;i++){const a=track[i-1],b=track[i];if(time<=b[0]){const p=Math.max(0,Math.min(1,(time-a[0])/(b[0]-a[0])));top=a[1]+(b[1]-a[1])*p;right=a[2]+(b[2]-a[2])*p;break;}top=b[1];right=b[2];}
 return `polygon(28% ${top*100}%,76% ${top*100}%,76% ${Math.max(top,.42)*100}%,78.5% ${Math.max(top,.42)*100}%,78.5% ${right*100}%,98% ${right*100}%,98% 100%,28% 100%)`;
}

export function isHeroCaptureFrame(phase,time,meta,ready){
 return (phase==='idle'&&time>=meta.idleStart-.5/meta.fps&&time<meta.idleEnd)||(!ready&&Math.abs(time-meta.scrollStart)<=.5/meta.fps);
}
