import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename, join} from 'node:path';
import test from 'node:test';
import {promisify} from 'node:util';
import api from '../server/api.mjs';
import {openDatabase} from '../server/database.mjs';
import {localBucket} from '../server/media-bucket.mjs';
import {uploadMedia} from '../server/media-upload.mjs';

const exec = promisify(execFile);
const owner = 'owner@example.invalid';
const metadata = {httpMetadata: {contentType: 'application/pdf'}};
const metadataSize = Buffer.byteLength(JSON.stringify(metadata));
const request = (type, bytes) => new Request('https://radio.example.invalid/api/admin/media', {
  method: 'POST',
  headers: {'Content-Type': type, 'oai-authenticated-user-email': owner},
  body: bytes,
});

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'radio-media-test-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  return directory;
}

test('quota includes files already on disk and rejects concurrent excess writes without partial files', async t => {
  const root = await fixture(t);
  await mkdir(join(root, 'chat'));
  await writeFile(join(root, 'chat', 'legacy.jpg'), Buffer.alloc(20));
  const size = 20;
  const bucket = localBucket(root, {maxBytes: 20 + size + metadataSize, minFreeBytes: 0});
  const db = openDatabase();
  t.after(() => db.close());
  const env = {DB: db, RADIO_ADMIN_EMAIL: owner, BUCKET: bucket};
  const responses = await Promise.all(
    Array.from({length: 2}, () => api.fetch(request('application/pdf', Buffer.alloc(size)), env)),
  );
  assert.deepEqual(responses.map(response => response.status).sort(), [201, 507]);
  const rejection = await responses.find(response => response.status === 507).json();
  assert.match(rejection.error, /хранилище заполнено/i);
  const stored = await responses.find(response => response.status === 201).json();
  assert.deepEqual((await readdir(root)).sort(), [basename(stored.url), basename(stored.url) + '.json', 'chat'].sort());
  const afterRestart = localBucket(root, {maxBytes: 20 + size + metadataSize, minFreeBytes: 0});
  await assert.rejects(uploadMedia(request('application/pdf', Buffer.alloc(1)), afterRestart), {status: 507});
});

test('requests stop before file processing when free filesystem space is below the reserve', async t => {
  const root = await fixture(t);
  const bucket = localBucket(root, {minFreeBytes: Number.MAX_SAFE_INTEGER});
  await assert.rejects(uploadMedia(request('image/png', Buffer.alloc(1)), bucket), {status: 507});
  assert.deepEqual(await readdir(root), []);
});

test('large pictures and audio are saved in optimized formats without the original', async t => {
  const source = await fixture(t);
  const root = await fixture(t);
  const bucket = localBucket(root, {minFreeBytes: 0});
  const png = join(source, 'original.png');
  const mp3 = join(source, 'original.mp3');
  const m4a = join(source, 'original.m4a');
  const tone = ['-f', 'lavfi', '-i', 'sine=frequency=480:sample_rate=44100:duration=2'];
  const generate = args => exec('ffmpeg', ['-nostdin', '-loglevel', 'error', ...args], {windowsHide: true});
  await generate(['-f', 'lavfi', '-i', 'testsrc=size=2048x1024:rate=1', '-frames:v', '1',
    '-threads', '1', '-compression_level', '0', png]);
  await generate([...tone, '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '256k', mp3]);
  await generate([...tone, '-c:a', 'aac', '-b:a', '128k', m4a]);

  const picture = basename(await uploadMedia(request('image/png', await readFile(png)), bucket));
  const sound = basename(await uploadMedia(request('audio/mpeg', await readFile(mp3)), bucket));
  const convertedM4a = basename(await uploadMedia(request('audio/x-m4a', await readFile(m4a)), bucket));
  const probe = async name => JSON.parse((await exec('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=codec_name,width,height,bit_rate', '-of', 'json', join(root, name),
  ], {windowsHide: true})).stdout).streams[0];
  assert.match(picture, /\.webp$/);
  assert.match(sound, /\.mp3$/);
  assert.match(convertedM4a, /\.mp3$/);
  const {codec_name: imageCodec, width, height} = await probe(picture);
  assert.deepEqual([imageCodec, width, height], ['webp', 1600, 800]);
  const {codec_name: audioCodec, bit_rate: bitrate} = await probe(sound);
  assert.deepEqual([audioCodec, Number(bitrate)], ['mp3', 96000]);
  assert.equal((await probe(convertedM4a)).codec_name, 'mp3');
  assert.ok((await stat(join(root, picture))).size < (await stat(png)).size);
  assert.ok((await stat(join(root, sound))).size < (await stat(mp3)).size);
  assert.equal((await readdir(root)).length, 6);
  await assert.rejects(uploadMedia(request('image/png', Buffer.from('not an image')), bucket), {status: 422});
  await assert.rejects(uploadMedia(request('video/mp4', Buffer.from('unsupported')), bucket), {status: 415});
  assert.equal((await readdir(root)).length, 6);
});
