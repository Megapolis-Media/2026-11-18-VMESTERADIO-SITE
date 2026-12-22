import {tvEditor} from './media-editor.mjs?v=1';
import {supportDesk} from './support.mjs';
import {raffleDesk} from './raffle.mjs';
import {broadcastFields,broadcastCopy} from '../broadcast-copy.mjs';
import {runnerEditor,reportDetails,submissionsEditor} from './portal.mjs?v=media1';
import {contentEditor} from './editor.mjs?v=media1';
import {BALANCE_FIELDS,balanceFrom} from '../minute-settings.mjs?v=44';
import {mergeCopy} from './copy-edits.mjs';
import {metrikaId} from '../metrika.mjs';
import {checkMetrika, metrikaSnippetLimit, parseMetrikaSnippet} from './metrika-import.mjs';
const moderationOnly=location.pathname.startsWith('/admin/chat');
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={before:'До эфира',live:'В эфире',after:'После эфира',auto:'По расписанию',demo:'Демотрек',stream:'Прямой поток',off:'Выключено'};
const blocks={archive:'Аудиоархив',stars:'Звёздные поздравления',prize:'Розыгрыш',guests:'Программа',chat:'Чат',leaders:'Поздравления руководителей',requests:'Стол заказов',quiz:'Тест',game:'Снежный спуск'};
const pages={overview:'Эфирная',periods:'Периоды сайта',radio:'Радио',texts:'Тексты',materials:'Материалы',tv:'ТВ-блок',appearance:'Оформление',arcade:'Игра · режимы',chat:'Модерация чата',reports:'Статистика',forms:'Заявки и пожелания',raffle:'Розыгрыш ватрушки',support:'Техническая поддержка',metrika:'Яндекс.Метрика'};
const paths={overview:'M3 4h8v7H3z M14 4h7v5h-7z M3 14h8v6H3z M14 12h7v8h-7z',periods:'M3 6h18v15H3z M3 10h18 M7 3v5 M17 3v5',radio:'M2 10v4 M6 7v10 M10 3v18 M14 8v8 M18 5v14 M22 10v4',texts:'M3 5h18 M12 5v15 M8 20h8',appearance:'M3 7h18 M3 17h18 M8 4v6 M16 14v6',chat:'M3 4h18v13H9l-5 4v-4H3z',reports:'M3 3v18h18 M7 17v-5 M12 17V7 M17 17v-8',metrika:'M4 19h16 M5 16l5-6 4 2 6-8'};
paths.support=paths.chat;paths.raffle=paths.reports;paths.forms=paths.chat;paths.arcade=paths.reports;paths.materials=paths.texts;paths.tv=paths.radio;
const icon=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const nav=moderationOnly?['chat']:Object.keys(pages);$('#nav').innerHTML=nav.map((k,i)=>(i===0?'<span class="navtitle">Управление</span>':i===5?'<span class="navtitle">Аудитория</span>':'')+'<a href="#'+k+'" data-page="'+k+'">'+icon(k)+pages[k]+'</a>').join('');
const sections=['before','live','after'],statusNames={pending:'На проверке',published:'Опубликованы',rejected:'Скрыты'};
const mLabels={visitors:'Посетители',visits:'Визиты',listeners:'Слушатели',liveListeners:'Слушатели потока',demoListeners:'Слушатели демотрека',plays:'Запуски радио',listenSeconds:'Время прослушивания',players:'Игроки',rounds:'Начато раундов',finished:'Завершено раундов',wins:'Победы',gameSeconds:'Время в игре, с',messages:'Сообщения чата'};
let data,route,seq=0,catalog,copyDraft,copyBase,editGroup,queue='pending',nextPage,from='',to='',saving=false,reportCache,profile,dirty=false;
const request=async(path,options)=>{const r=await fetch(path,{cache:'no-store',...options,headers:{'Content-Type':'application/json',...options?.headers}});const v=await r.json();if(!r.ok)throw Object.assign(Error(v.error||'Не удалось загрузить данные.'),{status:r.status});return v};
function note(s,error=false){const n=$('#notice');n.className=error?'error':'';n.textContent=s;n.hidden=false;clearTimeout(note.timer);note.timer=setTimeout(()=>n.hidden=true,error?8000:3200)}
const panel=content=>'<section class="panel">'+content+'</section>';
const primary=(label,id)=>'<button type="button" class="primary" id="'+id+'">'+label+'</button>';
const field=(title,html,help='')=>'<label class="field"><span>'+title+'</span>'+html+(help?'<small>'+help+'</small>':'')+'</label>';
const inp=(id,value,type='text',attrs='')=>'<input id="'+id+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'>';
const sel=(id,keys,current,labels=names)=>'<select id="'+id+'">'+keys.map(k=>'<option value="'+k+'" '+(k===current?'selected':'')+'>'+esc(labels[k])+'</option>').join('')+'</select>';
const switcher=(id,label,on,detail='')=>'<label class="switch"><span><b>'+label+'</b><small class="muted">'+detail+'</small></span><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'></label>';
const title=(s,desc)=>'<h1>'+s+'</h1><p class="intro">'+desc+'</p>';
const fmt=n=>Number(n||0).toLocaleString('ru-RU');
const number=(k,v)=>k==='listenSeconds'?Math.floor(v/3600)+' ч '+Math.floor(v%3600/60)+' мин '+v%60+' с':fmt(v);
const metrics=(v,keys)=>'<div class="cards">'+keys.map(k=>'<div class="metric"><span>'+mLabels[k]+'</span><strong>'+number(k,v[k]||0)+'</strong></div>').join('')+'</div>';
const time=v=>new Date(v).toLocaleString('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
const dateInput=v=>new Date(new Date(v).getTime()+10800000).toISOString().slice(0,16);
const today=()=>new Date(Date.now()+10800000).toISOString().slice(0,10);
const periodTabs=(active,id)=>'<div class="tabs">'+sections.map(k=>'<button data-'+id+'="'+k+'" class="'+(k===active?'on':'')+'" aria-pressed="'+(k===active)+'">'+names[k]+'</button>').join('')+'</div>';
async function save(change,message='Изменения опубликованы'){
 if(saving)return false;saving=true;
 try{const settings=structuredClone(data.settings);change(settings);const saved=await request('/api/admin/config',{method:'PUT',body:JSON.stringify({revision:data.revision,settings})});data=saved;note(message);return true}catch(e){note(e.message,true);return false}finally{saving=false}
}
const click=(s,fn)=>{$(s).onclick=async e=>{try{await fn(e)}catch(err){note(err.message,true)}}};
const refresh=()=>draw();
function show(html){$('#page').innerHTML=html}
function getReport(a='',b=''){return request('/api/admin/report?'+new URLSearchParams({from:a,to:b}))}
async function overview(token){
 show(title('Эфирная','Управление праздничным сайтом «Вместе радио».')+'<section class="panel hero"><div class="eyeline"><span class="pill">'+names[data.active]+'</span>'+names[data.settings.mode]+'</div><h2>'+names[data.source]+'</h2><p>Начало '+time(data.settings.start)+' МСК · окончание '+time(data.settings.end)+' МСК</p><div class="actions"><a href="#radio" class="btn primary">Управлять радио</a><a href="#periods" class="btn">Сменить период</a></div></section><div class="row"><h2>Сегодня</h2><a href="#reports">Вся статистика</a></div><div id="today"><p class="empty">Загружаем показатели…</p></div>'+panel('<div class="row"><div><h2>Чат слушателей</h2><p id="waiting" class="muted">Проверяем очередь…</p></div><a class="btn" href="#chat">Открыть модерацию</a></div>'));
 const [r,q]=await Promise.all([getReport(today(),today()),request('/api/admin/chat?status=pending')]);if(seq!==token)return;$('#today').innerHTML=metrics(r.totals,['visitors','listeners','players','rounds']);$('#waiting').textContent='Ожидают решения: '+(q.counts.pending||0)
}
function periods(){
 const s=data.settings,p=profile||data.active;
 show(title(pages.periods,'Расписание действует по московскому времени. Ручной режим сохраняется до возврата к расписанию.')+panel('<h2>Текущий период</h2><p class="muted">На сайте сейчас · '+names[data.active]+'</p><div class="tabs">'+['auto',...sections].map(k=>'<button class="'+(s.mode===k?'on':'')+'" data-mode="'+k+'">'+names[k]+'</button>').join('')+'</div>')+panel('<h2>Расписание трансляции</h2><div class="grid">'+field('Начало, МСК',inp('start',dateInput(s.start),'datetime-local'))+field('Окончание, МСК',inp('end',dateInput(s.end),'datetime-local'))+'</div>'+primary('Сохранить расписание','save-time'))+panel('<h2>Что видят посетители</h2>'+periodTabs(p,'profile')+field('Радио в этом периоде',sel('period-source',Object.keys({demo:1,stream:1,off:1}),s.profiles[p].source))+Object.entries(blocks).map(([k,l])=>switcher('sec-'+k,l,s.profiles[p].visible.includes(k))).join('')+'<div class="save">'+primary('Сохранить период','save-period')+'</div>'));
 document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=async()=>{if(await save(v=>v.mode=b.dataset.mode,'Период переключён')){profile=data.active;periods()}});
 document.querySelectorAll('[data-profile]').forEach(b=>b.onclick=()=>{profile=b.dataset.profile;periods()});
 click('#save-time',async()=>{if(await save(v=>{v.start=$('#start').value+':00+03:00';v.end=$('#end').value+':00+03:00'}))periods()});click('#save-period',async()=>{if(await save(v=>v.profiles[p]={source:$('#period-source').value,visible:Object.keys(blocks).filter(k=>$('#sec-'+k).checked)}))periods()})
}
function radio(){
 const s=data.settings;show(title('Радио','Переключайте источник для слушателей текущего периода.')+panel('<div class="row"><h2>Источник плеера</h2><span class="pill">'+names[data.active]+'</span></div><div class="tabs">'+['demo','stream','off'].map(k=>'<button data-source="'+k+'" class="'+(data.source===k?'on':'')+'">'+names[k]+'</button>').join('')+'</div><p class="help">Когда включён прямой поток, плеер подключается к указанному адресу. Подготовить эфир для другого периода можно в разделе «Периоды сайта».</p>')+panel('<h2>Прямой поток</h2>'+field('Адрес вещания',inp('url',s.stream,'url'))+'<div class="actions">'+primary('Сохранить адрес','save-url')+'<button id="monitor">Прослушать в панели</button></div><div id="monitor-box"></div>'));
 $('#page').insertAdjacentHTML('beforeend',panel('<h2>Надписи плеера и страница после эфира</h2>'+Object.entries(broadcastFields).map(([key,[label]])=>field(label,'<textarea data-caption="'+key+'">'+esc(broadcastCopy(s,key))+'</textarea>')).join('')+primary('Сохранить надписи','save-captions')));
 click('#save-captions',()=>save(v=>{for(const el of document.querySelectorAll('[data-caption]'))v.copy[el.dataset.caption]=el.value.trim()}));
 document.querySelectorAll('[data-source]').forEach(b=>b.onclick=async()=>{if(await save(v=>v.profiles[data.active].source=b.dataset.source,'Источник плеера переключён'))radio()});click('#save-url',async()=>{if(await save(v=>v.stream=$('#url').value.trim()))radio()});click('#monitor',()=>{const box=$('#monitor-box');box.replaceChildren();const a=document.createElement('audio');a.controls=true;a.preload='none';a.src=$('#url').value;const msg=document.createElement('p');msg.className='help';a.onerror=()=>msg.textContent='Нет сигнала или браузер не может открыть поток.';a.onplaying=()=>msg.textContent='В панели слышен прямой поток.';box.append(a,msg);a.play().catch(()=>msg.textContent='Поток пока недоступен. Проверьте сигнал вещания.')})
}
function appearance(){const s=data.settings;
 show(title('Оформление','Управляйте загрузкой сайта и звуком для всех посетителей.')+panel('<h2>Запуск и воспроизведение</h2>'+
 switcher('lite','Лёгкая версия',s.lite,'Статичный первый экран, облегчённая игра и загрузка без фоновых видеороликов.')+switcher('skipIntro','Пропускать заставку',s.skipIntro,'Посетитель сразу попадает на главный экран.')+switcher('animation','Анимации сайта',s.animation,'Движение декора, заставка и анимации игры.')+switcher('sound','Разрешить звук',s.sound,'Радио, поздравления, звуки игры и заставки.')+'<div class="save">'+primary('Сохранить настройки','save-look')+'</div>'));click('#save-look',async()=>{if(await save(v=>['lite','skipIntro','animation','sound'].forEach(k=>v[k]=$('#'+k).checked)))appearance()})}
