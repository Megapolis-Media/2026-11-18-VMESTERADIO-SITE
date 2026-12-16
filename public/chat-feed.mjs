export function chatFeed(browser, isOpen) {
 const box=document.querySelector('#chat-messages');
 const target=document.querySelector('#chat-reply');
 const form=document.querySelector('#chat-form');
 let replyTo='', signature='', revision=0;
 let latest=[], history=[], before=null, historyStarted=false, loadingHistory=false;
 let lastScrollTop=box.scrollTop;
 const isVisible=()=>!document.querySelector('#chat').hidden&&!document.querySelector('#minute-game[open]');
 const chatRequest=path=>fetch('/api/chat'+path,{headers:{'X-Chat-Browser':browser},cache:'no-store'});
 function cancel(){replyTo='';target.hidden=true}
 target.querySelector('button').onclick=cancel;
 function element(tag,text){
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
 }
 function row(message){
  const item=document.createElement('article');
  item.className='chat-message';
  item.dataset.messageId=message.id;
  const author=message.official?'Вместе радио':message.author;
  if(message.official)item.classList.add('official');
  item.append(element('strong',message.official?'Вместе радио · Редакция':author));
  if(message.reply_to)item.append(element('small',message.reply_author
   ? 'В ответ '+message.reply_author+' · '+message.reply_excerpt : 'В ответ на сообщение'));
  item.append(element('span',message.body));
  if(message.image){
   const image=document.createElement('img');
   image.src=message.image;image.alt='Изображение от '+author;image.loading='lazy';item.append(image);
  }
  const actions=document.createElement('div');
  actions.className='chat-actions';
  const like=element('button',(message.liked?'♥ ':'♡ ')+message.likes);
  like.type='button';like.setAttribute('aria-pressed',String(Boolean(message.liked)));
  like.setAttribute('aria-label','Нравится. Отметок: '+message.likes);
  like.onclick=async()=>{
   like.disabled=true;
   try{
    const response=await fetch('/api/chat/like',{method:'PUT',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({id:message.id,browser,liked:!message.liked})});
    if(!response.ok)throw Error();
    message.liked=!message.liked;
    message.likes=Math.max(0,message.likes+(message.liked?1:-1));
    like.textContent=(message.liked?'♥ ':'♡ ')+message.likes;
    like.setAttribute('aria-pressed',String(message.liked));
    like.setAttribute('aria-label','Нравится. Отметок: '+message.likes);
    await refresh();
   }catch{document.querySelector('#chat-status').textContent='Не удалось обновить лайк. Попробуйте ещё раз.'}
   finally{like.disabled=false}
  };
  actions.append(like);
  if(isOpen()){
   const reply=element('button','Ответить');reply.type='button';
   reply.onclick=()=>{
    replyTo=message.id;target.querySelector('span').textContent='Ответ для '+author+' · '+message.body.slice(0,80);
    target.hidden=false;form.elements.message.focus();
   };
   actions.append(reply);
  }
  item.append(actions);return item;
 }
 function render(){
  const atEnd=box.scrollHeight-box.clientHeight-box.scrollTop<30;
  const top=box.getBoundingClientRect().top;
  const anchor=atEnd?null:Array.from(box.children).find(node=>node.getBoundingClientRect().bottom>top);
  const anchorTop=anchor?.getBoundingClientRect().top;
  const scroll=box.scrollTop;
  const messages=new Map([...history,...latest].map(message=>[message.id,message]));
  const nodes=Array.from(messages.values(),row);
  const nextAnchor=anchor&&nodes.find(node=>node.dataset.messageId===anchor.dataset.messageId);
  const empty=element('p','Здесь будут ваши приветы и поздравления.');empty.className='empty';
  box.replaceChildren(...(nodes.length?nodes:[empty]));
  if(atEnd)box.scrollTop=box.scrollHeight;
  else if(nextAnchor)box.scrollTop+=nextAnchor.getBoundingClientRect().top-anchorTop;
  else box.scrollTop=scroll;
  lastScrollTop=box.scrollTop;
 }
 async function refresh(){
  if(!isVisible())return;
  const request=++revision;
  const response=await chatRequest('?pages=1');
  if(!response.ok)return;
  const page=await response.json();
  const items=page.items??page;
  const nextSignature=JSON.stringify([isOpen(),items,page.next]);
  if(request!==revision||signature===nextSignature)return;
  signature=nextSignature;
  const overlaps=historyStarted&&page.next&&items.some(message=>latest.some(previous=>previous.id===message.id));
  if(overlaps){
   // Keep messages that were already read as new ones push them out of the live window.
   const first=items[0];
   history=[...history,...latest].filter(message=>message.created<first.created||
    (message.created===first.created&&message.id<first.id));
  }else{
   history=[];
   before=page.next??null;
   historyStarted=false;
  }
  latest=items;
  render();
 }
 async function loadOlder(){
  if(!before||loadingHistory||!isVisible())return;
  const cursor=before;
  historyStarted=true;
  loadingHistory=true;
  box.setAttribute('aria-busy','true');
  const status=document.querySelector('#chat-status');
  const failure='Не удалось загрузить историю. Прокрутите чат вниз и снова вверх.';
  try{
   const response=await chatRequest('?before='+encodeURIComponent(cursor));
   if(!response.ok)throw Error();
   const page=await response.json();
   if(cursor!==before)return;
   before=page.next;
   history=[...page.items,...history];
   if(page.items.length)render();
   if(status.textContent===failure)status.textContent='';
  }catch{
   status.textContent=failure;
  }finally{
   loadingHistory=false;
   box.removeAttribute('aria-busy');
  }
 }
 box.addEventListener('scroll',()=>{
  const top=box.scrollTop;
  const movedUp=top<lastScrollTop;
  lastScrollTop=top;
  if(movedUp&&top<=32)void loadOlder();
 },{passive:true});
 return {refresh,cancel,get replyTo(){return replyTo}};
}
