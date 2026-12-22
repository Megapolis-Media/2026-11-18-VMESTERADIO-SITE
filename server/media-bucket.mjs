import {mkdir,mkdtemp,open,readFile,readdir,rename,rm,stat,statfs,unlink,writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {Readable} from 'node:stream';
import {join,dirname} from 'node:path';

const gibibyte = 1024 ** 3;

export class MediaStorageFull extends Error {}

function byteLimit(value, fallback, minimum) {
 const limit = Number(value ?? fallback);
 if (!Number.isSafeInteger(limit) || limit < minimum) throw Error('Invalid media storage limit.');
 return limit;
}

// The app runs one HTTP process. Serialize checks and writes so concurrent
// requests cannot reserve the same space. Count files already on the volume.
export function localBucket(root, options = {}){
 const limit = byteLimit(options.maxBytes, 2 * gibibyte, 1);
 const reserve = byteLimit(options.minFreeBytes, gibibyte, 0);
 let writes = Promise.resolve();

 async function availableBytes() {
  await mkdir(root, {recursive:true});
  const {bavail, bsize} = await statfs(root, {bigint:true});
  const diskBytes = bavail * bsize - BigInt(reserve);
  let used = 0;
  for (const entry of await readdir(root, {recursive:true, withFileTypes:true})) {
   if (!entry.isFile()) continue;
   try { used += (await stat(join(entry.parentPath, entry.name))).size; }
   catch (error) { if (error.code !== 'ENOENT') throw error; }
   if (used >= limit) return 0;
  }
  return Math.max(0,Number(diskBytes < BigInt(limit-used) ? diskBytes : BigInt(limit-used)));
 }
 async function assertCapacity(bytes = 1) {if(await availableBytes()<bytes)throw new MediaStorageFull()}

 async function put(key, bytes, meta) {
  const file = join(root, key);
  const metadata = JSON.stringify(meta);
  await assertCapacity(bytes.byteLength + Buffer.byteLength(metadata));
  await mkdir(dirname(file), {recursive:true});
  const created = [];
  try {
   for (const [path, content] of [[file, bytes], [file + '.json', metadata]]) {
    const handle = await open(path, 'wx');
    created.push(path);
    try { await handle.writeFile(content); } finally { await handle.close(); }
   }
  } catch (error) {
   await Promise.allSettled(created.map(path => unlink(path)));
   throw error;
  }
 }

 // Staging stays on the persistent filesystem. Files are visible through /media/
 // only after metadata and a UUID name are committed, with no second memory copy.
 async function stage(action){
  await assertCapacity();
  const folder=await mkdtemp(join(root,'.upload-'));
  try{return await action(folder)}finally{await rm(folder,{recursive:true,force:true})}
 }
 function putFile(key, source, meta){
  const next=writes.then(async()=>{
   const file=join(root,key),metadata=JSON.stringify(meta);
   await assertCapacity(Buffer.byteLength(metadata));
   await writeFile(file+'.json',metadata,{flag:'wx',mode:0o600});
   try{await rename(source,file)}
   catch(error){await unlink(file+'.json').catch(()=>{});throw error}
  });
  writes=next.catch(()=>{});return next;
 }
 return {
  assertCapacity,availableBytes,stage,putFile,
  put(key, bytes, meta){
   const next = writes.then(() => put(key, bytes, meta));
   writes = next.catch(() => {});
   return next;
  },
  async get(key,options={}){
   const path=join(root,key);
   try{
    const [{size},meta]=await Promise.all([stat(path),readFile(path+'.json','utf8').then(JSON.parse)]);
    const type=meta.httpMetadata.contentType;
    const match=/^bytes=(\d*)-(\d*)$/.exec(options.range?.get('range')||'');
    let range;
    if(match&&(match[1]||match[2])){
     const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
     const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
     if(start<=end&&start<size)range={offset:start,length:end-start+1};
    }
    return {size,range,invalidRange:options.range?.has('range')&&!range,httpEtag:'"'+key+'"',writeHttpMetadata:h=>h.set('Content-Type',type),
     get body(){return Readable.toWeb(createReadStream(path,range?{start:range.offset,end:range.offset+range.length-1}:{}))}};
   }catch(error){if(error.code==='ENOENT')return null;throw error}
  }
 };
}
