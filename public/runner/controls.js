// Physical key codes work with both Latin and Cyrillic keyboard layouts.
export function keyAction(code){return ({ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'jump',KeyW:'jump',Space:'jump',ArrowDown:'brake',KeyS:'brake'})[code]||null}
export function applyControl(race,action,pressed=true){
 if(!race)return;
 if(action==='brake'){race.brake(pressed);return}
 if(action==='left'||action==='right'){const dir=action==='left'?-1:1;if(pressed){race.move(dir);race.holdSteer?.(dir)}else if(race.heldSteer===dir)race.holdSteer(0);return}
 if(pressed&&action==='jump')race.jump();
}
