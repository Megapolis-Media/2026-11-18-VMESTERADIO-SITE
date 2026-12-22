import {uploadEditorFile} from './media-editor.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function contentEditor({settings,save,show,note}){
 const draft=structuredClone(settings.editor);let group='guests',uploading=false;
 draft.archive??=[];
 const names={archive:'Аудиоархив',guests:'Программа',leaders:'Руководители',documents:'Документы',footer:'Нижний текст'};
 const input=(key,label,value='',type='text')=>`<label class="field"><span>${label}</span><input data-field="${key}" type="${type}" value="${esc(value)}"></label>`;
 const file=(key,label,value,accept)=>input(key,label,value,'text')+`<label class="field"><span>${key==='audio'?'Загрузить MP3 или M4A':'Загрузить файл · до 20 МБ'}</span><input type="file" data-upload="${key}" accept="${accept}"></label>`;
 function render(){
 show('<h1>Материалы сайта</h1><p class="intro">Добавляйте карточки и файлы, затем сохраняйте изменения. Видимость блоков — в разделе «Периоды сайта».</p><div class="tabs">'+Object.entries(names).map(([k,v])=>`<button data-group="${k}" class="${group===k?'on':''}">${v}</button>`).join('')+'</div><section class="panel" id="editor-fields"></section><button class="primary" id="save-materials">Сохранить материалы</button>');
 const box=document.querySelector('#editor-fields');
 if(group==='documents')box.innerHTML='<h2>Юридические документы</h2><p>Для замены документа загрузите PDF или укажите ссылку.</p>'+Object.entries({rules:'Правила розыгрыша',consent:'Согласие на обработку данных',policy:'Политика обработки данных'}).map(([k,l])=>`<div data-doc="${k}">${file(k,l,draft.documents[k],'.pdf')}</div>`).join('');
 else if(group==='archive')box.innerHTML='<h2>Записи эфира</h2><p>Добавьте записи, затем включите «Аудиоархив» в нужном периоде сайта.</p>'+draft.archive.map((r,i)=>`<article class="panel" data-card="${i}">${input('name','Название записи',r.name)}${file('audio','Аудиофайл',r.audio,'.mp3,.m4a')}<button data-remove="${i}">Удалить запись</button></article>`).join('')+'<button id="add-card">Добавить запись</button>';
 else if(group==='footer')box.innerHTML=`<label class="switch"><span>Показывать нижний текст</span><input id="footer-visible" type="checkbox" ${draft.footerVisible?'checked':''}></label><label class="field"><span>Текст</span><textarea id="footer-text" rows="12">${esc(draft.footerText)}</textarea></label>`;
 else box.innerHTML=draft[group].map((p,i)=>`<article class="panel" data-card="${i}"><h2>Карточка ${i+1}</h2><div class="grid">${input('name','ФИО / имя',p.name)}${input('role','Должность',p.role)}${group==='guests'?input('time','Время',p.time)+input('topic','Тема выступления',p.topic):''}${file('photo','Фото · ссылка',p.photo,'.jpg,.jpeg,.png,.webp')}${group!=='guests'?file('audio','Аудио · ссылка',p.audio,'.mp3,.m4a'):''}</div><div class="actions"><button data-up="${i}" ${i===0?'disabled':''}>Выше</button><button data-remove="${i}">Удалить карточку</button></div></article>`).join('')+'<button id="add-card">Добавить карточку</button>';
 document.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>{if(uploading)return;group=b.dataset.group;render()});
 box.oninput=e=>{const t=e.target;if(t.id==='footer-text')draft.footerText=t.value;else if(t.id==='footer-visible')draft.footerVisible=t.checked;else if(t.dataset.field){const c=t.closest('[data-card]');if(c)draft[group][+c.dataset.card][t.dataset.field]=t.value;else draft.documents[t.dataset.field]=t.value}};
 box.onclick=e=>{if(uploading)return;const b=e.target.closest('button');if(!b)return;if(b.id==='add-card'){if(draft[group].length>=50)return;draft[group].push({name:'',role:'',photo:'',...(group==='guests'?{time:'',topic:''}:{audio:''})})}else if(b.dataset.remove!==undefined)draft[group].splice(+b.dataset.remove,1);else if(b.dataset.up!==undefined){const i=+b.dataset.up;[draft[group][i-1],draft[group][i]]=[draft[group][i],draft[group][i-1]]}else return;render()};
 box.onchange=async e=>{
 const t=e.target,field=t.dataset.upload;if(!field||!t.files[0]||uploading)return;
 const f=t.files[0];
 if(field!=='audio'&&f.size>20*1024*1024){note('Максимальный размер файла — 20 МБ.',true);t.value='';return}
 const saveButton=document.querySelector('#save-materials'),card=t.closest('[data-card]');
 uploading=true;t.disabled=true;saveButton.disabled=true;
 try{
  let shown=-10;
  const url=await uploadEditorFile(f,{onProgress:p=>{if(p>=shown+10||p===100){note(p===100?'Файл отправлен. Сервер обрабатывает его…':'Загрузка: '+p+'%');shown=p}}});
  if(card)draft[group][+card.dataset.card][field]=url;else draft.documents[field]=url;
  note('Файл загружен. Сохраните материалы, чтобы показать его на сайте.');
  uploading=false;if(box.isConnected)render();
 }catch(err){note(err.message,true)}
 finally{uploading=false;t.disabled=false;t.value='';saveButton.disabled=false}
 };
 document.querySelector('#save-materials').onclick=async()=>{if(await save(s=>s.editor=structuredClone(draft)))note('Материалы опубликованы')};
 }render();
}
