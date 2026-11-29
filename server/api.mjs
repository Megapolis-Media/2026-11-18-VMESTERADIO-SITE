const phases=['before','live','after'];
const sources=['demo','stream','off'];
const blocks=['prize','guests','chat','leaders','requests','stars','quiz','game'];
const sectionDefault=()=>({source:'demo',visible:[...blocks]});
export const defaults={
 mode:'auto',start:'2026-12-16T10:00:00+03:00',end:'2026-12-16T16:00:00+03:00',
 stream:'https://m24m128.hostingradio.ru:8074/vkusnoitochkam24m128.mp3',
 profiles:Object.fromEntries(phases.map(p=>[p,sectionDefault()])),
 animation:true,sound:true,skipIntro:false,lite:false,moderated:true,chatOpen:true,counter:'',copy:{}
};
const now=()=>Math.floor(Date.now()/1000);
const uuid=v=>typeof v==='string'&&/^[a-z0-9-]{16,90}$/i.test(v);
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
class Problem extends Error{constructor(status,message){super(message);this.status=status}}
function requireValue(ok,message,status=400){if(!ok)throw new Problem(status,message)}
export function phase(s,t=Date.now()){return s.mode==='auto'?(t<Date.parse(s.start)?'before':t<Date.parse(s.end)?'live':'after'):s.mode}
function state(value,revision){const active=phase(value);return {settings:value,revision,active,source:value.profiles[active].source}}
async function current(db){const row=await db.prepare('SELECT revision,value FROM radio_settings WHERE id=1').first();return row?state(JSON.parse(row.value),row.revision):state(structuredClone(defaults),0)}
function validate(s){
 requireValue(s&&typeof s==='object','Настройки отсутствуют.');
 requireValue(['auto',...phases].includes(s.mode),'Выберите период.');
 const stamp=v=>typeof v==='string'&&v.length<=32&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
 requireValue(stamp(s.start)&&stamp(s.end)&&Date.parse(s.start)<Date.parse(s.end),'Окончание должно быть позже начала.');
 let url;try{url=new URL(s.stream)}catch{}requireValue(url?.protocol==='https:'&&!url.username&&!url.password&&s.stream.length<2000,'Укажите HTTPS-ссылку на поток.');
 for(const key of ['animation','sound','skipIntro','lite','chatOpen','moderated'])requireValue(typeof s[key]==='boolean','Недопустимый переключатель.');
 requireValue(typeof s.counter==='string'&&/^(|[1-9]\d{0,11})$/.test(s.counter),'Введите числовой номер счётчика.');
 for(const p of phases){const pf=s.profiles?.[p];requireValue(pf&&sources.includes(pf.source)&&Array.isArray(pf.visible)&&pf.visible.length<=blocks.length&&pf.visible.every(b=>blocks.includes(b)),'Проверьте настройки блоков и радио.')}
 requireValue(s.copy&&typeof s.copy==='object'&&!Array.isArray(s.copy)&&Object.keys(s.copy).length<=1600&&Object.entries(s.copy).every(([k,v])=>/^[\w.:-]{1,200}$/.test(k)&&typeof v==='string'&&v.length<=16000),'Некорректный текст или слишком большой объём.');
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,s[k]]))
}
async function input(req,limit){requireValue(req.headers.get('Content-Type')?.startsWith('application/json'),'Ожидается JSON.',415);requireValue(Number(req.headers.get('Content-Length')||0)<=limit,'Слишком большой запрос.',413);const t=await req.text();requireValue(t.length<=limit,'Слишком большой запрос.',413);try{return JSON.parse(t)}catch{throw new Problem(400,'Некорректный запрос.')}}
function owner(req,env){const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();return Boolean(email&&env.RADIO_ADMIN_EMAIL?.toLowerCase().split(',').map(x=>x.trim()).includes(email))}
const statuses=['pending','published','rejected'];
function dateLimit(day,upper){if(!day)return upper?253402300799:0;
 requireValue(/^\d{4}-\d\d-\d\d$/.test(day)&&new Date(day+'T00:00:00Z').toJSON()?.slice(0,10)===day,'Проверьте дату.');
 return Date.parse(day+'T00:00:00+03:00')/1000+(upper?86400:0)}
