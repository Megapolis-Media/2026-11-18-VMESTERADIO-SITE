import {supportDestination,deliverTicket} from './support.mjs';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {mkdir,stat,readFile} from 'node:fs/promises';
import {resolve,extname,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import {localBucket} from './media-bucket.mjs';
import {MEDIA_REQUEST_TIMEOUT_MS} from './media-upload.mjs';
import {pipeline} from 'node:stream/promises';
import {openDatabase} from './database.mjs';
import {authenticate} from './auth.mjs';
import {createPasswordLogin,passwordLoginEnabled} from './password-login.mjs';
import {createSupportBridge} from './support-bridge.mjs';
import {supportConfiguration} from './support-platform.mjs';
import api from './api.mjs';

const root=resolve(fileURLToPath(new URL('../public/',import.meta.url)));
const types={'.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.pdf':'application/pdf','.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg','.mp4':'video/mp4','.woff2':'font/woff2'};
export async function createApplication(options={}){
 const origin=new URL(options.origin||process.env.PUBLIC_ORIGIN||'https://vmesteradio.ru').origin;
 const support=supportConfiguration({...(options.supportEnv??process.env),PUBLIC_ORIGIN:origin});
 const supportBridge=createSupportBridge(support?.origin===origin?support:null);
 const admin=options.admin||process.env.RADIO_ADMIN_EMAIL;
 if(!admin)throw Error('Set RADIO_ADMIN_EMAIL before starting the server.');
 const filename=options.database||process.env.DATABASE_PATH||'./data/radio.sqlite';
 const accounts=options.accounts||process.env.ACCOUNTS_FILE||'./data/accounts.json';
 const passwordOnly=options.passwordOnly??options.ownerPasswordOnly??passwordLoginEnabled();
 const passwordLogin=passwordOnly?createPasswordLogin({origin,admin,accounts}):null;
 await mkdir(dirname(resolve(filename)),{recursive:true});
 const bucket=localBucket(resolve(dirname(filename),'media'),{
  maxBytes:process.env.MEDIA_STORAGE_MAX_BYTES,
  minFreeBytes:process.env.MEDIA_STORAGE_MIN_FREE_BYTES,
 });
 const db=openDatabase(filename),attempts=new Map(),authCache=new Map();
 const destination=supportDestination(process.env.SUPPORT_FORWARD_URL,process.env.SUPPORT_FORWARD_TOKEN);
 const server=createServer(async(req,res)=>{
 try{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  const url=new URL(req.url,origin);
  if(url.origin!==origin){res.writeHead(400);res.end();return}
  if(await supportBridge(req,res,url))return;
  const adminPath=url.pathname.startsWith('/admin')||url.pathname.startsWith('/api/admin/');
  if(passwordLogin&&await passwordLogin.route(req,res,url))return;
  // Identity belongs to this server. Client-supplied identity headers are discarded.
  const headers=new Headers();
  for(const key of ['content-type','content-length','origin','range','x-chat-browser'])if(req.headers[key])headers.set(key,req.headers[key]);
  const session=passwordLogin?.session(req);
  const chatMedia=url.pathname.startsWith('/chatmedia/');
  if(passwordLogin&&(adminPath||chatMedia)){
   if(session)headers.set('oai-authenticated-user-email',session.email);
   if(adminPath){
    res.setHeader('Cache-Control','no-store');
    const isPage=url.pathname.startsWith('/admin')&&['GET','HEAD'].includes(req.method);
    if(isPage){
     const location=session?passwordLogin.adminPageDestination(session,url.pathname):passwordLogin.loginUrl(url.pathname+url.search);
     if(location){res.writeHead(303,{Location:location});res.end();return}
    }
    if(!session){
     res.writeHead(401,{'Content-Type':'application/json; charset=utf-8'});
     res.end(JSON.stringify({error:'Войдите на странице /admin/login.'}));return
    }
   }
  }
  if(!passwordLogin&&(adminPath||(chatMedia&&req.headers.authorization))){
   res.setHeader('Cache-Control','no-store');
    const auth=req.headers.authorization||'';
    const challenge={'WWW-Authenticate':'Basic realm="Vmeste Radio administration", charset="UTF-8"'};
    const address=req.socket.remoteAddress,now=Date.now(),record=attempts.get(address);
    if(record&&record.until>now&&record.failures>=20){res.writeHead(429,{'Retry-After':'600'});res.end('Too many login attempts. Try again later.');return}
    const cached=authCache.get(auth),validCache=cached&&cached.until>now;
    const email=validCache?cached.email:await authenticate(auth,accounts);
    if(!email){
     if(attempts.size>10000)attempts.clear();
     attempts.set(address,{failures:record?.until>now?record.failures+1:1,until:now+600000});
     res.writeHead(401,challenge);
     res.end('Sign in with the email and password provided by the site administrator.');return
    }
    attempts.delete(address);
    if(authCache.size>200)authCache.clear();
    if(!validCache)authCache.set(auth,{email,until:now+15000});headers.set('oai-authenticated-user-email',email);
   if(url.pathname==='/admin/login'){
    const target=url.searchParams.get('return_to');
    res.writeHead(303,{Location:target?.startsWith('/admin/')&&!target.startsWith('//')?target:'/admin/'});res.end();return
   }
  }
  if(url.pathname==='/healthz'){await db.prepare('SELECT count(*) n FROM radio_settings').first();res.setHeader('Content-Type','application/json');res.end('{"ok":true}');return}
  if(['/api/','/media/','/chatmedia/'].some(prefix=>url.pathname.startsWith(prefix))){
   const mediaUpload=url.pathname==='/api/admin/media'&&req.method==='POST';
   const abort=new AbortController();res.once('close',()=>abort.abort());
   let request;
   if(mediaUpload){
    // Construct the stream lazily: reject auth/format without buffering a media upload.
    const iterator=req.iterator({destroyOnReturn:false});
    const input=new ReadableStream({
     async pull(controller){const item=await iterator.next();if(item.done)controller.close();else controller.enqueue(item.value)},
     cancel(){void iterator.return().catch(()=>{});req.pause()}
    },{highWaterMark:0});
    request=new Request(url,{method:req.method,headers,signal:abort.signal,body:input,duplex:'half'});
   }else{
    const maxBytes=url.pathname==='/api/chat/image'?4*1024*1024:400000;
    const body=[];let size=0;
    const timeout=setTimeout(()=>{if(!req.complete)req.destroy()},30000).unref();
    try{
     for await(const chunk of req){size+=chunk.length;if(size>maxBytes){res.writeHead(413);res.end();return}body.push(chunk)}
    }finally{clearTimeout(timeout)}
    request=new Request(url,{method:req.method,headers,signal:abort.signal,body:body.length?Buffer.concat(body):undefined});
   }
   const reply=await api.fetch(request,{DB:db,SUPPORT_DESTINATION:Boolean(destination),BUCKET:bucket,RADIO_ADMIN_EMAIL:admin,ADMIN_ROLE:session?.role,PASSWORD_ONLY:passwordOnly});
   if(mediaUpload&&!req.readableEnded)res.setHeader('Connection','close');
   res.writeHead(reply.status,Object.fromEntries(reply.headers));if(reply.body)await pipeline(Readable.fromWeb(reply.body),res);else res.end();return
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{Allow:'GET, HEAD'});res.end();return}
  const pathname=decodeURIComponent(url.pathname);
  let path=resolve(root,'.'+pathname);
  if(path!==root&&!path.startsWith(root+sep)||pathname.split('/').some(p=>p.startsWith('.'))){res.writeHead(404);res.end();return}
  let info;try{info=await stat(path);if(info.isDirectory()){path=resolve(path,'index.html');info=await stat(path)}}catch{res.writeHead(404);res.end();return}
  if(!info.isFile()){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');
  const relativePath=path.slice(root.length+1).split(sep).join('/');
  if(/^legal\/(rules|consent|privacy)\.docx$/i.test(relativePath)){res.writeHead(404);res.end();return}
  if(/^legal\/(rules|consent|privacy)\.html$/i.test(relativePath)){
   const original=await readFile(path,'utf8');
   const html=original.replace(/<nav>[\s\S]*?<\/nav>/i,'<nav><a href="/#prize" aria-label="Назад к розыгрышу">← Назад</a></nav>');
   res.setHeader('Cache-Control','no-cache');res.end(req.method==='HEAD'?undefined:html);return
  }
  res.setHeader('Accept-Ranges','bytes');
  res.setHeader('Cache-Control',adminPath?'no-store':extname(path)==='.html'?'no-cache':'public, max-age=0, must-revalidate');
  const tag='"'+info.size.toString(16)+'-'+Math.floor(info.mtimeMs).toString(16)+'"';
  res.setHeader('ETag',tag);if(req.headers['if-none-match']===tag){res.writeHead(304);res.end();return}
  let begin=0,end=info.size-1,status=200;
  if(req.headers.range){
   const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
   if(range&&(range[1]||range[2])){begin=range[1]?Number(range[1]):Math.max(0,info.size-Number(range[2]));end=range[1]&&range[2]?Math.min(end,Number(range[2])):end}
   if(!range||(!range[1]&&!range[2])||begin>end||begin>=info.size||!Number.isSafeInteger(begin)||!Number.isSafeInteger(end)){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return}
   status=206;res.setHeader('Content-Range','bytes '+begin+'-'+end+'/'+info.size)
  }
  res.setHeader('Content-Length',info.size?end-begin+1:0);res.writeHead(status);
  if(req.method==='HEAD'||!info.size){res.end();return}
  await pipeline(createReadStream(path,{start:begin,end}),res);
 }catch(error){
  if(error.code==='ERR_STREAM_PREMATURE_CLOSE')return;
  console.error('Request failed',error.message);
  if(!res.headersSent)res.writeHead(500);res.end()
 }});
 server.requestTimeout=MEDIA_REQUEST_TIMEOUT_MS;server.headersTimeout=10000;
 if(destination){
  let active=false;
  const timer=setInterval(async()=>{
   if(active)return;active=true;
   try{await deliverTicket(db,destination)}catch{console.error('Support delivery queue unavailable')}finally{active=false}
  },2000);
  timer.unref();server.once('close',()=>clearInterval(timer));
 }
 return {server,db}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const app=await createApplication();
 app.server.listen(Number(process.env.PORT||8080),process.env.HOST||'127.0.0.1',()=>console.log('Vmeste Radio is listening.'));
 for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{app.server.close(()=>{app.db.close();process.exit(0)});setTimeout(()=>process.exit(1),10000).unref()})
}
