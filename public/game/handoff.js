const key='vmeste-radio-navigation';
export function saveRadio(destination,source,media,enabled=true){try{sessionStorage.setItem(key,JSON.stringify({destination,source,playing:enabled&&!media.paused&&!media.ended,time:Number.isFinite(media.currentTime)?media.currentTime:0,volume:media.volume,at:Date.now()}))}catch{}}
export function takeRadio(destination){try{const data=JSON.parse(sessionStorage.getItem(key));if(data?.destination!==destination||Date.now()-data.at>120000)return null;sessionStorage.removeItem(key);return data}catch{return null}}
export function seekDemo(media,time){if(!Number.isFinite(time)||time<=0)return;const seek=()=>{try{media.currentTime=Number.isFinite(media.duration)&&media.duration?time%media.duration:time}catch{}};if(media.readyState)seek();else{media.preload='metadata';media.addEventListener('loadedmetadata',seek,{once:true})}}

export function radioChoice(value){try{if(typeof value==='boolean')sessionStorage.setItem('vr-radio-choice',String(value));return sessionStorage.getItem('vr-radio-choice')!=='false'}catch{return true}}
