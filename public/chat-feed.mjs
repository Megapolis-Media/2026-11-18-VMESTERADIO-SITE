export function chatFeed(browser, isOpen) {
 const box=document.querySelector('#chat-messages');
 const target=document.querySelector('#chat-reply');
 const form=document.querySelector('#chat-form');
 let replyTo='', signature='', revision=0;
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
 async function refresh(){
  if(document.querySelector('#chat').hidden||document.querySelector('#minute-game[open]'))return;
  const request=++revision;
  const response=await fetch('/api/chat',{headers:{'X-Chat-Browser':browser},cache:'no-store'});
  if(!response.ok)return;
  const rows=await response.json(),next=JSON.stringify([isOpen(),rows]);
  if(request!==revision||signature===next)return;
  signature=next;
  const atEnd=box.scrollHeight-box.clientHeight-box.scrollTop<30,scroll=box.scrollTop;
  const empty=element('p','Здесь будут ваши приветы и поздравления.');empty.className='empty';
  box.replaceChildren(...(rows.length?rows.map(row):[empty]));
  box.scrollTop=atEnd?box.scrollHeight:scroll;
 }
 return {refresh,cancel,get replyTo(){return replyTo}};
}
