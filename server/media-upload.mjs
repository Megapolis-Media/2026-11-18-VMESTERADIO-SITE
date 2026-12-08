import {execFile} from 'node:child_process';
import {mkdtemp, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {MediaStorageFull} from './media-bucket.mjs';

export const MAX_MEDIA_UPLOAD_BYTES = 20 * 1024 * 1024;
const run = promisify(execFile);
const fullMessage = 'Медиахранилище заполнено. Файл не загружен.';
const image = {
  extension: 'webp',
  type: 'image/webp',
  args: ['-map', '0:v:0', '-frames:v', '1',
    '-vf', "scale=w='min(iw,1600)':h='min(ih,1600)':force_original_aspect_ratio=decrease",
    '-c:v', 'libwebp', '-quality', '80', '-f', 'webp'],
};
const audio = {
  extension: 'mp3',
  type: 'audio/mpeg',
  args: ['-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', '96k', '-ar', '44100', '-ac', '2', '-f', 'mp3'],
};
const formats = new Map([
  ['image/jpeg', {demuxer: 'jpeg_pipe', output: image}],
  ['image/png', {demuxer: 'png_pipe', output: image}],
  ['image/webp', {demuxer: 'webp_pipe', output: image}],
  ['audio/mpeg', {demuxer: 'mp3', output: audio}],
  ['audio/mp4', {demuxer: 'mov', output: audio}],
  ['audio/x-m4a', {demuxer: 'mov', output: audio}],
  ['application/pdf', {extension: 'pdf', type: 'application/pdf'}],
]);
let converting = false;

export class MediaUploadError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function uploadBytes(request) {
  const reader = request.body?.getReader();
  const parts = [];
  let size = 0;
  if (reader) {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_MEDIA_UPLOAD_BYTES) {
        await reader.cancel();
        throw new MediaUploadError(413, 'Файл больше 20 МБ.');
      }
      parts.push(value);
    }
  }
  if (!size) throw new MediaUploadError(400, 'Пустой файл.');
  return Buffer.concat(parts, size);
}

function storageFull(error) {
  return error instanceof MediaStorageFull || ['ENOSPC', 'EDQUOT'].includes(error.code);
}

async function compress(bytes, {demuxer, output}, signal) {
  if (converting) throw new MediaUploadError(503, 'Другой файл ещё обрабатывается. Повторите попытку.');
  converting = true;
  let folder;
  try {
    folder = await mkdtemp(join(tmpdir(), 'radio-upload-'));
    const input = join(folder, 'input');
    const result = join(folder, 'output.' + output.extension);
    await writeFile(input, bytes, {mode: 0o600});
    try {
      await run('ffmpeg', [
        '-nostdin', '-hide_banner', '-loglevel', 'error', '-xerror', '-max_alloc', '67108864',
        '-threads', '1', '-filter_threads', '1', '-protocol_whitelist', 'file', '-f', demuxer,
        '-i', input, '-map_metadata', '-1', '-map_chapters', '-1', '-threads', '1',
        ...output.args, '-fs', String(MAX_MEDIA_UPLOAD_BYTES + 1), result,
      ], {timeout: 30000, killSignal: 'SIGKILL', maxBuffer: 128 * 1024, signal, windowsHide: true});
    } catch (error) {
      if (error.code === 'ENOENT') throw new MediaUploadError(503, 'Обработка медиа пока недоступна.');
      if (error.killed) throw new MediaUploadError(422, 'Файл не удалось обработать за отведённое время.');
      if (storageFull(error) || /no space left on device|disk quota exceeded/i.test(error.stderr || '')) {
        throw new MediaUploadError(507, fullMessage);
      }
      throw new MediaUploadError(422, 'Не удалось обработать медиа. Проверьте формат файла.');
    }
    const {size} = await stat(result);
    if (!size) throw new MediaUploadError(422, 'Не удалось обработать медиа. Проверьте формат файла.');
    if (size > MAX_MEDIA_UPLOAD_BYTES) throw new MediaUploadError(413, 'После обработки файл больше 20 МБ.');
    return {...output, bytes: await readFile(result)};
  } finally {
    try { if (folder) await rm(folder, {recursive: true, force: true}); }
    finally { converting = false; }
  }
}

export async function uploadMedia(request, bucket) {
  const format = formats.get(request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase());
  if (!format) throw new MediaUploadError(415, 'Поддерживаются MP3, M4A, JPG, PNG, WebP и PDF.');
  if (Number(request.headers.get('Content-Length') || 0) > MAX_MEDIA_UPLOAD_BYTES) {
    throw new MediaUploadError(413, 'Файл больше 20 МБ.');
  }
  try {
    await bucket.assertCapacity?.();
    const bytes = await uploadBytes(request);
    const file = format.output ? await compress(bytes, format, request.signal) : {...format, bytes};
    request.signal.throwIfAborted();
    const key = crypto.randomUUID() + '.' + file.extension;
    await bucket.put(key, file.bytes, {httpMetadata: {contentType: file.type}});
    return '/media/' + key;
  } catch (error) {
    if (storageFull(error)) throw new MediaUploadError(507, fullMessage);
    throw error;
  }
}
