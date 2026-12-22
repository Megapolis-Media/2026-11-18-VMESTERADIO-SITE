import {TV_DEFAULTS,TV_POSITIONS} from '../public/media-settings.mjs';
import {supportRoute} from './support.mjs';
import {portalRoute,extendedReport,PORTAL_DEFAULTS,BLOCKS} from './portal.mjs';
import {RUNNER_DEFAULTS,validateSettings as validRunner} from './runner-settings.mjs';
import {MediaUploadError,uploadMedia} from './media-upload.mjs';
import {metrikaId} from '../public/metrika.mjs';
// BEGIN GENERATED MINUTE SCHEMA
const BALANCE_FIELDS={
 speed1:['Начальная скорость, длин шкалы/сек',.4,.2,.7,.01],speed2:['Средняя скорость',.48,.2,.85,.01],speed3:['Финальная скорость',.56,.2,1,.01],
 stage2:['Первое ускорение, сек от старта',15,5,25,1],stage3:['Второе ускорение, сек от старта',35,26,50,1],
 success:['Успешная зона, доля шкалы',.12,.06,.25,.01],perfect:['Идеальная зона, доля шкалы',.02,.01,.05,.005],lateWidth:['Сужение зоны в финале, множитель',.85,.7,1,.05],
 cookSeconds:['Максимальное время приготовления, секунд',10,6,20,1],passes:['Проходов до подгорания',4,2,6,1],variation:['Разброс скорости между котлетами',.05,0,.1,.01],hotSpeed:['Ускорение в жарком режиме',1.18,1,1.3,.01],hotWidth:['Ширина идеальной зоны в жарком режиме',.8,.65,1,.05],hotSeconds:['Жаркий режим, секунд',7,3,12,1],transition:['Анимация смены котлеты, секунд',.45,.3,.8,.05]
};
const BALANCE=Object.fromEntries(Object.entries(BALANCE_FIELDS).map(([k,v])=>[k,v[1]]));
function validBalance(input={}){if(!input||typeof input!=='object'||Array.isArray(input))return false;const b={...BALANCE,...input};return Object.entries(input).every(([k,v])=>BALANCE_FIELDS[k]&&Number.isFinite(v)&&v>=BALANCE_FIELDS[k][2]&&v<=BALANCE_FIELDS[k][3])&&b.speed2>=b.speed1&&b.speed3>=b.speed2&&b.perfect<=b.success*b.lateWidth}
function balanceFrom(input){return validBalance(input)?{...BALANCE,...input}:{...BALANCE}}
// END GENERATED MINUTE SCHEMA
const phases=['before','live','after'];
const sources=['demo','stream','off'];
const blocks=['prize','guests','chat','leaders','requests','stars','quiz','game'];
const sectionDefault=()=>({source:'stream',visible:[...blocks]});
export const defaults={
 editor:{"version": 1, "programmeRevision": 1, "guests": [{"time": "10:30 МСК", "name": "Инна Коротенина", "role": "Старший директор по качеству", "topic": "Об итогах работы с качеством продукции", "photo": "/guests/korotenina.webp"}, {"time": "11:30 МСК", "name": "Павел Розничев", "role": "Директор Корпоративного университета", "topic": "О самых значимых событиях и проектах КУ в 2026 году", "photo": "/guests/roznichev.webp"}, {"time": "12:30 МСК", "name": "Дарья Сапова", "role": "Старший специалист по развитию производства", "topic": "О соревнованиях и проектах для ПБО", "photo": "/guests/sapova.webp"}, {"time": "13:30 МСК", "name": "Анна Кустарёва", "role": "Директор Семейного Дома в Москве Благотворительного фонда «Семья Вместе»", "topic": "Об открытии Семейного Дома в Москве", "photo": "/guests/kustareva.webp"}, {"time": "14:30 МСК", "name": "Мария Жаворонкова", "role": "Менеджер по маркетингу (Новое Меню и инновации)", "topic": "О новинках в меню", "photo": "/guests/zhavoronkova.webp"}, {"time": "15:30 МСК", "name": "Юлия Осина", "role": "Менеджер по производству", "topic": "Об открытии 1000-го ПБО в Ярославле", "photo": "/guests/osina.webp"}], "leaders": [{"name": "Александр Николаевич Говор", "role": "Основатель «Вкусно — и точка»", "photo": "/assets/figma-dec3/b1295.webp", "audio": "/assets/content/govor.mp3", "duration": 28.476675}, {"name": "Олег Пароев", "role": "Генеральный директор", "photo": "/assets/figma-dec3/31b11.webp", "audio": "/assets/content/paroev.mp3", "duration": 38.172875}], "stars": [], "documents": {"rules": "/legal/rules.html", "consent": "/legal/consent.html", "policy": "/legal/privacy.html"}, "footerVisible": true, "footerText": "*Выходя в прямой эфир, отправляя сообщения в мессенджеры Telegram и MAX и/или в чат, вы свободно и своей волей даёте компаниям ООО «Cистема ПБО» (г.Москва, Валовая улица, д. 26), ООО «Технологии - и точка» (115054, г. Москва, ул. Валовая, д. 26),  ООО «ДВРП» (г. Владивосток, Океанский проспект, дом 17, этаж 11, помещение № Т 1/1), ООО «Развитие РОСТ» (111024, г. Москва, ул. Душинская, д. 7, стр. 1), ООО «Кавказ и точка» (ООО «КИТ»), ИНН 0700015813, ОГРН 1240700001805, адрес места нахождения и почтовый адрес 360003, Кабардино-Балкарская Республика, город Нальчик, улица Кирова, дом 1д, этаж 4 помещение 410, ООО «Региональная сеть предприятий питания» (ООО «СПП»), ИНН 7703406825, ОГРН 1167746195011, адрес места нахождения и почтовый адрес: 123112, г. Москва, Пресненская набережная, д.12, ООО «Мегаполис Медиа» (г. Москва, Старопименовский пер., д.8), ООО «Селектел» (196006, г. Санкт-Петербург, ул. Цветочная, д. 21, лит. А) согласие на обработку (сбор, запись, систематизацию, накопление, хранение, уточнение (обновление, изменение), извлечение, использование, передачу (предоставление, доступ), обезличивание, блокирование, удаление, уничтожение) персональных данных, указанных в вашем сообщении ( в т.ч. ФИО, сведений о месте работы и должности) в целях участия в акции «Вместе радио». Данное согласие действует до 31 декабря 2026 года и может быть отозвано вами посредством обращения к своему работодателю."},
 tv:{...TV_DEFAULTS},
 forms:{prizeOpen:true,requestsOpen:true},runner:structuredClone(RUNNER_DEFAULTS),portal:{...PORTAL_DEFAULTS},arcade:{...BALANCE},mode:'before',start:'2026-12-16T10:00:00+03:00',end:'2026-12-16T16:00:00+03:00',
 stream:'https://m24m128.hostingradio.ru:8074/vkusnoitochkam24m128.mp3',
 profiles:Object.fromEntries(phases.map(p=>[p,sectionDefault()])),
 animation:true,sound:true,skipIntro:false,lite:false,moderated:true,chatOpen:true,counter:'',counterEnabled:false,counterWebvisor:false,copy:{}
};
const now=()=>Math.floor(Date.now()/1000);
const uuid=v=>typeof v==='string'&&/^[a-z0-9-]{16,90}$/i.test(v);
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
class Problem extends Error{constructor(status,message){super(message);this.status=status}}
function requireValue(ok,message,status=400){if(!ok)throw new Problem(status,message)}
export function phase(s,t=Date.now()){return s.mode==='auto'?(t<Date.parse(s.start)?'before':t<Date.parse(s.end)?'live':'after'):s.mode}
export function upgrade(value){
 // Ignore a saved copy of the retired messenger number, preserving other editorial overrides.
 const messengerKey='guests.c06381a21540';
 if (/^[+]?([78])9030066003[*]?$/.test(String(value.copy?.[messengerKey]??'').replace(/[\s()-]/g,''))) {
  value={...value,copy:{...value.copy}};
  delete value.copy[messengerKey];
 }
 value={...value,tv:{...TV_DEFAULTS,...value.tv},counterEnabled:value.counterEnabled??Boolean(value.counter),counterWebvisor:value.counterWebvisor??false};
 if(value.runner && (value.runner.duration!==60 || !value.runner.timeBonus?.interval)){
  const runner=structuredClone(value.runner);
  runner.duration=60;
  runner.stages.forEach((stage,i)=>stage.at=i*20);
  runner.timeBonus=structuredClone(RUNNER_DEFAULTS.timeBonus);
  runner.text={...runner.text,title:RUNNER_DEFAULTS.text.title,intro:RUNNER_DEFAULTS.text.intro,bonusHint:RUNNER_DEFAULTS.text.bonusHint};
  value={...value,runner};
 }
 if(value.editor?.version===1 && !value.editor.programmeRevision){
  const editor=structuredClone(value.editor);
  if(!editor.guests.length)editor.guests=structuredClone(defaults.editor.guests);
  for(const [key,url] of Object.entries(defaults.editor.documents))if(!editor.documents[key])editor.documents[key]=url;
  editor.programmeRevision=1;
  value={...value,editor};
 }
 if(value.editor?.version===1)return {...value,forms:{prizeOpen:true,requestsOpen:true,...value.forms},runner:value.runner?{...value.runner,text:{...RUNNER_DEFAULTS.text,...value.runner.text}}:structuredClone(RUNNER_DEFAULTS),portal:{...PORTAL_DEFAULTS,...value.portal}};
 const s=structuredClone(value);s.editor=structuredClone(defaults.editor);s.mode='before';s.chatOpen=false;s.moderated=true;
 for(const p of phases){s.profiles[p].source='off';s.profiles[p].visible=s.profiles[p].visible.filter(b=>!['guests','chat','stars'].includes(b))}
 return {...s,forms:{prizeOpen:true,requestsOpen:true},runner:structuredClone(RUNNER_DEFAULTS),portal:{...PORTAL_DEFAULTS}};
}
const mediaURL=v=>typeof v==='string'&&v.length<=2000&&(!v||/^\/(?!\/)[a-zA-Z0-9_./%-]+$/.test(v)||/^https:\/\//.test(v)&&(()=>{try{const u=new URL(v);return !u.username&&!u.password}catch{return false}})());
export function validEditor(e){return e&&e.version===1&&typeof e.footerVisible==='boolean'&&typeof e.footerText==='string'&&e.footerText.length<=16000&&['rules','consent','policy'].every(k=>mediaURL(e.documents?.[k]))&&Array.isArray(e.archive??[])&&(e.archive??[]).length<=100&&(e.archive??[]).every(r=>typeof r.name==='string'&&r.name.trim()&&r.name.length<=200&&r.audio&&mediaURL(r.audio))&&['guests','leaders','stars'].every(k=>Array.isArray(e[k])&&e[k].length<=50&&e[k].every(p=>p&&['name','role','topic','time'].every(f=>p[f]===undefined||typeof p[f]==='string'&&p[f].length<=1000)&&['photo','audio'].every(f=>p[f]===undefined||mediaURL(p[f]))&&(p.duration===undefined||Number.isFinite(p.duration)&&p.duration>=0&&p.duration<7200)))}
function state(value,revision){value=upgrade(value);const active=phase(value);return {settings:value,revision,active,source:value.profiles[active].source}}
async function current(db){const row=await db.prepare('SELECT revision,value FROM radio_settings WHERE id=1').first();return row?state(JSON.parse(row.value),row.revision):state(structuredClone(defaults),0)}
function validate(s){
 requireValue(s&&typeof s==='object','Настройки отсутствуют.');
 requireValue(['auto',...phases].includes(s.mode),'Выберите период.');
 const stamp=v=>typeof v==='string'&&v.length<=32&&/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
 requireValue(stamp(s.start)&&stamp(s.end)&&Date.parse(s.start)<Date.parse(s.end),'Окончание должно быть позже начала.');
 let url;try{url=new URL(s.stream)}catch{}requireValue(url?.protocol==='https:'&&!url.username&&!url.password&&s.stream.length<2000,'Укажите HTTPS-ссылку на поток.');
 for(const key of ['animation','sound','skipIntro','lite','chatOpen','moderated'])requireValue(typeof s[key]==='boolean','Недопустимый переключатель.');
 requireValue(typeof s.counter==='string'&&(s.counter===''||metrikaId.test(s.counter)),'Введите числовой номер счётчика.');
 s.counterEnabled??=Boolean(s.counter);
 s.counterWebvisor??=false;
 requireValue(typeof s.counterEnabled==='boolean'&&typeof s.counterWebvisor==='boolean','Проверьте переключатели Метрики.');
 requireValue(!s.counterEnabled||s.counter,'Укажите номер счётчика перед включением Метрики.');
 for(const p of phases){const pf=s.profiles?.[p];requireValue(pf&&sources.includes(pf.source)&&Array.isArray(pf.visible)&&pf.visible.length<=blocks.length+1&&pf.visible.every(b=>blocks.includes(b)||b==='archive'),'Проверьте настройки блоков и радио.')}
 requireValue(s.copy&&typeof s.copy==='object'&&!Array.isArray(s.copy)&&Object.keys(s.copy).length<=1600&&Object.entries(s.copy).every(([k,v])=>/^[\w.:-]{1,200}$/.test(k)&&typeof v==='string'&&v.length<=16000),'Некорректный текст или слишком большой объём.');
 s.tv??={...TV_DEFAULTS};
 const tv=s.tv;
 requireValue(tv&&typeof tv==='object'&&!Array.isArray(tv)&&typeof tv.enabled==='boolean'&&typeof tv.title==='string'&&tv.title.trim()&&tv.title.length<=120&&Object.hasOwn(TV_POSITIONS,tv.before)&&mediaURL(tv.video)&&mediaURL(tv.cover),'Проверьте название, позицию и файлы ТВ-блока.');
 s.tv={enabled:tv.enabled,title:tv.title.trim(),before:tv.before,video:tv.video,cover:tv.cover};
 s.editor??=structuredClone(defaults.editor);requireValue(validEditor(s.editor),'Проверьте карточки, документы и ссылки на файлы.');
 s.forms??={prizeOpen:true,requestsOpen:true};requireValue(['prizeOpen','requestsOpen'].every(k=>typeof s.forms[k]==='boolean'),'Проверьте приём заявок.');if(s.forms.prizeOpen)requireValue(['rules','consent','policy'].every(k=>s.editor.documents[k]),'Добавьте правила, согласие и политику перед открытием розыгрыша.');
 s.runner??=structuredClone(RUNNER_DEFAULTS);try{validRunner(s.runner)}catch(e){requireValue(false,e.message)}
 s.portal??={...PORTAL_DEFAULTS};requireValue(Object.keys(PORTAL_DEFAULTS).every(k=>typeof s.portal[k]==='boolean')&&(s.portal.timed||s.portal.radio),'Оставьте хотя бы один режим игры.');
 s.arcade??={...BALANCE};requireValue(validBalance(s.arcade),'Проверьте параметры игры.');
 return Object.fromEntries(Object.keys(defaults).map(k=>[k,s[k]]))
}
async function input(req,limit){requireValue(req.headers.get('Content-Type')?.startsWith('application/json'),'Ожидается JSON.',415);requireValue(Number(req.headers.get('Content-Length')||0)<=limit,'Слишком большой запрос.',413);const t=await req.text();requireValue(t.length<=limit,'Слишком большой запрос.',413);try{return JSON.parse(t)}catch{throw new Problem(400,'Некорректный запрос.')}}
function owner(req,env){if(env.PASSWORD_ONLY)return env.ADMIN_ROLE==='owner';const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();return Boolean(email&&env.RADIO_ADMIN_EMAIL?.toLowerCase().split(',').map(x=>x.trim()).includes(email))}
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
 UNION ALL SELECT browser,'message','chat',1,created FROM radio_messages WHERE created>=? AND created<?
 UNION ALL SELECT browser,'round',mode,0,started FROM radio_runs WHERE started>=? AND started<?
 UNION ALL SELECT browser,'finish',mode,0,updated FROM radio_runs WHERE finished=1 AND updated>=? AND updated<?)`;
 const [total,days,games]=await db.batch([db.prepare('SELECT '+columns+' FROM '+events).bind(a,b,a,b,a,b,a,b),
 db.prepare("SELECT date(happened,'unixepoch','+3 hours') day,"+columns+' FROM '+events+' GROUP BY day ORDER BY day').bind(a,b,a,b,a,b,a,b),
 db.prepare("SELECT subject game,COUNT(DISTINCT browser) players,SUM(kind='round') rounds,SUM(kind='finish') finished,SUM(kind='finish' AND quantity=1) wins FROM radio_events WHERE happened>=? AND happened<? AND kind IN ('round','finish') GROUP BY subject ORDER BY subject").bind(a,b)]);
 const extra=await extendedReport(db,a,b);const result={from,to,totals:Object.fromEntries(Object.entries(total.results[0]).map(([k,v])=>[k,v??0])),days:days.results,games:games.results,...extra};result.totals.gameSeconds=extra.runs.reduce((n,r)=>n+r.seconds,0);return result;
}
// One streaming response, not a downloaded/buffered copy or a second radio.
export async function streamRadio(req,config,fetcher=fetch){
 if(!config.settings.sound||config.source!=='stream')return new Response('Радио выключено',{status:403});
 const headers=new Headers({'Accept':'audio/mpeg, audio/*;q=0.9','Icy-MetaData':'0'});
 const range=req.headers.get('Range');if(range&&/^bytes=\d+-\d*$/.test(range))headers.set('Range',range);
 let upstream;try{upstream=await fetcher(config.settings.stream,{method:req.method,headers,signal:req.signal,redirect:'follow'})}catch{return new Response('Поток временно недоступен',{status:502})}
 if(!upstream.ok){await upstream.body?.cancel();return new Response('Поток временно недоступен',{status:502})}
 const type=upstream.headers.get('Content-Type')||'audio/mpeg';if(!/^(audio\/|application\/octet-stream)/i.test(type)){await upstream.body?.cancel();return new Response('Не найден аудиопоток',{status:502})}
 const result=new Headers({'Content-Type':type,'Cache-Control':'no-store, no-transform','X-Content-Type-Options':'nosniff'});
 for(const name of ['Content-Range','Accept-Ranges','icy-br','icy-name'])if(upstream.headers.has(name))result.set(name,upstream.headers.get(name));
 return new Response(req.method==='HEAD'?null:upstream.body,{status:upstream.status,headers:result});
}
async function route(req,env){
 const u=new URL(req.url),path=u.pathname,method=req.method,db=env.DB;
 if(path==='/api/radio-stream'&&['GET','HEAD'].includes(method))return streamRadio(req,await current(db));
 if(path.startsWith('/media/')&&['GET','HEAD'].includes(method)){
 const key=path.slice(7);if(!/^[a-f0-9-]+\.(mp3|m4a|mp4|jpg|png|webp|pdf)$/.test(key)||!env.BUCKET)return new Response('Не найдено',{status:404});
 const obj=await env.BUCKET.get(key,{range:req.headers});if(!obj)return new Response('Не найдено',{status:404});const headers=new Headers({'Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'});obj.writeHttpMetadata(headers);headers.set('ETag',obj.httpEtag);if(obj.invalidRange){headers.set('Content-Range','bytes */'+obj.size);return new Response(null,{status:416,headers})}if(obj.range){headers.set('Content-Range',`bytes ${obj.range.offset}-${obj.range.offset+obj.range.length-1}/${obj.size}`);headers.set('Content-Length',String(obj.range.length))}else headers.set('Content-Length',String(obj.size));return new Response(method==='HEAD'?null:obj.body,{status:obj.range?206:200,headers});
 }
 const isModerator=async()=>{if(env.PASSWORD_ONLY)return env.ADMIN_ROLE==='moderator';const email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();return !!email&&!!await db.prepare('SELECT 1 FROM radio_moderators WHERE email=?').bind(email).first()};
 if(path.startsWith('/chatmedia/'))return await portalRoute(req,env,{db,path,method,u,current,input,requireValue,uuid,now,owner,isModerator});
 if(!path.startsWith('/api/'))return env.ASSETS?env.ASSETS.fetch(req):new Response('Страница не найдена',{status:404});
 if(method!=='GET'){const origin=req.headers.get('origin');requireValue(!origin||origin===u.origin,'Запрос с другого сайта отклонён.',403)}
 if(path.startsWith('/api/admin/')){
 const admin=owner(req,env),email=req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
 const moderator=!admin&&['/api/admin/chat','/api/admin/chat-access'].includes(path)&&await isModerator();
 const operator=path==='/api/admin/tracks'&&(env.PASSWORD_ONLY?env.ADMIN_ROLE==='operator':!admin&&email&&await db.prepare('SELECT 1 FROM radio_operators WHERE email=?').bind(email).first());
 requireValue(admin||moderator||operator,'Войдите в аккаунт с доступом к этому разделу.',403);
 if(env.PASSWORD_ONLY&&['/api/admin/operators','/api/admin/moderators'].includes(path))return new Response(null,{status:404});
 if(path==='/api/admin/operators'){
  if(method==='GET')return json((await db.prepare('SELECT email FROM radio_operators ORDER BY email').all()).results.map(row=>row.email));
  if(method==='PUT'||method==='DELETE'){
   const body=await input(req,1000),address=String(body.email||'').trim().toLowerCase();
   requireValue(address.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address),'Проверьте адрес почты.');
   await db.prepare(method==='PUT'?'INSERT OR IGNORE INTO radio_operators VALUES(?)':'DELETE FROM radio_operators WHERE email=?').bind(address).run();
   return json({ok:true});
  }
 }
 if(path==='/api/admin/tracks'){
  const statuses=['new','done','archived'];
  if(method==='GET'){
   const status=u.searchParams.get('status')||'new',limit=Number(u.searchParams.get('limit')||80);
   requireValue(statuses.includes(status)&&Number.isSafeInteger(limit)&&limit>0&&limit<=5000,'Проверьте параметры очереди.');
   const order=status==='new'?'ASC':'DESC';
   const [page,summary]=await db.batch([
    db.prepare(`SELECT id,created,payload FROM radio_submissions WHERE kind='requests' AND status=? ORDER BY created ${order},id ${order} LIMIT ?`).bind(status,limit),
    db.prepare("SELECT status,COUNT(*) n FROM radio_submissions WHERE kind='requests' GROUP BY status")
   ]);
   return json({owner:!!admin,...(env.PASSWORD_ONLY?{passwordOnly:true}:{}),rows:page.results.map(r=>({...r,payload:JSON.parse(r.payload)})),counts:Object.fromEntries(summary.results.map(r=>[r.status,r.n]))});
  }
  if(method==='PATCH'){
   const v=await input(req,1000);
   requireValue(uuid(v.id)&&statuses.includes(v.from)&&statuses.includes(v.to)&&v.from!==v.to,'Проверьте действие.');
   const change=await db.prepare("UPDATE radio_submissions SET status=? WHERE kind='requests' AND id=? AND status=?").bind(v.to,v.id,v.from).run();
   requireValue(change.meta.changes===1,'Заявка уже изменилась. Очередь обновлена.',409);
   return json({ok:true});
  }
 }
 if(path==='/api/admin/media'&&method==='POST'){
 requireValue(env.BUCKET,'Хранилище файлов пока недоступно.',503);
 return json({url:await uploadMedia(req,env.BUCKET)},201)
 }
 if(path==='/api/admin/chat-access' &&method==='GET'){const v=await current(db);return json({owner:admin,chatOpen:v.settings.chatOpen,moderated:v.settings.moderated})}
 if(path==='/api/admin/moderators'){
 if(method==='GET')return json((await db.prepare('SELECT email FROM radio_moderators ORDER BY email').all()).results.map(x=>x.email));
 if(method==='PUT'||method==='DELETE'){
 const v=await input(req,1000);const email=String(v.email||'').trim().toLowerCase();requireValue(email.length<=254&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email),'Укажите почту модератора.');
 await db.prepare(method==='PUT'?'INSERT OR IGNORE INTO radio_moderators VALUES(?)':'DELETE FROM radio_moderators WHERE email=?').bind(email).run();return json({ok:true})}
 }
}
 if(path==='/api/support'||path==='/api/admin/support'){
  const result=await supportRoute(req,env,{path,method,db,input,uuid,requireValue,now,json,u});if(result)return result;
 }
 const extension=await portalRoute(req,env,{db,path,method,u,current,input,requireValue,uuid,now,owner,isModerator});if(extension)return extension;
 if(method==='GET'&&['/api/config','/api/admin/config'].includes(path)){
  const config=await current(db);
  return json(path==='/api/admin/config'&&env.PASSWORD_ONLY?{...config,passwordOnly:true}:config)
 }
 if(method==='PUT'&&path==='/api/admin/config'){
 const body=await input(req,350000),s=validate(body.settings);requireValue(Number.isSafeInteger(body.revision)&&body.revision>=0,'Настройки устарели.',409);
 const old=body.revision,sql=old===0?'INSERT OR IGNORE INTO radio_settings(id,revision,value) VALUES(1,1,?)':'UPDATE radio_settings SET revision=revision+1,value=? WHERE id=1 AND revision=?';
 const values=old===0?[JSON.stringify(s)]:[JSON.stringify(s),old];const saved=await db.prepare(sql).bind(...values).run();
 requireValue(saved.meta.changes===1,'Настройки уже изменены в другом окне. Обновите страницу и повторите правку.',409);
 const config=state(s,old+1);return json(env.PASSWORD_ONLY?{...config,passwordOnly:true}:config)}
 if(method==='GET'&&path==='/api/chat'){
 const viewer=req.headers.get('x-chat-browser')||'';
 const before=u.searchParams.get('before');
 const paged=before!==null||u.searchParams.get('pages')==='1';
 const cursor=before===null?null:/^(\d{1,12})~([a-z0-9-]{1,90})$/i.exec(before);
 requireValue(before===null||cursor,'Некорректная страница чата.');
 const pageSize=60;
 const items=await db.prepare(`SELECT m.id,m.author,m.body,m.created,m.image,m.official,m.reply_to,
  p.author AS reply_author,substr(p.body,1,100) AS reply_excerpt,
  (SELECT count(*) FROM radio_chat_likes WHERE message_id=m.id) AS likes,
  EXISTS(SELECT 1 FROM radio_chat_likes WHERE message_id=m.id AND browser=?) AS liked
  FROM radio_messages m LEFT JOIN radio_messages p ON p.id=m.reply_to AND p.status='published'
  WHERE m.status='published' ${cursor?'AND (m.created,m.id)<(?,?)':''}
  ORDER BY m.created DESC,m.id DESC LIMIT ?`).bind(
   viewer,...(cursor?[Number(cursor[1]),cursor[2]]:[]),pageSize+Number(paged)
  ).all();
 const rows=items.results.slice(0,pageSize).reverse();
 if(!paged)return json(rows);
 const first=rows[0];
 return json({items:rows,next:items.results.length>pageSize?first.created+'~'+first.id:null})}
 if(method==='PUT'&&path==='/api/chat/like'){
 const v=await input(req,1000);
 requireValue(uuid(v.id)&&uuid(v.browser)&&typeof v.liked==='boolean','Некорректная реакция.');
 const message=await db.prepare("SELECT 1 FROM radio_messages WHERE id=? AND status='published'").bind(v.id).first();
 requireValue(message,'Сообщение недоступно.',404);
 if(v.liked)await db.prepare('INSERT OR IGNORE INTO radio_chat_likes(message_id,browser) VALUES(?,?)').bind(v.id,v.browser).run();
 else await db.prepare('DELETE FROM radio_chat_likes WHERE message_id=? AND browser=?').bind(v.id,v.browser).run();
 return json({ok:true})}
 if(method==='POST'&&path==='/api/chat'){
 const v=await input(req,4500);requireValue(uuid(v.id)&&uuid(v.browser)&&typeof v.author==='string'&&typeof v.body==='string','Заполните имя и сообщение.');
 const author=v.author.trim(),body=v.body.trim();requireValue(author&&body&&author.length<=60&&body.length<=1000,'Имя — до 60, сообщение — до 1000 символов.');
 const prev=await db.prepare('SELECT status FROM radio_messages WHERE id=? AND browser=?').bind(v.id,v.browser).first();if(prev)return json(prev);
 const {settings:s,active}=await current(db);requireValue(s.chatOpen&&s.profiles[active].visible.includes('chat'),'Приём сообщений закрыт.',403);
 const reply=v.replyTo??'';
 if(reply!=='')requireValue(uuid(reply)&&await db.prepare("SELECT 1 FROM radio_messages WHERE id=? AND status='published'").bind(reply).first(),'Сообщение для ответа недоступно.',404);
 const image='';requireValue(!v.image,'Чат принимает только текст.');
 const t=now(),status=s.moderated||image?'pending':'published';
 const ins=await db.prepare('INSERT OR IGNORE INTO radio_messages(id,browser,author,body,status,created,changed,image,reply_to) SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM radio_messages WHERE browser=? AND created>?)<5').bind(v.id,v.browser,author,body,status,t,t,image,reply,v.browser,t-60).run();requireValue(ins.meta.changes===1,'Слишком много сообщений. Попробуйте через минуту.',429);return json({status},201)}
 if(method==='GET'&&path==='/api/admin/chat'){
 const status=u.searchParams.get('status')||'pending';requireValue(statuses.includes(status),'Недопустимый статус.');
 const cursor=u.searchParams.get('before')||'99999999999~z';const [stamp,id]=cursor.split('~');requireValue(/^\d{1,12}$/.test(stamp)&&/^[a-z0-9-]{1,90}$/i.test(id),'Некорректная страница.');
 const [rows,counts]=await db.batch([db.prepare('SELECT id,author,body,created,status,image,official,reply_to FROM radio_messages WHERE status=? AND (created<? OR (created=? AND id<?)) ORDER BY created DESC,id DESC LIMIT 51').bind(status,+stamp,+stamp,id),db.prepare('SELECT status,count(*) n FROM radio_messages GROUP BY status')]);const items=rows.results.slice(0,50),last=items.at(-1);return json({items,counts:Object.fromEntries(counts.results.map(r=>[r.status,r.n])),next:rows.results.length>50?last.created+'~'+last.id:null})}
 if(method==='PATCH'&&path==='/api/admin/chat'){
 const v=await input(req,1000);requireValue(uuid(v.id)&&statuses.includes(v.from)&&statuses.includes(v.status),'Некорректное решение.');
 const result=await db.prepare('UPDATE radio_messages SET status=?,changed=? WHERE id=? AND status=?').bind(v.status,now(),v.id,v.from).run();requireValue(result.meta.changes===1,'Сообщение уже обработано.',409);return json({ok:true})}
 if(method==='POST'&&path==='/api/events'){
 const body=await input(req,30000);requireValue(uuid(body.browser)&&Array.isArray(body.events)&&body.events.length>0&&body.events.length<=50,'Некорректная группа событий.');
 const t=now();const queries=body.events.map(e=>{requireValue(uuid(e.id)&&({block_view:BLOCKS,block_click:BLOCKS,block_time:BLOCKS,visit:['site'],play:['demo','stream'],listen:['demo','stream'],round:['quiz','grill','descent','hunt'],finish:['quiz','grill','descent','hunt']}[e.kind]||[]).includes(e.subject),'Некорректное событие.');
 const q=e.quantity??0;requireValue(Number.isInteger(q)&&q>=0&&q<=(['listen','block_time'].includes(e.kind)?65:e.kind==='finish'&&['grill','descent','hunt'].includes(e.subject)?1:0),'Некорректная величина.');
 const time=Number.isInteger(e.time)?Math.min(t,Math.max(t-86400,e.time)):t;
 return db.prepare('INSERT OR IGNORE INTO radio_events VALUES(?,?,?,?,?,?)').bind(e.id,body.browser,e.kind,e.subject,q,time)});
 await db.batch(queries);return json({ok:true})}
 if(method==='GET'&&path==='/api/admin/report')return json(await report(db,u.searchParams.get('from')||'',u.searchParams.get('to')||''));
 return json({error:'Страница не найдена.'},404)
}
export default{async fetch(request,env){try{return await route(request,env)}catch(e){const expected=e instanceof Problem||e instanceof MediaUploadError;if(!expected)console.error('radio-api',new URL(request.url).pathname,e.message);return json({error:expected?e.message:'Не удалось получить данные. Повторите попытку.'},e.status||500)}}};
