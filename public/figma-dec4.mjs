import {installArtLayout} from './art-layout.mjs?v=92';
import {installMotionControl} from './motion-control.mjs?v=69';
import {installSnowmanJourney} from './snowman-journey.mjs?v=72';
const $=s=>document.querySelector(s);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
const asset=(name,cls)=>{const img=make('img',cls);img.src='/assets/figma-dec4/'+name;img.alt='';img.loading='lazy';return img};
export function installFigmaScene({refresh,reduced,cinematic=false}){
 const body=document.body,player=$('#player'),anchor=$('#player-anchor');
 body.classList.remove('scene-entering','cinematic-running','film-loading');
 for(const parent of [$('#prize'),$('footer')]){const border=make('div','snow-border');border.setAttribute('aria-hidden','true');border.append(asset('e172a.webp'));parent.append(border)}
 const chrome=make('div','prize-note chrome-note');chrome.setAttribute('aria-hidden','true');chrome.append(asset('e2b40.webp'));$('#prize').append(chrome,asset('b2daa.webp','prize-orange'));
 let lastSticky;
 const update=()=>{const r=anchor.getBoundingClientRect(),sticky=r.bottom<60;player.classList.toggle('sticky',sticky);if(!sticky)player.style.top=r.top+'px';if(lastSticky!==sticky){lastSticky=sticky;refresh()}body.classList.toggle('keyboard-open',innerWidth<=700&&document.activeElement?.matches('input,textarea,select'))};
 addEventListener('scroll',update,{passive:true});addEventListener('resize',update);addEventListener('focusin',update);addEventListener('focusout',update);new ResizeObserver(update).observe($('#hero'));document.fonts.ready.then(update);update();
 installMotionControl();installArtLayout();
 // Hide the actual glyph through a Range, keeping editable text nodes intact.
 const logoRanges=new Map();const refreshLogoRanges=()=>{if(globalThis.CSS?.highlights&&globalThis.Highlight)CSS.highlights.set('brand-logo-letter',new Highlight(...logoRanges.values()))};
 for(const [selector,word,offset] of [['#prize h2','ТОЧКА',1],['#guests h2','ПОГОВОРИМ',3],['#requests h2','ПОСЛУШАЕМ',1]]){
  const heading=$(selector),mark=asset('f3b3b.webp','figma-letter-art');mark.setAttribute('aria-hidden','true');heading.style.position='relative';heading.append(mark);
  function place(){logoRanges.delete(heading);const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);let node,found=false;while(node=walker.nextNode()){const start=node.textContent.indexOf(word);if(start<0)continue;const range=document.createRange();range.setStart(node,start+offset);range.setEnd(node,start+offset+1);const r=range.getBoundingClientRect(),h=heading.getBoundingClientRect(),size=parseFloat(getComputedStyle(heading).fontSize);{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),style=getComputedStyle(node.parentElement);ctx.font=`${style.fontWeight} ${size}px ${style.fontFamily}`;const metrics=ctx.measureText('О'),cap=metrics.actualBoundingBoxAscent||size*.72,descent=metrics.actualBoundingBoxDescent||0,letterHeight=cap+descent,diameter=Math.min(r.width*.98,letterHeight*.98)/.75;logoRanges.set(heading,range);mark.style.cssText=`left:${r.left-h.left+(r.width-diameter)/2}px;top:${r.top-h.top+(r.height-letterHeight)/2+(letterHeight-diameter)/2}px;width:${diameter}px;height:${diameter}px`;found=r.width>0;break}}mark.hidden=!found||!globalThis.CSS?.highlights;refreshLogoRanges()}
  new ResizeObserver(place).observe(heading);new MutationObserver(place).observe(heading,{childList:true,subtree:true,characterData:true});document.fonts.ready.then(place);place();
 }
 if(!cinematic)installSnowmanJourney();
 const menu=$('.menu-toggle'),header=$('.header'),shade=make('div','menu-shade');shade.hidden=true;body.append(shade);
 function setMenu(open){header.classList.toggle('menu-open',open);body.classList.toggle('menu-is-open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню');shade.hidden=!open}
 menu.onclick=()=>setMenu(menu.getAttribute('aria-expanded')!=='true');shade.onclick=()=>setMenu(false);document.querySelectorAll('.header a').forEach(a=>a.addEventListener('click',()=>setMenu(false)));addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false)});matchMedia('(max-width:700px)').addEventListener('change',()=>setMenu(false));
 // Pause off-screen decorative work while keeping page/audio state untouched.
 const observer=new IntersectionObserver(entries=>{for(const e of entries)e.target.style.animationPlayState=e.isIntersecting?'':'paused'});document.querySelectorAll('.figma-object,.request-art,.request-ball,.programme-microphone,.star-spark').forEach(e=>observer.observe(e));
}
export function installFigmaQuiz({content,gameEvent}){
 const launch=make('button','button','ПРОЙТИ ТЕСТ');launch.type='button';$('#quiz-box').replaceChildren(launch);
 const modal=make('dialog');modal.id='quiz-dialog';modal.setAttribute('aria-labelledby','quiz-dialog-title');
 const close=make('button','dialog-close','×');close.type='button';close.setAttribute('aria-label','Закрыть тест');const body=make('div');body.id='quiz-dialog-body';modal.append(close,body);document.body.append(modal);
 let selected=[],step=0,finished=false;
 close.onclick=()=>modal.close();modal.addEventListener('click',e=>{const r=modal.getBoundingClientRect();if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()});
 launch.onclick=()=>{selected=[];step=0;finished=false;gameEvent('quiz');render();modal.showModal()};
 function action(text,cls,fn){const b=make('button','button '+cls,text);b.type='button';b.onclick=fn;return b}
 function render(){
  body.replaceChildren();body.append(make('p','eyebrow',finished?'ТВОЙ РЕЗУЛЬТАТ':'НОВОГОДНИЙ ТЕСТ'));
  if(finished){
   const mapped=selected.map((answer,i)=>content.implementationMap[i][answer]);const scores=[0,0,0];mapped.forEach(n=>scores[n]++);const high=Math.max(...scores),winner=[...mapped].reverse().find(n=>scores[n]===high),result=content.results[winner];
   const wrap=make('div','quiz-result'),copy=make('div'),title=make('h3','',result.title);title.id='quiz-dialog-title';copy.append(title,make('p','',result.text));const art=make('div','quiz-result-art');art.dataset.type=String(winner);art.append(asset(['0145e.webp','ca00a.webp','bec72.webp'][winner]));wrap.append(copy,art);body.append(wrap);
   const actions=make('div','quiz-actions');actions.append(action('Пройти ещё раз','',()=>{selected=[];step=0;finished=false;gameEvent('quiz');render()}),action('Вернуться на сайт','quiz-return',()=>modal.close()));body.append(actions);return;
  }
  const title=make('h3','quiz-title',content.title);title.id='quiz-dialog-title';body.append(title);if(step===0)body.append(make('p','quiz-description',content.description));
  body.append(make('p','quiz-count',`Вопрос ${step+1} из ${content.questions.length}`));const progress=make('div','quiz-progress');progress.setAttribute('aria-label',`Вопрос ${step+1} из ${content.questions.length}`);for(let i=0;i<content.questions.length;i++)progress.append(make('i',i<step?'done':i===step?'current':''));body.append(progress);
  const question=make('h4','quiz-question',content.questions[step].question);question.id='current-question';body.append(question);
  const answers=make('div','quiz-answers');answers.setAttribute('role','radiogroup');answers.setAttribute('aria-labelledby','current-question');
  const actions=make('div','quiz-actions'),next=action(step===content.questions.length-1?'Узнать результат':'Дальше','quiz-next',()=>{if(selected[step]===undefined)return;if(step===content.questions.length-1){finished=true;gameEvent('quiz',true)}else step++;render();modal.scrollTop=0});next.disabled=selected[step]===undefined;
  content.questions[step].answers.forEach((answer,i)=>{const b=make('button','quiz-answer');b.type='button';b.setAttribute('role','radio');b.setAttribute('aria-checked',String(selected[step]===i));const letter=make('span','answer-letter',answer.label||['А','Б','В'][i]),indicator=make('span','answer-indicator');indicator.setAttribute('aria-hidden','true');b.append(letter,make('span','',answer.text),indicator);b.onclick=()=>{selected[step]=i;for(const [n,button] of [...answers.children].entries())button.setAttribute('aria-checked',String(n===i));next.disabled=false};b.onkeydown=e=>{if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const n=(i+(['ArrowDown','ArrowRight'].includes(e.key)?1:2))%3;answers.children[n].focus();answers.children[n].click()}};answers.append(b)});
  body.append(answers);if(step>0)actions.append(action('Назад','quiz-back',()=>{step--;render()}));actions.append(next);body.append(actions);
 }
}
