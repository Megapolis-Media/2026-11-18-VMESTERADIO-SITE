const columns={firstName:'Имя',lastName:'Фамилия',phone:'Телефон',division:'Подразделение',city:'Город',created:'Регистрация, МСК',status:'Статус',round:'Раунд',drawn:'Выигрыш, МСК'};
const date=n=>new Date(n*1000).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'});
const value=(row,key)=>['created','drawn'].includes(key)?(row[key]?date(row[key]):''):key==='status'?({new:'Новая',done:'Обработана',archived:'Архив'}[row.status]||row.status):row[key]??'';
export async function downloadRoster(rows,kind,format){
 const keys=Object.keys(columns);
 const records=rows.map(row=>Object.fromEntries(keys.map(k=>[columns[k],value(row,k)])));
 const csv=v=>'"'+String(v).replace(/^(?=[\s]*[=+@-])/,"'").replaceAll('"','""')+'"';
 const body=format==='json'?JSON.stringify(records,null,2):'\ufeff'+[keys.map(k=>columns[k]),...records.map(Object.values)].map(r=>r.map(csv).join(';')).join('\r\n');
 const blob=format==='xlsx'?await (await import('./reports.mjs')).workbookSheets([{name:kind,title:'Ватрушка · '+kind,subtitle:'Время по Москве',headers:Object.values(columns),rows:records.map(Object.values),widths:keys.map(()=>24)}]):new Blob([body],{type:format==='json'?'application/json':'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=url;a.download='Ватрушка-'+kind+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export async function raffleDesk({show,request,note,esc}){
 const api='/api/admin/raffle';
 show('<h1>Розыгрыш ватрушки</h1><div id="raffle-desk"><section class="panel"><p>Загружаем регистрации…</p></section></div>');
 const host=document.querySelector('#raffle-desk');
 let snapshot,query='',limit=50,busy=false,attempt=null,highlight=0;
 const winners=()=>snapshot.entries.filter(r=>r.round).sort((a,b)=>b.round-a.round);
 const table=(rows,keys)=>'<div class="tablebox"><table><thead><tr>'+keys.map(k=>'<th>'+columns[k]+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+keys.map(k=>'<td>'+esc(value(r,k))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 const exports=type=>['xlsx','csv','json'].map(f=>'<button data-export="'+type+'" data-format="'+f+'">'+f.toUpperCase()+'</button>').join(' ');
 function registrations(){
  const rows=snapshot.entries.filter(r=>['firstName','lastName','phone','city','division'].map(k=>r[k]).join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  host.querySelector('#registrations').innerHTML=rows.length?table(rows.slice(0,limit),['firstName','lastName','phone','city','division','created','status']):'<p>Совпадений нет.</p>';
  host.querySelector('#more-registrations').hidden=rows.length<=limit;
 }
 function render(){
  const won=winners(),latest=won.filter(r=>r.round===highlight);
  host.innerHTML='<div class="cards">'+[['Регистрации',snapshot.entries.length],['Участвуют в следующем раунде',snapshot.eligible],['Победители',won.length]].map(([k,n])=>'<div class="metric"><span>'+k+'</span><strong>'+n+'</strong></div>').join('')+'</div>'+
   '<section class="panel raffle-stage"><img src="/assets/white-v22/snowman-clean-poster.webp" alt=""><h2>Следующий раунд</h2><p>Один шанс на номер телефона. Победители предыдущих раундов и архивные заявки исключены.</p><div class="actions"><label>Призов за раунд <select id="prize-count"><option>1</option><option '+(snapshot.eligible<2?'disabled':'')+'>2</option></select></label><button class="primary" id="draw-winner" '+(!snapshot.eligible?'disabled':'')+'>Выбрать победителя</button></div><p role="status" id="draw-result">'+(latest.length?'Раунд '+highlight+' · '+latest.map(r=>esc(r.firstName+' '+r.lastName)).join(', '):!snapshot.eligible?'Пока нет участников для выбора.':'')+'</p></section>'+
   '<section class="panel"><div class="row"><h2>Победители</h2><div>'+exports('победители')+'</div></div>'+(won.length?table(won,['round','firstName','lastName','phone','city','drawn']):'<p>Здесь появятся результаты первого раунда.</p>')+'</section>'+
   '<section class="panel"><div class="row"><h2>Все регистрации</h2><div>'+exports('регистрации')+'</div></div><div class="actions"><label class="field">Поиск участника<input id="find-participant" value="'+esc(query)+'" placeholder="Имя, телефон, город или ПБО"></label><button id="refresh-raffle">Обновить</button></div><div id="registrations"></div><button id="more-registrations">Показать ещё</button></section>';
  registrations();
 }
 async function refresh(){const result=await request(api);if(host.isConnected){snapshot=result;render()}}
 host.oninput=e=>{if(e.target.id==='find-participant'){query=e.target.value;limit=50;registrations()}};
 host.onclick=async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.id==='more-registrations'){limit+=50;registrations();return}
  try{
   busy=true;
   if(b.dataset.export){snapshot=await request(api);await downloadRoster(b.dataset.export==='победители'?winners():snapshot.entries,b.dataset.export,b.dataset.format);render()}
   if(b.id==='refresh-raffle')await refresh();
   if(b.id==='draw-winner'){
    b.disabled=true;
    attempt??={id:crypto.randomUUID(),count:Number(host.querySelector('#prize-count').value)};
    host.classList.add('drawing');host.querySelector('#draw-result').textContent='Снеговик выбирает победителя…';
    const [result]=await Promise.all([request(api,{method:'POST',body:JSON.stringify(attempt)}),new Promise(resolve=>setTimeout(resolve,700))]);
    highlight=result.round;await refresh();attempt=null;
   }
  }catch(err){if(err.status===409)attempt=null;note(err.message,true);if(b.id==='draw-winner'){b.disabled=false;host.querySelector('#draw-result').textContent='Проверьте связь и повторите запрос.'}}
  finally{busy=false;host.classList.remove('drawing')}
 };
 await refresh();
}
