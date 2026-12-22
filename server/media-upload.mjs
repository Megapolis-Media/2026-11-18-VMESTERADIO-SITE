import {execFile} from 'node:child_process';
import {open,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {MediaStorageFull} from './media-bucket.mjs';

export const MAX_EDITOR_IMAGE_DOCUMENT_BYTES=20*1024*1024;
export const MEDIA_REQUEST_TIMEOUT_MS=120*60*1000;
const run=promisify(execFile);
const fullMessage='Медиахранилище заполнено. Файл не загружен.';
const image={
 extension:'webp',type:'image/webp',
 args:['-map','0:v:0','-frames:v','1',
  '-vf',"scale=w='min(iw,1600)':h='min(ih,1600)':force_original_aspect_ratio=decrease",
  '-c:v','libwebp','-quality','80','-f','webp'],
};
const audio={
 extension:'mp3',type:'audio/mpeg',large:true,
 args:['-map','0:a:0','-c:a','libmp3lame','-b:a','96k','-ar','44100','-ac','2','-f','mp3'],
};
const video={
 extension:'mp4',type:'video/mp4',large:true,
 // Standard browser-compatible H.264/AAC. Preserve DAR and use faststart for playback before download completes.
 args:['-map','0:v:0','-map','0:a:0?', '-sn','-dn',
  '-vf',"scale=w='min(iw,1920)':h='min(ih,1080)':force_original_aspect_ratio=decrease:force_divisible_by=2",
  '-c:v','libx264','-preset','veryfast','-crf','22','-profile:v','main','-pix_fmt','yuv420p',
  '-c:a','aac','-b:a','128k','-ac','2','-ar','48000','-movflags','+faststart','-f','mp4'],
};
const formats=new Map([
 ['image/jpeg',{demuxer:'jpeg_pipe',output:image}],
 ['image/png',{demuxer:'png_pipe',output:image}],
 ['image/webp',{demuxer:'webp_pipe',output:image}],
 ['audio/mpeg',{demuxer:'mp3',output:audio}],
 ['audio/mp4',{demuxer:'mov',output:audio}],
 ['audio/x-m4a',{demuxer:'mov',output:audio}],
 ['audio/m4a',{demuxer:'mov',output:audio}],
 ['video/mp4',{demuxer:'mov',output:video}],
 ['video/quicktime',{demuxer:'mov',output:video}],
 ['video/webm',{demuxer:'matroska,webm',output:video}],
 ['application/pdf',{extension:'pdf',type:'application/pdf'}],
]);
let uploading=false;

export class MediaUploadError extends Error {
 constructor(status,message){super(message);this.status=status}
}

const tooLarge=()=>new MediaUploadError(413,'Изображение или документ больше 20 МБ.');
const storageFull=error=>error instanceof MediaStorageFull||['ENOSPC','EDQUOT'].includes(error.code);

async function consume(request,capacity,limited,append){
 const reader=request.body?.getReader();
 let size=0,done=false;
 try{
  if(reader)for(;;){
   const part=await reader.read();
   if(part.done){done=true;break}
   request.signal.throwIfAborted();
   size+=part.value.byteLength;
   if(limited&&size>MAX_EDITOR_IMAGE_DOCUMENT_BYTES)throw tooLarge();
   if(size>capacity)throw new MediaStorageFull();
   await append(part.value);
  }
  if(!size)throw new MediaUploadError(400,'Пустой файл.');
  return size;
 }finally{if(reader){if(!done)void reader.cancel().catch(()=>{});else reader.releaseLock()}}
}

async function convert(source,result,{demuxer,output},budget,signal){
 if(budget<1)throw new MediaStorageFull();
 try{
  await run('ffmpeg',[
   '-nostdin','-hide_banner','-loglevel','error','-xerror','-max_alloc','67108864',
   '-threads','1','-filter_threads','1','-protocol_whitelist','file','-f',demuxer,
   '-i',source,'-map_metadata','-1','-map_chapters','-1','-threads','1',
   ...output.args,'-fs',String(budget),result,
  ],{timeout:output.large?MEDIA_REQUEST_TIMEOUT_MS:30000,killSignal:'SIGKILL',maxBuffer:128*1024,signal,windowsHide:true});
 }catch(error){
  if(error.code==='ENOENT')throw new MediaUploadError(503,'Обработка медиа пока недоступна.');
  if(error.killed)throw new MediaUploadError(422,'Файл не удалось обработать за отведённое время.');
  if(storageFull(error)||/no space left on device|disk quota exceeded/i.test(error.stderr||''))throw new MediaStorageFull();
  if(signal.aborted)signal.throwIfAborted();
  throw new MediaUploadError(422,'Не удалось обработать медиа. Проверьте формат файла.');
 }
 const {size}=await stat(result);
 if(!size)throw new MediaUploadError(422,'Не удалось обработать медиа. Проверьте формат файла.');
 // ffmpeg may stop slightly below -fs after finalizing container metadata.
 // A recording near the storage boundary must fail, not be published truncated.
 if(output.large&&size>=budget-Math.min(2*1024*1024,Math.floor(budget/8)))throw new MediaStorageFull();
 if(size>budget)throw output.large?new MediaStorageFull():tooLarge();
}

export async function uploadMedia(request,bucket){
 const format=formats.get(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase());
 if(!format)throw new MediaUploadError(415,'Поддерживаются MP3, M4A, MP4, MOV, WebM, JPG, PNG, WebP и PDF.');
 const limited=!format.output?.large;
 const length=Number(request.headers.get('Content-Length')||0);
 if(limited&&length>MAX_EDITOR_IMAGE_DOCUMENT_BYTES)throw tooLarge();
 const out=format.output||format,key=crypto.randomUUID()+'.'+out.extension;
 const metadata={httpMetadata:{contentType:out.type}};
 try{
  if(!format.output){
   // Non-media documents retain the small, existing request limit.
   await bucket.assertCapacity?.(Math.max(1,length));
   const parts=[];
   const size=await consume(request,MAX_EDITOR_IMAGE_DOCUMENT_BYTES,true,part=>parts.push(part));
   await bucket.put(key,Buffer.concat(parts,size),metadata);
  }else{
   if(uploading)throw new MediaUploadError(503,'Другой файл ещё обрабатывается. Повторите попытку.');
   uploading=true;
   try{
    await bucket.stage(async folder=>{
     const capacity=await bucket.availableBytes();
     if(!capacity||length>capacity)throw new MediaStorageFull();
     const source=join(folder,'input'),result=join(folder,'output.'+out.extension);
     const handle=await open(source,'wx',0o600);
     try{
      await consume(request,capacity,limited,async part=>{
       let offset=0;
       while(offset<part.length){const {bytesWritten}=await handle.write(part,offset,part.length-offset);offset+=bytesWritten}
      });
     }finally{await handle.close()}
     const available=await bucket.availableBytes();
     const budget=Math.min(available,limited?MAX_EDITOR_IMAGE_DOCUMENT_BYTES:Infinity);
     await convert(source,result,format,budget,request.signal);
     request.signal.throwIfAborted();
     await bucket.putFile(key,result,metadata);
    });
   }finally{uploading=false}
  }
  return '/media/'+key;
 }catch(error){
  if(storageFull(error))throw new MediaUploadError(507,fullMessage);
  throw error;
 }
}
