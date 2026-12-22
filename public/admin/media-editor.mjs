import {TV_COVER,TV_DEFAULTS,TV_POSITIONS} from '../media-settings.mjs';

const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const extensions={mp3:'audio/mpeg',m4a:'audio/mp4',jpeg:'image/jpeg',jpg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf',mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm'};
export function uploadEditorFile(file,{onProgress=()=>{}}={}){
 return new Promise((resolve,reject)=>{
  const req=new XMLHttpRequest();
  req.open('POST','/api/admin/media');
  const ext=file.name.split('.').at(-1)?.toLowerCase();
  req.setRequestHeader('Content-Type',extensions[ext]||file.type||'application/octet-stream');
  req.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.round(e.loaded/e.total*100))};
  req.onerror=()=>reject(Error('Загрузка прервалась. Проверьте соединение и попробуйте ещё раз.'));
  req.onabort=()=>reject(Error('Загрузка отменена.'));
  req.onload=()=>{
   let data;try{data=JSON.parse(req.responseText)}catch{}
   if(req.status===201&&data?.url)resolve(data.url);
   else reject(Error(data?.error||(req.status===413?'Сервер отклонил размер файла. Проверьте настройки загрузки.':'Не удалось загрузить файл.')));
  };
  req.send(file);
 });
}

export function tvEditor({settings,save,show,note}){
 const draft={...TV_DEFAULTS,...settings.tv};
 let busy=false;
 show(`<h1>ТВ-блок</h1><p class="intro">Отчётное видео на главной. Когда начнётся показ ролика, радио или запись остановятся.</p>
  <section class="panel" id="tv-editor">
   <label class="switch"><span><b>Показывать блок на сайте</b><small class="muted">Настройка действует во всех периодах</small></span><input id="tv-enabled" type="checkbox" ${draft.enabled?'checked':''}></label>
   <div class="grid">
    <label class="field"><span>Название блока</span><input id="tv-title" maxlength="120" type="text" value="${escape(draft.title)}" required></label>
    <label class="field"><span>Позиция на странице</span><select id="tv-position">${Object.entries(TV_POSITIONS).map(([v,label])=>`<option value="${v}" ${draft.before===v?'selected':''}>${label}</option>`).join('')}</select></label>
   </div>
   <h2>Отчётный ролик</h2>
   <label class="field"><span>Загрузить видео (MP4, MOV, WebM)</span><input type="file" id="tv-upload" accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"></label>
   <p class="muted" id="tv-video-label"></p>
   <details><summary>Прямая ссылка на видео</summary><label class="field"><span>URL видеофайла</span><input type="text" id="tv-url" inputmode="url" maxlength="2000" value="${escape(draft.video)}" placeholder="https://…/report.mp4"></label></details>
   <button id="tv-clear-video" type="button">Убрать ролик из блока</button>
   <h2>Обложка</h2>
   <img id="tv-cover-preview" alt="Предпросмотр обложки ТВ-блока" width="640" height="360" style="display:block;width:min(100%,640px);height:auto;max-height:360px;object-fit:contain;object-position:left;border-radius:12px">
   <label class="field"><span>Загрузить новую обложку (JPG, PNG, WebP · до 20 МБ)</span><input type="file" id="tv-cover-upload" accept=".jpeg,.jpg,.png,.webp"></label>
   <details><summary>Прямая ссылка на обложку</summary><label class="field"><span>URL изображения</span><input type="text" id="tv-cover-url" inputmode="url" maxlength="2000" value="${escape(draft.cover)}" placeholder="https://…/cover.webp"></label></details>
   <button id="tv-reset-cover" type="button">Вернуть стандартную обложку</button>
   <p class="muted" id="tv-file-status" role="status"></p>
  </section>
  <button type="button" class="primary" id="tv-save">Сохранить ТВ-блок</button>`);
 const $=id=>document.getElementById(id);
 const root=$('tv-editor'),saveButton=$('tv-save');
 function refresh(){
  if(!root.isConnected)return;
  $('tv-video-label').textContent=draft.video?'Видео добавлено. Сохраните изменения для публикации.':'Видео не добавлено.';
  $('tv-clear-video').disabled=busy||!draft.video;
  $('tv-cover-preview').src=draft.cover||TV_COVER;
  $('tv-reset-cover').disabled=busy||!draft.cover;
 }
 function upload(input,key){
  input.onchange=async()=>{
   const file=input.files[0];if(!file||busy)return;
   if(key==='cover'&&file.size>20*1024*1024){note('Обложка больше 20 МБ.',true);input.value='';return}
   busy=true;saveButton.disabled=true;input.disabled=true;refresh();
   const status=$('tv-file-status');status.textContent='Загружаем файл…';
   try{
    draft[key]=await uploadEditorFile(file,{onProgress:p=>status.textContent=p===100?'Файл отправлен. Сервер обрабатывает его…':`Загрузка: ${p}%`});
    if(root.isConnected){$(key==='cover'?'tv-cover-url':'tv-url').value=draft[key];status.textContent='Файл готов. Сохраните ТВ-блок.'}
   }catch(error){status.textContent=error.message}
   finally{busy=false;saveButton.disabled=false;input.disabled=false;input.value='';refresh()}
  };
 }
 upload($('tv-upload'),'video');upload($('tv-cover-upload'),'cover');
 $('tv-url').oninput=e=>{draft.video=e.target.value.trim();refresh()};
 $('tv-cover-url').onchange=e=>{draft.cover=e.target.value.trim();refresh()};
 $('tv-clear-video').onclick=()=>{draft.video='';$('tv-url').value='';refresh()};
 $('tv-reset-cover').onclick=()=>{draft.cover='';$('tv-cover-url').value='';refresh()};
 saveButton.onclick=async()=>{
  draft.enabled=$('tv-enabled').checked;
  draft.title=$('tv-title').value.trim();
  draft.before=$('tv-position').value;
  draft.cover=$('tv-cover-url').value.trim();
  if(!draft.title){note('Укажите название блока.',true);$('tv-title').focus();return}
  if(await save(s=>{s.tv={...draft}},'ТВ-блок сохранён')){if(root.isConnected)$('tv-file-status').textContent='Настройки сохранены.'}
 };
 refresh();
}
