const statuses=['new','working','closed'];
const categories=['technical','production'];

export function supportDestination(endpoint,token){
 if(!endpoint||!token)return null;
 try{
  const url=new URL(endpoint);
  if(url.protocol==='https:'&&!url.username&&!url.password&&!url.hash)return {url:url.href,token};
 }catch{}
 return null;
}

export async function supportRoute(req,env,{path,method,db,input,uuid,requireValue,now,json,u}){
 const ready=Boolean(env.SUPPORT_DESTINATION);
 if(path==='/api/support'&&method==='POST'){
  const v=await input(req,6500);
  requireValue(v&&uuid(v.id)&&uuid(v.browser)&&categories.includes(v.category),'Проверьте данные обращения.');
  for(const [key,max] of [['name',80],['contact',200],['problem',3000]]){
   requireValue(typeof v[key]==='string'&&v[key].trim().length>0&&v[key].length<=max,'Заполните имя, контакт и описание проблемы.');
  }
  const time=now();
  await db.prepare(`INSERT OR IGNORE INTO support_tickets(request_id,browser,created,name,contact,category,problem,delivery)
   SELECT ?,?,?,?,?,?,?,CASE WHEN automatic=1 AND ?=1 THEN 'queued' ELSE 'local' END FROM support_settings
   WHERE (SELECT count(*) FROM support_tickets WHERE browser=? AND created>?)<5`)
   .bind(v.id,v.browser,time,v.name.trim(),v.contact.trim(),v.category,v.problem.trim(),Number(ready),v.browser,time-60).run();
  const ticket=await db.prepare('SELECT number FROM support_tickets WHERE request_id=? AND browser=?').bind(v.id,v.browser).first();
  requireValue(ticket,'Не удалось принять обращение. Попробуйте через минуту.',429);
  return json({number:ticket.number},201);
 }
 if(path!=='/api/admin/support')return;
 if(method==='GET'){
  const before=Number(u.searchParams.get('before')||Number.MAX_SAFE_INTEGER);
  requireValue(Number.isSafeInteger(before)&&before>0,'Неверный номер страницы.');
  const rows=await db.prepare(`SELECT number,created,name,contact,category,problem,status,delivery,attempts,last_error
   FROM support_tickets WHERE number<? ORDER BY number DESC LIMIT 51`).bind(before).all();
  const {automatic}=await db.prepare('SELECT automatic FROM support_settings').first();
  return json({items:rows.results.slice(0,50),next:rows.results.length>50?rows.results[49].number:null,automatic:Boolean(automatic),ready});
 }
 if(method==='PATCH'){
  const v=await input(req,1000);
  requireValue(v&&typeof v==='object','Некорректный запрос.');
  if(typeof v.automatic==='boolean'){
   requireValue(!v.automatic||ready,'Сначала настройте подключение к API на сервере.');
   await db.prepare('UPDATE support_settings SET automatic=? WHERE id=1').bind(Number(v.automatic)).run();
  }else{
   requireValue(Number.isSafeInteger(v.number)&&v.number>0,'Укажите номер обращения.');
   if(v.forward===true){
    requireValue(ready,'Подключение к API не настроено.');
    const result=await db.prepare("UPDATE support_tickets SET delivery='queued',next_attempt=0,attempts=0,last_error='' WHERE number=? AND delivery IN ('local','failed')").bind(v.number).run();
    requireValue(result.meta.changes===1,'Заявка уже в очереди или передана.',409);
   }else{
    requireValue(statuses.includes(v.status)&&statuses.includes(v.from),'Проверьте статус.');
    const result=await db.prepare('UPDATE support_tickets SET status=? WHERE number=? AND status=?').bind(v.status,v.number,v.from).run();
    requireValue(result.meta.changes===1,'Статус изменился. Обновите список.',409);
   }
  }
  return json({ok:true});
 }
}

// Claim one durable job. An expired lease can be picked up after a restart.
export async function deliverTicket(db,destination,send=fetch,now=Math.floor(Date.now()/1000)){
 if(!destination)return false;
 const ticket=await db.prepare(`UPDATE support_tickets SET delivery='sending',attempts=attempts+1,next_attempt=?
  WHERE number=(SELECT number FROM support_tickets WHERE delivery IN ('queued','sending') AND next_attempt<=?
  ORDER BY next_attempt,number LIMIT 1) RETURNING *`).bind(now+60,now).first();
 if(!ticket)return false;
 const key='vmesteradio-'+ticket.request_id;
 let error='';
 try{
  const response=await send(destination.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{'Content-Type':'application/json','Authorization':'Bearer '+destination.token,'Idempotency-Key':key},
   body:JSON.stringify({source:'vmesteradio',external_id:key,number:ticket.number,category:ticket.category,
    name:ticket.name,contact:ticket.contact,description:ticket.problem,created_at:new Date(ticket.created*1000).toISOString()})});
  if(!response.ok)error='HTTP '+response.status;
  await response.body?.cancel();
 }catch{error='Нет подтверждения от API'}
 const delivery=!error?'sent':ticket.attempts>=6?'failed':'queued';
 await db.prepare("UPDATE support_tickets SET delivery=?,last_error=?,next_attempt=? WHERE number=? AND delivery='sending' AND attempts=?")
  .bind(delivery,error,now+Math.min(1800,15*2**ticket.attempts),ticket.number,ticket.attempts).run();
 return true;
}
