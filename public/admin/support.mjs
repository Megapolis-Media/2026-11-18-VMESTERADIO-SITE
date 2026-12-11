const stages={new:'Новая',working:'В работе',closed:'Закрыта'};
const delivery={local:'Только в кабинете',queued:'В очереди',sending:'Передаётся',sent:'Передана',failed:'Ошибка передачи'};
export async function supportDesk({show,request,note,esc,current}){
 const api='/api/admin/support';
 let limit=1;
 async function render(){
  let next='',items=[],state;
  for(let page=0;page<limit;page++){
   state=await request(api+(next?'?before='+next:''));
   items.push(...state.items);next=state.next;if(!next)break;
  }
  if(!current())return;
  const rows=items.map(t=>`<article class="panel" data-ticket="${t.number}">
   <div class="row"><h2>№${t.number} · ${t.category==='technical'?'Технический вопрос':'Вопрос продюсеру'}</h2><span>${new Date(t.created*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})} МСК</span></div>
   <b>${esc(t.name)}</b> · <span>${esc(t.contact)}</span><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(t.problem)}</p>
   <div class="actions"><label>Статус <select data-status data-from="${t.status}">${Object.entries(stages).map(([v,n])=>`<option value="${v}" ${v===t.status?'selected':''}>${n}</option>`).join('')}</select></label>
   <span>${delivery[t.delivery]}${t.last_error?' · '+esc(t.last_error):''}</span>
   ${state.ready&&['local','failed'].includes(t.delivery)?'<button data-forward>Передать в Мегаполис Медиа</button>':''}</div></article>`).join('');
  show(`<h1>Техническая поддержка</h1><section class="panel"><h2>Передача в Мегаполис Медиа</h2>
   <p>${state.ready?'Можно передавать локальные заявки вручную или автоматически.':'Для передачи локальных заявок задайте SUPPORT_FORWARD_URL и SUPPORT_FORWARD_TOKEN на сервере.'} Переписка из виджета доступна в кабинете Megapolis Support.</p>
   <label><input type="checkbox" id="support-auto" ${state.automatic?'checked':''} ${!state.ready&&!state.automatic?'disabled':''}> Автоматически передавать новые обращения</label></section>
   <div class="row"><h2>Заявки</h2><button id="support-refresh">Обновить</button></div>${rows||'<p class="empty">Обращений пока нет.</p>'}
   ${next?'<button id="support-more">Показать ещё</button>':''}`);
  const root=document.querySelector('#page');
  async function act(control,payload){
   control.disabled=true;
   try{if(payload)await request(api,{method:'PATCH',body:JSON.stringify(payload)});await render()}
   catch(e){if(current()){note(e.message,true);control.disabled=false;if(control.matches('select'))control.value=control.dataset.from;if(control.id==='support-auto')control.checked=!control.checked}}
  }
  root.querySelector('#support-auto').onchange=e=>act(e.target,{automatic:e.target.checked});
  root.querySelector('#support-refresh').onclick=e=>act(e.target);
  const more=root.querySelector('#support-more');if(more)more.onclick=e=>{limit++;act(e.target)};
  for(const entry of root.querySelectorAll('[data-ticket]')){
   const number=Number(entry.dataset.ticket);
   entry.querySelector('select').onchange=e=>act(e.target,{number,from:e.target.dataset.from,status:e.target.value});
   const forward=entry.querySelector('[data-forward]');if(forward)forward.onclick=()=>act(forward,{number,forward:true});
  }
 }
 await render();
}
