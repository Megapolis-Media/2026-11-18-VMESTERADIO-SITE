const $=selector=>document.querySelector(selector);
const empty={new:'Новых заказов пока нет',done:'Поставленные треки появятся здесь',archived:'Отложенных заказов пока нет'};
const date=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
let view='new',limit=80,version=0,last='',busy=false,accessDenied=false;
function node(tag,text,style){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(style)el.className=style;
 return el;
}
async function api(path,method='GET',body){
 const res=await fetch('/api/admin/'+path,{method,headers:{'Content-Type':'application/json'},body:body&&JSON.stringify(body),cache:'no-store'});
 const data=await res.json();
 if(!res.ok)throw Object.assign(new Error(data.error||'Не удалось выполнить запрос.'),{status:res.status});
 return data;
}
function action(text,to,id,primary){
 const button=node('button',text,primary?'primary':'');
 button.dataset.id=id;button.dataset.to=to;return button;
}
function card(row,index){
 const next=view==='new'&&index===0;
 const el=node('article','',next?'next':'');
 el.append(node('span',(next?'Следующий в эфир · ':'')+date.format(row.created*1000)+' МСК','meta'),node('h2',row.payload.track));
 el.append(node('p','От кого — '+(row.payload.sender||'Имя не указано')),node('p','Для кого — '+(row.payload.recipient||'Все слушатели')));
 const actions=node('div','','actions');
 if(view==='new')actions.append(action('Поставлено в эфир','done',row.id,true),action('Отложить','archived',row.id));
 else actions.append(action('Вернуть в очередь','new',row.id));
 el.append(actions);return el;
}
async function refresh(){
 const ticket=++version;
 try{
  const data=await api('tracks?status='+view+'&limit='+limit);
  if(ticket!==version)return;
  accessDenied=false;
  const stamp=JSON.stringify([view,data.rows]);
  if(last!==stamp){
   $('#feed').replaceChildren(...(data.rows.length?data.rows.map(card):[node('p',empty[view])]));
   last=stamp;
  }
  for(const button of document.querySelectorAll('[data-view]')){
   button.querySelector('span').textContent=data.counts[button.dataset.view]||0;
   button.setAttribute('aria-pressed',String(button.dataset.view===view));
  }
  $('#home').hidden=!data.owner;
  $('#access').hidden=!data.owner||data.passwordOnly;
  $('#more').hidden=data.rows.length>=(data.counts[view]||0)||limit>=5000;
  $('#sync').textContent='Обновлено в '+new Date().toLocaleTimeString('ru-RU')+' · автоматически каждые 5 секунд';
 }catch(e){
  if(ticket!==version)return;
  $('#sync').textContent=e.message;
  if(e.status===403){accessDenied=true;$('#feed').replaceChildren();last='';$('#more').hidden=$('#access').hidden=$('#home').hidden=true;}
 }
}
document.querySelector('nav').onclick=e=>{
 const b=e.target.closest('[data-view]');if(!b||busy)return;
 view=b.dataset.view;limit=80;$('#error').textContent='';refresh();
};
$('#more').onclick=()=>{limit=Math.min(5000,limit+80);refresh()};
$('#refresh').onclick=refresh;
$('#feed').onclick=async e=>{
 const b=e.target.closest('[data-to]');
 if(!b||busy)return;
 busy=true;++version;$('#feed').inert=true;$('#error').textContent='';
 try{await api('tracks','PATCH',{id:b.dataset.id,from:view,to:b.dataset.to})}
 catch(err){$('#error').textContent=err.message}
 finally{await refresh();busy=false;$('#feed').inert=false}
};
async function staff(){
 const rows=await api('operators');
 $('#staff').replaceChildren(...rows.map(email=>{
  const line=node('div','','staff'),del=node('button','Убрать доступ');
  del.onclick=()=>accessChange('DELETE',email);line.append(node('span',email),del);return line;
 }));
}
async function accessChange(method,email){
 try{await api('operators',method,{email});$('#grant').reset();await staff();$('#error').textContent=''}
 catch(e){$('#error').textContent=e.message}
}
$('#access').ontoggle=()=>{if($('#access').open)staff().catch(e=>$('#error').textContent=e.message)};
$('#grant').onsubmit=e=>{e.preventDefault();accessChange('PUT',e.target.elements.email.value)};
await refresh();
setInterval(()=>{if(!document.hidden&&!busy&&!accessDenied)refresh()},5000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)refresh()});
