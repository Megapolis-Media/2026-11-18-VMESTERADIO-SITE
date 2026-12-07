import {configuration,gameStation,listen} from '../station.mjs';
import {takeRadio,saveRadio,seekDemo,radioChoice} from './handoff.js';
export function parkRadio(button,label,note){
  const demo=new Audio('/assets/radio-demo.mp3'),stream=new Audio();demo.loop=true;demo.preload='none';stream.preload='none';listen(demo,'demo');listen(stream,'stream');
  let media=demo,config=null,available=false,wanted=radioChoice(),sourceKey='',pending=takeRadio('game');
  if(pending?.playing)wanted=true;
  function ui(){const on=available&&!media.paused&&!media.ended;button.setAttribute('aria-pressed',String(on));button.setAttribute('aria-label',available?(on?'Выключить ':'Включить ')+(config.source==='demo'?'демозапись':'прямой эфир'):'Радио выключено в настройках эфира');label.textContent=!config?'Радио':!available?'Радио выключено':config.source==='demo'?(on?'Демо играет':'Демоэфир'):(on?'В эфире':'Прямой эфир');button.disabled=!!config&&!available}
  for(const a of [demo,stream]){for(const e of ['playing','pause','ended','waiting'])a.addEventListener(e,ui);a.addEventListener('error',()=>{if(media===a&&available){note('Радио недоступно. Нажмите на плеер, чтобы повторить.');ui()}})}
  async function play(){if(!available)return;try{await media.play()}catch(e){if(e.name!=='AbortError')note(e.name==='NotAllowedError'?'Нажмите «Радио», чтобы включить звук.':'Не удалось подключиться к радио. Попробуйте ещё раз.')}ui()}
  async function refresh(){const next=await configuration();if(next.revision===-1&&config?.revision>=0)return;const same=JSON.stringify([next.source,next.settings.stream,next.settings.sound]);if(!config)gameStation(next);config=next;if(same===sourceKey)return;sourceKey=same;const playing=!media.paused;media.pause();media=config.source==='stream'?stream:demo;available=config.settings.sound&&config.source!=='off';if(media===stream&&stream.getAttribute('src')!==config.settings.stream)stream.src=config.settings.stream;
    if(pending){const resuming=pending.playing;wanted=resuming||radioChoice();media.volume=pending.volume??1;if(pending.source==='demo'&&config.source==='demo')seekDemo(media,pending.time);pending=null;if(resuming&&available)play()}else if(available&&wanted&&playing)play();ui()}
  const ready=refresh();let busy=false;setInterval(async()=>{if(!document.hidden&&!busy){busy=true;try{await refresh()}finally{busy=false}}},15000);
  button.onclick=()=>{if(!config){ready.then(play);return}if(!media.paused){wanted=false;radioChoice(false);media.pause()}else{wanted=true;radioChoice(true);play()}};
  addEventListener('pageshow',e=>{if(e.persisted){const p=takeRadio('game');if(p){wanted=p.playing;if(p.source==='demo'&&config?.source==='demo')seekDemo(media,p.time);if(wanted)play();else media.pause()}}});
  addEventListener('pagehide',()=>{saveRadio('landing',config?.source,media,available);media.pause()});
  return {start(){if(wanted){if(config)play();else ready.then(()=>{if(wanted)play()})}}};
}
