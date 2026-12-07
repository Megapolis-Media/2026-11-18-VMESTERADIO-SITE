// Snow must cover the camera's complete far plane, independently of prop LOD.
export const TILE=24, FAR=460, SNOW_AHEAD=FAR+TILE*3, SNOW_BEHIND=120;
export const nextTileAfter=distance=>(Math.floor(distance/TILE)+1)*TILE;
export const snowVisible=(start,d)=>start+TILE>d-SNOW_BEHIND&&start<d+SNOW_AHEAD;