export async function report(db,from,to){
 const a=dateLimit(from,false),b=dateLimit(to,true);requireValue(a<b,'Проверьте диапазон дат.');
 const columns=`COUNT(DISTINCT CASE WHEN kind!='message' THEN browser END) visitors,
 SUM(kind='visit') visits, COUNT(DISTINCT CASE WHEN kind IN ('play','listen') THEN browser END) listeners,
 COUNT(DISTINCT CASE WHEN kind IN ('play','listen') AND subject='stream' THEN browser END) liveListeners,
 COUNT(DISTINCT CASE WHEN kind IN ('play','listen') AND subject='demo' THEN browser END) demoListeners,
 SUM(kind='play') plays, SUM(CASE WHEN kind='listen' THEN quantity ELSE 0 END) listenSeconds,
 COUNT(DISTINCT CASE WHEN kind IN ('round','finish') THEN browser END) players,
 SUM(kind='round') rounds, SUM(kind='finish') finished, SUM(kind='finish' AND quantity=1) wins, SUM(kind='message') messages`;
 const events=`(SELECT browser,kind,subject,quantity,happened FROM radio_events WHERE happened>=? AND happened<?
 UNION ALL SELECT browser,'message','chat',1,created FROM radio_messages WHERE created>=? AND created<?)`;
 const [total,days,games]=await db.batch([db.prepare('SELECT '+columns+' FROM '+events).bind(a,b,a,b),
 db.prepare("SELECT date(happened,'unixepoch','+3 hours') day,"+columns+' FROM '+events+' GROUP BY day ORDER BY day').bind(a,b,a,b),
 db.prepare("SELECT subject game,COUNT(DISTINCT browser) players,SUM(kind='round') rounds,SUM(kind='finish') finished,SUM(kind='finish' AND quantity=1) wins FROM radio_events WHERE happened>=? AND happened<? AND kind IN ('round','finish') GROUP BY subject ORDER BY subject").bind(a,b)]);
 return {from,to,totals:Object.fromEntries(Object.entries(total.results[0]).map(([k,v])=>[k,v??0])),days:days.results,games:games.results}
}
async function route(req,env){
 const u=new URL(req.url),path=u.pathname,method=req.method,db=env.DB;
 if(!path.startsWith('/api/'))return env.ASSETS?env.ASSETS.fetch(req):new Response('Страница не найдена',{status:404});
 if(method!=='GET'){const origin=req.headers.get('origin');requireValue(!origin||origin===u.origin,'Запрос с другого сайта отклонён.',403)}
 if(path.startsWith('/api/admin/')){
 const admin=owner(req,env),email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 const moderator=!admin&&email&&['/api/admin/chat','/api/admin/chat-access'].includes(path)&&await db.prepare('SELECT 1 FROM radio_moderators WHERE email=?').bind(email).first();
 requireValue(admin||moderator,'Войдите в аккаунт с доступом к этому разделу.',403);
 if(path==='/api/admin/chat-access'&&method==='GET'){const v=await current(db);return json({owner:admin,chatOpen:v.settings.chatOpen,moderated:v.settings.moderated})}
 if(path==='/api/admin/moderators'){
 if(method==='GET')return json((await db.prepare('SELECT email FROM radio_moderators ORDER BY email').all()).results.map(x=>x.email));
 if(method==='PUT'||method==='DELETE'){
 const v=await input(req,1000);const email=String(v.email||'').trim().toLowerCase();requireValue(email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),'Укажите почту модератора.');
 await db.prepare(method==='PUT'?'INSERT OR IGNORE INTO radio_moderators VALUES(?)':'DELETE FROM radio_moderators WHERE email=?').bind(email).run();return json({ok:true})}
 }
}
 if(method==='GET'&&['/api/config','/api/admin/config'].includes(path))return json(await current(db));
 if(method==='PUT'&&path==='/api/admin/config'){
 const body=await input(req,350000),s=validate(body.settings);requireValue(Number.isSafeInteger(body.revision)&&body.revision>=0,'Настройки устарели.',409);
 const old=body.revision,sql=old===0?'INSERT OR IGNORE INTO radio_settings(id,revision,value) VALUES(1,1,?)':'UPDATE radio_settings SET revision=revision+1,value=? WHERE id=1 AND revision=?';
 const values=old===0?[JSON.stringify(s)]:[JSON.stringify(s),old];const saved=await db.prepare(sql).bind(...values).run();
 requireValue(saved.meta.changes===1,'Настройки уже изменены в другом окне. Обновите страницу и повторите правку.',409);return json(state(s,old+1))}
 if(method==='GET'&&path==='/api/chat'){
 const items=await db.prepare("SELECT id,author,body,created FROM radio_messages WHERE status='published' ORDER BY created DESC,id DESC LIMIT 60").all();return json(items.results.reverse())}
 if(method==='POST'&&path==='/api/chat'){
 const v=await input(req,4500);requireValue(uuid(v.id)&&uuid(v.browser)&&typeof v.author==='string'&&typeof v.body==='string','Заполните имя и сообщение.');
 const author=v.author.trim(),body=v.body.trim();requireValue(author&&body&&author.length<=60&&body.length<=1000,'Имя — до 60, сообщение — до 1000 символов.');
 const prev=await db.prepare('SELECT status FROM radio_messages WHERE id=? AND browser=?').bind(v.id,v.browser).first();if(prev)return json(prev);
 const {settings:s,active}=await current(db);requireValue(s.chatOpen&&s.profiles[active].visible.includes('chat'),'Приём сообщений закрыт.',403);
 const t=now(),status=s.moderated?'pending':'published';
 const ins=await db.prepare('INSERT OR IGNORE INTO radio_messages SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM radio_messages WHERE browser=? AND created>?)<5').bind(v.id,v.browser,author,body,status,t,t,v.browser,t-60).run();requireValue(ins.meta.changes===1,'Слишком много сообщений. Попробуйте через минуту.',429);return json({status},201)}
 if(method==='GET'&&path==='/api/admin/chat'){
 const status=u.searchParams.get('status')||'pending';requireValue(statuses.includes(status),'Недопустимый статус.');
 const cursor=u.searchParams.get('before')||'99999999999~z';const [stamp,id]=cursor.split('~');requireValue(/^\d{1,12}$/.test(stamp)&&/^[a-z0-9-]{1,90}$/i.test(id),'Некорректная страница.');
 const [rows,counts]=await db.batch([db.prepare('SELECT id,author,body,created,status FROM radio_messages WHERE status=? AND (created<? OR (created=? AND id<?)) ORDER BY created DESC,id DESC LIMIT 51').bind(status,+stamp,+stamp,id),db.prepare('SELECT status,count(*) n FROM radio_messages GROUP BY status')]);const items=rows.results.slice(0,50),last=items.at(-1);return json({items,counts:Object.fromEntries(counts.results.map(r=>[r.status,r.n])),next:rows.results.length>50?last.created+'~'+last.id:null})}
 if(method==='PATCH'&&path==='/api/admin/chat'){
 const v=await input(req,1000);requireValue(uuid(v.id)&&statuses.includes(v.from)&&statuses.includes(v.status),'Некорректное решение.');
 const result=await db.prepare('UPDATE radio_messages SET status=?,changed=? WHERE id=? AND status=?').bind(v.status,now(),v.id,v.from).run();requireValue(result.meta.changes===1,'Сообщение уже обработано.',409);return json({ok:true})}
 if(method==='POST'&&path==='/api/events'){
 const body=await input(req,30000);requireValue(uuid(body.browser)&&Array.isArray(body.events)&&body.events.length>0&&body.events.length<=50,'Некорректная группа событий.');
 const t=now();const queries=body.events.map(e=>{requireValue(uuid(e.id)&&({visit:['site'],play:['demo','stream'],listen:['demo','stream'],round:['quiz','grill'],finish:['quiz','grill']}[e.kind]||[]).includes(e.subject),'Некорректное событие.');
 const q=e.quantity??0;requireValue(Number.isInteger(q)&&q>=0&&q<=(e.kind==='listen'?65:e.kind==='finish'&&e.subject==='grill'?1:0),'Некорректная величина.');
 const time=Number.isInteger(e.time)?Math.min(t,Math.max(t-86400,e.time)):t;
 return db.prepare('INSERT OR IGNORE INTO radio_events VALUES(?,?,?,?,?,?)').bind(e.id,body.browser,e.kind,e.subject,q,time)});
 await db.batch(queries);return json({ok:true})}
 if(method==='GET'&&path==='/api/admin/report')return json(await report(db,u.searchParams.get('from')||'',u.searchParams.get('to')||''));
 return json({error:'Страница не найдена.'},404)
}
export default{async fetch(request,env){try{return await route(request,env)}catch(e){if(!(e instanceof Problem))console.error('radio-api',new URL(request.url).pathname,e.message);return json({error:e instanceof Problem?e.message:'Не удалось получить данные. Повторите попытку.'},e.status||500)}}};
