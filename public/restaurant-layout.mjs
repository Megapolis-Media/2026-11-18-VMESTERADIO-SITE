// Keep four independent touch regions on the cooking surface, even at 320 px.
export function restaurantLayout(width,height){
 const hitWidth=Math.max(44,Math.min(154,width*.35));
 const hitHeight=Math.max(44,Math.min(124,height*.28));
 return{positions:Array.from({length:4},(_,i)=>({x:width*(i%2?.69:.31),y:height*(i<2?.25:.55),width:hitWidth,height:hitHeight}))};
}
