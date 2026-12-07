export const ROUNDS = [
  {lap:1, title:'Разведка склона', briefing:'Соберите 6 хитов меню и доберитесь до финиша.', goal:6, unit:'Хиты меню',
    light:'Утро', wind:1.1, drag:.00455, maxSpeed:29, startSpeed:10},
  {lap:2, title:'Ледовый слалом', briefing:'Наберите 35 метров в управляемом заносе. Метры из разных виражей складываются.', goal:35, unit:'Занос, м',
    light:'Северный ветер', wind:3.8, drag:.0039, maxSpeed:32, startSpeed:13},
  {lap:3, title:'Высшая лига', briefing:'Выполните сальто на трамплине и чисто приземлитесь. До финиша зачтётся любой из пяти трамплинов.', goal:1, unit:'Чистое сальто',
    light:'Закат', wind:6.4, drag:.00335, maxSpeed:35, startSpeed:15}
];
export function roundFor(lap){return ROUNDS[lap-1]||ROUNDS[0]}
export function missionValue(race){
  if(race.lap===2)return Math.floor(race.driftMetres);
  if(race.lap===3)return race.rampFlips;
  return race.picks;
}
export function missionComplete(race){return missionValue(race)>=roundFor(race.lap).goal}
export function resultOf(race){
  return {lap:race.lap,score:race.score,elapsed:race.elapsed,picks:race.picks,driftMetres:Math.floor(race.driftMetres),bestTrick:race.bestTrick,maxSpeed:race.maxSpeed,hits:race.hits,rampFlips:race.rampFlips}
}
const keys=['score','elapsed','picks','driftMetres','bestTrick','maxSpeed','hits','rampFlips'];
export function restoreTour(raw){
  try{const rows=JSON.parse(raw);if(!Array.isArray(rows)||rows.length>3)return [];
    return rows.every((r,i)=>r&&r.lap===i+1&&keys.every(k=>Number.isFinite(r[k])&&r[k]>=0)&&missionComplete(r))?rows:[]
  }catch{return []}
}
export function advanceTour(rows,race){
  if(race.phase!=='finished'||!missionComplete(race)||rows.length+1!==race.lap)return rows;
  return [...rows,resultOf(race)]
}
export function tourTotals(rows){
  const total={score:0,elapsed:0,picks:0,bestTrick:0,maxSpeed:0,driftMetres:0};
  for(const r of rows){for(const k of ['score','elapsed','picks','driftMetres'])total[k]+=r[k];
    for(const k of ['bestTrick','maxSpeed'])total[k]=Math.max(total[k],r[k])}
  return total
}
