// Server-only portal services. Public media are visible only after moderation.
const json=(v,s=200)=>Response.json(v,{status:s,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export const PORTAL_DEFAULTS={timed:true,radio:true,chatScreens:true};
export const BLOCKS=['hero','prize','guests','chat','leaders','requests','stars','quiz','game','footer'];
export async function extendedReport(db,a,b){
 const [blocks,runs,ranking,chat]=await db.batch([
 db.prepare("SELECT subject block,COUNT(DISTINCT browser) visitors,SUM(kind='block_view') views,SUM(kind='block_click') clicks,SUM(CASE WHEN kind='block_time' THEN quantity ELSE 0 END) seconds FROM radio_events WHERE happened>=? AND happened<? AND kind IN ('block_view','block_click','block_time') GROUP BY subject").bind(a,b),
 db.prepare('SELECT mode,COUNT(DISTINCT browser) players,COUNT(*) runs,SUM(finished) finished,SUM(seconds) seconds,MAX(score) bestScore,SUM(score) score FROM radio_runs WHERE started>=? AND started<? GROUP BY mode').bind(a,b),
 db.prepare("SELECT substr(browser,1,8) player,mode,COUNT(*) runs,SUM(seconds) seconds,MAX(score) bestScore,MAX(distance) distance FROM radio_runs WHERE started>=? AND started<? GROUP BY browser,mode ORDER BY bestScore DESC,seconds DESC LIMIT 100").bind(a,b),
 db.prepare('SELECT status,COUNT(*) messages,SUM(official) official,SUM(image!=\'\') images FROM radio_messages WHERE created>=? AND created<? GROUP BY status').bind(a,b)]);
 const submissions=await db.prepare("SELECT kind,COUNT(*) count,SUM(status='done') done FROM radio_submissions WHERE created>=? AND created<? GROUP BY kind").bind(a,b).all();
 const unique=await db.prepare("SELECT COUNT(DISTINCT browser) players FROM (SELECT browser FROM radio_runs WHERE started>=? AND started<? UNION ALL SELECT browser FROM radio_events WHERE happened>=? AND happened<? AND kind IN ('round','finish'))").bind(a,b,a,b).first();
 return {submissions:submissions.results,blocks:blocks.results,runs:runs.results,ranking:ranking.results,chat:chat.results,uniquePlayers:unique.players};
}
export async function portalRoute(req,env,ctx){
 const {db,path,method,u,current,input,requireValue,uuid,now,owner,isModerator}=ctx;
 if(path==='/api/submissions'&&method==='POST'){
  const v=await input(req,6000);requireValue(uuid(v.id)&&uuid(v.browser)&&['prize','requests'].includes(v.kind),'Проверьте форму.');const cfg=await current(db),settings=cfg.settings;
  requireValue(settings.forms[v.kind+'Open']&&settings.profiles[cfg.active].visible.includes(v.kind),'Приём заявок закрыт.',403);
  const keys=v.kind==='prize'?['firstName','lastName','phone','division','city']:['track'];requireValue(v.payload&&keys.every(k=>typeof v.payload[k]==='string'&&v.payload[k].trim().length>0&&v.payload[k].length<=180),'Заполните все поля, не более 180 символов.');
  if(v.kind==='prize')requireValue(v.consent===true&&['rules','consent','policy'].every(k=>settings.editor.documents[k])&&/^[+0-9()\s-]{10,20}$/.test(v.payload.phone),'Подтвердите согласие и проверьте телефон.');
  const payload=Object.fromEntries(keys.map(k=>[k,v.payload[k].trim()]));if(v.kind==='requests'){
   for(const key of ['sender','recipient']){
    const value=v.payload[key]??'';
    requireValue(typeof value==='string'&&value.length<=100,'Имя или команда — до 100 символов.');
    if(value.trim())payload[key]=value.trim();
   }
  }
  if(v.kind==='prize'){payload.consent=true;payload.documents=settings.editor.documents}const t=now();
  const prev=await db.prepare('SELECT id FROM radio_submissions WHERE id=? AND browser=?').bind(v.id,v.browser).first();if(prev)return json({ok:true});
  const rate=await db.prepare('SELECT count(*) n FROM radio_submissions WHERE browser=? AND created>?').bind(v.browser,t-60).first();requireValue(rate.n<4,'Повторите через минуту.',429);
  await db.prepare('INSERT OR IGNORE INTO radio_submissions VALUES(?,?,?,?,?,?)').bind(v.id,v.browser,v.kind,JSON.stringify(payload),'new',t).run();return json({ok:true},201);
 }
 if(path==='/api/admin/submissions'){
  if(method==='GET'){const kind=u.searchParams.get('kind')||'requests';requireValue(['prize','requests'].includes(kind),'Неизвестный раздел.');const before=Number(u.searchParams.get('before')||253402300799);requireValue(Number.isFinite(before),'Проверьте дату.');const afterId=u.searchParams.get('afterId')||'';requireValue(!afterId||uuid(afterId),'Проверьте указатель страницы.');const r=await db.prepare('SELECT id,payload,status,created FROM radio_submissions WHERE kind=? AND (created<? OR (created=? AND id<?)) ORDER BY created DESC,id DESC LIMIT 200').bind(kind,before,before,afterId).all();return json(r.results.map(v=>({...v,payload:JSON.parse(v.payload)})))}
  if(method==='PATCH'){const v=await input(req,1000);requireValue(uuid(v.id)&&['new','done','archived'].includes(v.status),'Проверьте заявку.');await db.prepare('UPDATE radio_submissions SET status=? WHERE id=?').bind(v.status,v.id).run();return json({ok:true})}
 }
 if(path==='/api/runs'&&method==='POST'){
  const v=await input(req,2500);requireValue(uuid(v.id)&&uuid(v.browser)&&['timed','radio'].includes(v.mode),'Некорректный заезд.');
  const t=now();requireValue(['score','seconds','distance'].every(k=>Number.isSafeInteger(v[k])&&v[k]>=0)&&v.seconds<=86400&&v.score<=v.seconds*250+200&&v.distance<=v.seconds*120+100&&typeof v.finished==='boolean','Некорректный результат.');
  const old=await db.prepare('SELECT * FROM radio_runs WHERE id=?').bind(v.id).first();
  if(old){requireValue(old.browser===v.browser&&old.mode===v.mode,'Другой заезд.',409);requireValue(v.seconds<=t-old.started+15,'Некорректное время.');if(!old.finished)await db.prepare('UPDATE radio_runs SET score=MAX(score,?),seconds=MAX(seconds,?),distance=MAX(distance,?),updated=?,finished=? WHERE id=? AND finished=0').bind(v.score,v.seconds,v.distance,t,Number(v.finished),v.id).run();}
  else {const cfg=await current(db);requireValue(cfg.settings.portal[v.mode],'Режим временно выключен.',403);requireValue(v.seconds<=15,'Начните новый заезд.');const rate=await db.prepare('SELECT COUNT(*) n FROM radio_runs WHERE browser=? AND started>?').bind(v.browser,t-60).first();requireValue(rate.n<12,'Слишком много запусков.',429);await db.prepare('INSERT OR IGNORE INTO radio_runs VALUES(?,?,?,?,?,?,?,?,?)').bind(v.id,v.browser,v.mode,v.score,v.seconds,v.distance,t,t,Number(v.finished)).run()}
  return json({ok:true});
 }
 if(path==='/api/chat/image'&&method==='POST'){
  const browser=req.headers.get('X-Chat-Browser');requireValue(uuid(browser),'Не удалось определить отправителя.');
  const s=await current(db);requireValue(s.settings.chatOpen&&s.settings.profiles[s.active].visible.includes('chat'),'Приём сообщений закрыт.',403);
  requireValue(env.BUCKET,'Хранилище недоступно.',503);const t=now(),rate=await db.prepare('SELECT COUNT(*) n FROM radio_chat_uploads WHERE browser=? AND created>?').bind(browser,t-3600).first();requireValue(rate.n<12,'Можно отправить до 12 изображений в час.',429);
  const mime=req.headers.get('Content-Type'),ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[mime];requireValue(ext,'Поддерживаются JPG, PNG и WebP.',415);
  const max=3*1024*1024;requireValue(Number(req.headers.get('Content-Length')||0)<=max,'Изображение больше 3 МБ.',413);
  const reader=req.body?.getReader();requireValue(reader,'Пустой файл.');let n=0;const chunks=[];for(;;){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>max){await reader.cancel();requireValue(false,'Изображение больше 3 МБ.',413)}chunks.push(r.value)}
  const bytes=new Uint8Array(n);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length}const sig=new TextDecoder('latin1').decode(bytes.slice(0,12));requireValue(n>16&&(ext==='jpg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:ext==='png'?bytes[0]===137&&sig.slice(1,4)==='PNG':sig.startsWith('RIFF')&&sig.slice(8,12)==='WEBP'),'Файл не является изображением.');
  const id=crypto.randomUUID()+'.'+ext;await db.prepare('INSERT INTO radio_chat_uploads VALUES(?,?,?)').bind(id,browser,t).run();await env.BUCKET.put('chat/'+id,bytes,{httpMetadata:{contentType:mime}});return json({url:'/chatmedia/'+id},201);
 }
 if(path.startsWith('/chatmedia/')&&['GET','HEAD'].includes(method)){
  const id=path.slice(11);if(!/^[a-f0-9-]+\.(jpg|png|webp)$/.test(id)||!env.BUCKET)return new Response('Не найдено',{status:404});
  const published=await db.prepare("SELECT 1 FROM radio_messages WHERE image=? AND status='published'").bind(path).first();
  if(!published&&!owner(req,env)&&!await isModerator())return new Response('Не найдено',{status:404});
  const obj=await env.BUCKET.get('chat/'+id);if(!obj)return new Response('Не найдено',{status:404});const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});obj.writeHttpMetadata(headers);return new Response(method==='HEAD'?null:obj.body,{headers});
 }
 if(path==='/api/admin/chat'&&method==='POST'){
  const v=await input(req,6000);requireValue(uuid(v.id)&&typeof v.body==='string'&&v.body.trim().length>0&&v.body.length<=1000,'Введите текст до 1000 символов.');
  const reply=String(v.replyTo||'');if(reply)requireValue(uuid(reply)&&await db.prepare('SELECT 1 FROM radio_messages WHERE id=?').bind(reply).first(),'Сообщение для ответа не найдено.');
  const t=now();await db.prepare("INSERT OR IGNORE INTO radio_messages(id,browser,author,body,status,created,changed,official,reply_to) VALUES(?,'editorial','Редакция · Вместе радио',?,'published',?,?,1,?)").bind(v.id,v.body.trim(),t,t,reply).run();return json({ok:true},201);
 }
 if(path==='/api/admin/chat'&&method==='DELETE'){
  const v=await input(req,1000);requireValue(uuid(v.id)||v.all===true,'Выберите сообщение.');const t=now();
  // Reversible removal, never destroys an editorial archive.
  const result=await db.prepare(v.all?"UPDATE radio_messages SET status='rejected',changed=? WHERE status IN ('published','pending')":"UPDATE radio_messages SET status='rejected',changed=? WHERE id=?").bind(...(v.all?[t]:[t,v.id])).run();return json({ok:true,count:result.meta.changes});
 }
 return null;
}
