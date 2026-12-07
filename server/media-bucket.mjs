import {mkdir,readFile,writeFile,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {Readable} from 'node:stream';
import {join,dirname} from 'node:path';

// Server-generated keys; both metadata and media live in the persistent data volume.
export function localBucket(root){
 return {
  async put(key,bytes,meta){
   const file=join(root,key);
   await mkdir(dirname(file),{recursive:true});
   await writeFile(file,bytes);
   await writeFile(file+'.json',JSON.stringify(meta));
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
    return {size,range,httpEtag:'"'+key+'"',writeHttpMetadata:h=>h.set('Content-Type',type),
     get body(){return Readable.toWeb(createReadStream(path,range?{start:range.offset,end:range.offset+range.length-1}:{}))}};
   }catch(error){if(error.code==='ENOENT')return null;throw error}
  }
 };
}