async function texts(token){catalog??=await request('/copy-catalog.json');if(token!==seq)return;if(!copyDraft||!dirty){copyBase={...data.settings.copy};copyDraft={...copyBase}}const groups=[...new Set(catalog.map(f=>f.group))];editGroup??=groups[0];show(title('Тексты','Выберите блок. Очистите поле, чтобы убрать подпись с сайта.')+panel('<div class="grid">'+field('Блок сайта','<select id="group">'+groups.map(g=>'<option '+(editGroup===g?'selected':'')+'>'+esc(g)+'</option>').join('')+'</select>')+field('Найти текст',inp('search','','search','placeholder="Слово или фраза"'))+'</div><div class="row"><span class="muted" id="count"></span>'+primary('Опубликовать тексты','save-copy')+'</div><div id="fields"></div>'));
 const list=()=>{const query=$('#search').value.trim().toLowerCase();const visible=catalog.filter(f=>(query||f.group===editGroup)&&(!query||[f.label,f.value,copyDraft[f.key]].join(' ').toLowerCase().includes(query)));$('#count').textContent='Полей: '+visible.length;$('#fields').innerHTML=visible.map(f=>'<div class="editrow" data-key="'+esc(f.key)+'">'+field(esc((query?f.group+' · ':'')+f.label),'<textarea rows="'+(f.value.length>160?4:2)+'">'+esc(copyDraft[f.key]??f.value)+'</textarea>')+'<div class="actions"><button data-act="clear">Убрать</button><button data-act="reset">Вернуть исходный текст</button></div></div>').join('')};
 $('#group').onchange=e=>{editGroup=e.target.value;list()};$('#search').oninput=list;$('#fields').oninput=e=>{if(!e.target.matches('textarea'))return;const k=e.target.closest('[data-key]').dataset.key,f=catalog.find(x=>x.key===k);if(e.target.value===f.value)delete copyDraft[k];else copyDraft[k]=e.target.value;dirty=true};
 $('#fields').onclick=e=>{const b=e.target.closest('button[data-act]');if(!b)return;const row=b.closest('[data-key]'),k=row.dataset.key,t=row.querySelector('textarea');t.value=b.dataset.act==='clear'?'':catalog.find(x=>x.key===k).value;t.dispatchEvent(new Event('input',{bubbles:true}))};click('#save-copy',async()=>{if(await save(v=>v.copy=mergeCopy(copyBase,copyDraft,v.copy))){dirty=false;copyBase={...data.settings.copy};copyDraft={...copyBase}}});list()
}
function metrika(){
 const s=data.settings;
 const goals={radio_play:'Запуск радио',descent_start:'Старт спуска',descent_finish:'Финиш спуска',hunt_start:'Старт платформера',hunt_finish:'Финиш платформера',grill_start:'Начало смены',grill_finish:'Финал смены',quiz_start:'Начало теста',quiz_finish:'Результат теста',chat_submit:'Отправка сообщения'};
 show(title(pages.metrika,'Счётчик для публичного сайта. Встроенная статистика работает отдельно.')+
  panel('<h2>Счётчик сайта</h2><form id="metrika-form" novalidate>'+
   field('Номер счётчика',inp('counter',s.counter,'text','inputmode="numeric" autocomplete="off" aria-describedby="counter-status"'))+
   '<p id="counter-status" class="help" role="status" hidden></p>'+
   switcher('counter-enabled','Яндекс.Метрика включена',s.counterEnabled,'Собирать визиты и события публичного сайта.')+
   switcher('counter-webvisor','Вебвизор',s.counterWebvisor,'Записывать взаимодействия посетителей с публичной страницей.')+
   field('Импорт TXT-сниппета','<input id="counter-file" type="file" accept=".txt,text/plain" aria-describedby="counter-import-status">','Загрузите стандартный код из Яндекс.Метрики. Изменения вступят в силу после сохранения.')+
   '<p id="counter-import-status" class="help" role="status" hidden></p><div class="actions">'+
   '<button class="primary" type="submit">Сохранить настройки</button><button type="button" id="check-counter">Проверить подключение</button>'+
   '<a id="metrika-cabinet" class="btn" target="_blank" rel="noopener">Открыть кабинет</a></div>'+
   '<p id="counter-check-status" class="help" role="status" hidden></p></form>')+
  panel('<h2>Цели для отчётов</h2><p class="help">В Метрике выберите тип «JavaScript-событие» и укажите идентификатор цели.</p><div class="tablebox"><table><tbody>'+
   Object.entries(goals).map(([key,label])=>'<tr><td>'+label+'</td><td><code>'+key+'</code></td></tr>').join('')+
   '</tbody></table></div>'));
 const form=$('#metrika-form'),counter=$('#counter'),enabled=$('#counter-enabled'),webvisor=$('#counter-webvisor');
 const file=$('#counter-file'),link=$('#metrika-cabinet'),check=$('#check-counter');
 const counterStatus=$('#counter-status'),importStatus=$('#counter-import-status'),checkStatus=$('#counter-check-status');
 function status(node,message,error=false){
  node.textContent=message;
  node.hidden=!message;
  node.classList.toggle('metrika-error',error);
 }
 function updateLink(){
  const id=counter.value.trim();
  link.href='https://metrika.yandex.ru/'+(metrikaId.test(id)?'dashboard?id='+id:'');
 }
 function validateCounter(required){
  const id=counter.value.trim();
  const message=!id&&required?'Укажите номер счётчика.':id&&!metrikaId.test(id)?'Введите от 1 до 12 цифр. Номер должен начинаться с ненулевой цифры.':'';
  counter.setAttribute('aria-invalid',String(Boolean(message)));
  status(counterStatus,message,true);
  return !message;
 }
 let edits=0;
 function changed(){
  edits++;
  updateLink();
  status(checkStatus,'');
 }
 updateLink();
 counter.oninput=()=>{changed();status(importStatus,'');if(counter.getAttribute('aria-invalid')==='true')validateCounter(enabled.checked);};
 counter.onblur=()=>validateCounter(enabled.checked);
 enabled.onchange=()=>{changed();validateCounter(enabled.checked);};
 webvisor.onchange=()=>{changed();status(importStatus,'');};
 file.onchange=async()=>{
  const selected=file.files[0];
  if(!selected)return;
  const version=++edits;
  try{
   if(selected.size>metrikaSnippetLimit)throw Error('Размер TXT-файла должен быть до 64 КБ.');
   const imported=parseMetrikaSnippet(await selected.text());
   if(version!==edits)return;
   counter.value=imported.id;
   if(imported.webvisor!==undefined)webvisor.checked=imported.webvisor;
   changed();
   validateCounter(enabled.checked);
   file.removeAttribute('aria-invalid');
   const flag=imported.webvisor===undefined?'в коде не задан, значение в форме сохранено':imported.webvisor?'включён':'выключен';
   status(importStatus,'Найден счётчик '+imported.id+'. Вебвизор '+flag+'. Проверьте и сохраните настройки.');
  }catch(error){
   if(version!==edits)return;
   file.setAttribute('aria-invalid','true');
   status(importStatus,error.message||'Не удалось прочитать TXT-файл.',true);
  }
 };
 check.onclick=async()=>{
  if(!validateCounter(true)){counter.focus();return;}
  const id=counter.value.trim(),version=edits;
  check.disabled=true;
  status(checkStatus,'Проверяем счётчик '+id+'…');
  const result=await checkMetrika(id,()=>{
   if(version===edits)status(checkStatus,'Скрипт загружен. Ждём инициализацию счётчика '+id+'…');
  });
  check.disabled=false;
  if(version!==edits)return;
  const results={
   ready:'Скрипт загружен, счётчик '+id+' инициализирован в тестовом режиме. Поступление визитов проверяйте в кабинете.',
   'network-error':'Счётчик '+id+'. Скрипт Яндекса не загрузился. Проверьте сеть и блокировщик.',
   'load-timeout':'Счётчик '+id+'. Истекло время ожидания загрузки скрипта.',
   'init-timeout':'Счётчик '+id+'. Скрипт загружен, но Яндекс не подтвердил инициализацию в тестовом режиме.',
  };
  status(checkStatus,results[result],result!=='ready');
 };
 form.onsubmit=async event=>{
  event.preventDefault();
  if(!validateCounter(enabled.checked)){counter.focus();return;}
  const controls=[counter,enabled,webvisor,file,form.querySelector('[type="submit"]')];
  controls.forEach(control=>control.disabled=true);
  try{
   if(await save(settings=>{
    settings.counter=counter.value.trim();
    settings.counterEnabled=enabled.checked;
    settings.counterWebvisor=webvisor.checked;
   },'Настройки Яндекс.Метрики сохранены')&&form.isConnected)metrika();
  }finally{controls.forEach(control=>control.disabled=false);}
 };
}
async function chat(token){
 let replyTo='';const s=data.settings,manageStaff=!moderationOnly&&!data.passwordOnly;show(title('Модерация чата','Здесь можно проверить сообщения, опубликовать приветы и снять их с сайта.')+(moderationOnly?panel('<p>Приём сообщений · '+(s.chatOpen?'открыт':'закрыт')+' · '+(s.moderated?'с премодерацией':'сразу на сайте')+'</p>'):panel('<p><a href="/admin/chat/">Открыть отдельную панель модератора</a></p>'+switcher('chatOpen','Приём сообщений',s.chatOpen)+switcher('moderated','Премодерация',s.moderated,'Сообщения появляются на сайте после решения модератора.')+primary('Сохранить режим чата','save-chat')))+panel('<h2>Редакция на связи</h2><p class="help">Сообщение появится от имени «Редакция · Вместе радио» на сайте и на экранах игры.</p><p id="reply-target"></p><textarea id="editorial-body" maxlength="1000" rows="3" placeholder="Напишите слушателям"></textarea><div class="actions"><button class="primary" id="send-editorial">Опубликовать от редакции</button><button id="cancel-reply">Сбросить ответ</button></div>')+panel('<h2>Сообщения</h2><div id="queues" class="tabs"></div><div id="messages">Загрузка…</div><div id="more"></div><details><summary>Очистка чата</summary><p>Все сообщения будут перемещены в «Скрыты». Их можно опубликовать снова.</p><button id="clear-chat">Скрыть все сообщения</button></details>')+(!manageStaff?'':panel('<h2>Модераторы</h2><p class="help">Дайте сотруднику доступ к закрытому сайту как посетителю и добавьте почту его аккаунта здесь. Он сможет работать с сообщениями через отдельную панель модератора.</p>'+field('Почта сотрудника',inp('moderator-email','','email'))+primary('Добавить модератора','add-mod')+'<div id="staff"></div>')));
 click('#send-editorial',async()=>{await request('/api/admin/chat',{method:'POST',body:JSON.stringify({id:crypto.randomUUID(),body:$('#editorial-body').value,replyTo})});$('#editorial-body').value='';replyTo='';$('#reply-target').textContent='';note('Сообщение редакции опубликовано');queue='published';await items()});click('#cancel-reply',()=>{replyTo='';$('#reply-target').textContent=''});click('#clear-chat',async()=>{await request('/api/admin/chat',{method:'DELETE',body:JSON.stringify({all:true})});note('Сообщения скрыты, архив сохранён');await items()});
 if(manageStaff){
 const staff=async()=>{const list=await request('/api/admin/moderators');if(seq!==token)return;$('#staff').innerHTML=list.map(email=>'<div class="switch"><span>'+esc(email)+'</span><button data-staff="'+esc(email)+'">Убрать доступ</button></div>').join('')};
 click('#add-mod',async()=>{await request('/api/admin/moderators',{method:'PUT',body:JSON.stringify({email:$('#moderator-email').value})});$('#moderator-email').value='';await staff();note('Доступ к модерации добавлен')});
 $('#staff').onclick=async e=>{const b=e.target.closest('[data-staff]');if(!b)return;try{await request('/api/admin/moderators',{method:'DELETE',body:JSON.stringify({email:b.dataset.staff})});await staff()}catch(e){note(e.message,true)}};
 await staff();if(seq!==token)return}
 if(!moderationOnly)click('#save-chat',async()=>{if(await save(v=>{v.chatOpen=$('#chatOpen').checked;v.moderated=$('#moderated').checked}))await refresh()});
 async function items(append=false){const selected=queue;const res=await request('/api/admin/chat?'+new URLSearchParams({status:selected,...(append?{before:nextPage}:{})}));if(token!==seq||selected!==queue)return;
 $('#queues').innerHTML=Object.entries(statusNames).map(([k,l])=>'<button data-q="'+k+'" class="'+(k===queue?'on':'')+'">'+l+' · '+(res.counts[k]||0)+'</button>').join('');
 const html=res.items.map(m=>'<article class="entry" data-mid="'+esc(m.id)+'"><div class="row"><b>'+esc(m.author)+'</b><span class="muted">'+esc(time(m.created*1000))+' МСК</span></div><p>'+esc(m.body)+'</p>'+(m.image?'<img class="moderation-image" src="'+esc(m.image)+'" alt="Приложенное изображение">':'')+'<div class="actions"><button data-reply="'+esc(m.id)+'">Ответить</button>'+(queue!=='published'?'<button class="primary" data-decision="published">Опубликовать</button>':'')+(queue!=='rejected'?'<button data-decision="rejected">'+(queue==='published'?'Снять с сайта':'Отклонить')+'</button>':'')+'</div></article>').join('');
 if(append)$('#messages').insertAdjacentHTML('beforeend',html);else $('#messages').innerHTML=html||'<p class="empty">Пока нет сообщений в этой очереди.</p>';nextPage=res.next;$('#more').innerHTML=nextPage?'<button id="more-chat">Показать ещё</button>':'';if(nextPage)click('#more-chat',()=>items(true))}
 $('#queues').onclick=e=>{const b=e.target.closest('[data-q]');if(b){queue=b.dataset.q;items().catch(e=>note(e.message,true))}};
 $('#messages').onclick=async e=>{const reply=e.target.closest('[data-reply]');if(reply){replyTo=reply.dataset.reply;$('#reply-target').textContent='Ответ: '+reply.closest('.entry').querySelector('b').textContent;$('#editorial-body').focus();return}const b=e.target.closest('[data-decision]');if(!b)return;b.disabled=true;try{await request('/api/admin/chat',{method:'PATCH',body:JSON.stringify({id:b.closest('[data-mid]').dataset.mid,from:queue,status:b.dataset.decision})});note('Решение сохранено');await items()}catch(e){b.disabled=false;note(e.message,true)}};
 await items();const polling=setInterval(()=>{if(seq!==token)return clearInterval(polling);if(!document.hidden&&!document.querySelector('#messages :focus')&&$('#messages').children.length<=50)items().catch(()=>{})},6000)
}
const colors=['#1c654c','#d26016','#375aa0'];
function chart(days){
 if(!days.length)return '<p class="empty">За этот период пока нет событий.</p>';
 const keys=['visitors','listeners','players'],max=Math.max(1,...days.flatMap(d=>keys.map(k=>d[k]))),w=760,h=155,l=42,r=740,t=12,b=125;
 const x=i=>days.length===1?(r+l)/2:l+(r-l)*i/(days.length-1),y=v=>b-(b-t)*v/max;
 let svg=[0,.5,1].map(f=>'<path d="M'+l+' '+y(f*max)+' H'+r+'" stroke="#d8e4db"/><text x="2" y="'+(y(f*max)+3)+'" fill="#4c6857" font-size="12">'+fmt(Math.round(f*max))+'</text>').join('');
 keys.forEach((k,j)=>{svg+='<polyline fill="none" stroke="'+colors[j]+'" stroke-width="3" points="'+days.map((d,i)=>x(i)+','+y(d[k])).join(' ')+'"/>';if(days.length===1)svg+='<circle cx="'+x(0)+'" cy="'+y(days[0][k])+'" r="'+(5-j)+'" fill="'+colors[j]+'"/>'});
 return '<svg class="chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Динамика посетителей, слушателей и игроков по дням">'+svg+'<text x="'+l+'" y="150" fill="#466353">'+esc(days[0].day)+'</text><text x="'+r+'" text-anchor="end" y="150" fill="#466353">'+esc(days.at(-1).day)+'</text></svg><div class="legend">'+keys.map((k,i)=>'<span><b style="background:'+colors[i]+'"></b>'+mLabels[k]+'</span>').join('')+'</div>'
}
async function reports(token){show(title('Статистика','События сайта по московскому времени. Выберите период для дашборда и всех выгрузок.')+panel('<div class="filter">'+field('С даты',inp('from',from,'date'))+field('По дату',inp('to',to,'date'))+primary('Применить','dates')+'<button id="all">Весь период</button></div>')+'<div id="results">Загрузка…</div>');
 click('#dates',()=>{from=$('#from').value;to=$('#to').value;return refresh()});click('#all',()=>{from=to='';return refresh()});const report=await getReport(from,to);if(token!==seq)return;reportCache=report;
 const gameNames={descent:'Большой спуск',hunt:'Съедобный маршрут',grill:'60 секунд до Нового года!',quiz:'Новогодний тест'};const row=(arr,th=false)=>'<tr>'+arr.map(x=>th?'<th>'+esc(x)+'</th>':'<td>'+esc(x)+'</td>').join('')+'</tr>';
 $('#results').innerHTML=metrics(report.totals,['visitors','listeners','players','rounds'])+panel('<h2>Аудитория по дням</h2>'+chart(report.days))+panel('<h2>Итоги периода</h2><div class="tablebox"><table><tbody>'+Object.entries(mLabels).map(([k,v])=>row([v,number(k,report.totals[k])])).join('')+'</tbody></table></div>')+panel('<h2>Новогодний тест и архив игр</h2><div class="tablebox"><table>'+row(['Игра','Игроки','Начато','Завершено','Победы'],true)+['descent','hunt','grill','quiz'].filter(k=>k==='quiz'||report.games.some(g=>g.game===k&&g.rounds>0)).map(k=>{const g=report.games.find(x=>x.game===k)||{};return row([gameNames[k],g.players||0,g.rounds||0,g.finished||0,k!=='quiz'?g.wins||0:'—'])}).join('')+'</table></div>')+reportDetails(report)+panel('<h2>Выгрузить отчёт</h2><div class="actions"><button data-export="xlsx" class="primary">Excel · XLSX</button><button data-export="pptx">Презентация · PPTX</button><button data-export="csv">Таблица · CSV</button></div><p class="help">Уникальные посетители, слушатели и игроки считаются по браузерам за весь выбранный период. Визит начинается после 30 минут бездействия. Прослушивание учитывается при воспроизведении в плеере сайта.</p>');
 document.querySelectorAll('[data-export]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{const m=await import('./reports.mjs?v=78');await m.exportReport(b.dataset.export,reportCache);note('Отчёт подготовлен')}catch{note('Не удалось подготовить файл. Повторите попытку.',true)}finally{b.disabled=false}})
}
async function draw(){const token=++seq;route=moderationOnly?'chat':location.hash.slice(1);if(!pages[route])route='overview';$('#breadcrumb').textContent='Вместе радио / '+pages[route];document.querySelectorAll('[data-page]').forEach(a=>a.setAttribute('aria-current',a.dataset.page===route?'page':'false'));try{const cfg=moderationOnly?await request('/api/admin/chat-access').then(v=>{return {settings:v}}):await request('/api/admin/config');if(seq!==token)return;data=cfg;$('#access').textContent='Управление';await ({overview,periods,radio,texts,materials,tv,appearance,arcade,chat,reports,forms,raffle,support,metrika})[route](token)}catch(e){if(token!==seq)return;show(title(e.status===403?'Вход в панель':'Не удалось загрузить раздел',esc(e.message))+panel(e.status===403?'<a class="btn primary" target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent(location.pathname)+'">Войти через ChatGPT</a>':'<button id="retry">Повторить</button>'));if($('#retry'))click('#retry',draw)}}
addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
addEventListener('hashchange',draw);draw();


function arcade(){runnerEditor({data,show,save,note})}

function materials(){contentEditor({settings:data.settings,save,show,note})}

function tv(){tvEditor({settings:data.settings,save,show,note})}

function forms(){return submissionsEditor({data,show,save,note,request})}

function raffle(){return raffleDesk({show,request,note,esc})}

function support(token){return supportDesk({show,request,note,esc,current:()=>seq===token})}
