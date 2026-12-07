// Every new page starts animated. The visitor's switch lasts for this page only.
export function installMotionControl({body=document.body,button=document.querySelector('#motion-toggle')}={}){
 const icon=paused=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paused?'M8 5L19 12L8 19Z':'M7 5H10V19H7ZM14 5H17V19H14Z'}"/></svg>`;
 function setPaused(paused){
  body.classList.toggle('motion-paused',paused);
  body.dataset.motion=paused?'off':'on';
  button.innerHTML=icon(paused);
  button.setAttribute('aria-pressed',String(!paused));
  button.setAttribute('aria-label',paused?'Включить анимацию':'Выключить анимацию');
  button.title=paused?'Включить анимацию':'Выключить анимацию';
 }
 setPaused(false);
 button.onclick=()=>setPaused(!body.classList.contains('motion-paused'));
 return {setPaused};
}
