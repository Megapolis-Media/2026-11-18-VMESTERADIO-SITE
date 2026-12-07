export function installChefEmbed(){
 const frame=document.querySelector('#chef-iframe');if(!frame)return;
 let visible=false;function send(){frame.contentWindow?.postMessage({type:'chef-visible',visible},location.origin);document.body.classList.toggle('game-in-view',visible)}
 const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting&&entries[0].intersectionRatio>.25;send()},{threshold:[0,.25,.5]});observer.observe(frame);frame.addEventListener('load',send);
}
