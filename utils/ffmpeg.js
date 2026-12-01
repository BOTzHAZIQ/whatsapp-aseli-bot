import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import config from '../config.js';

const execFileAsync = promisify(execFile);

function ensureTempDir() {
  if (!fs.existsSync(config.tempDir)) {
    fs.mkdirSync(config.tempDir, { recursive: true });
  }
}

function createTempPath(ext) {
  ensureTempDir();
  const id = crypto.randomBytes(8).toString('hex');
  return path.join(config.tempDir, `${Date.now()}_${id}.${ext}`);
}

function safeUnlink(...paths) {
  for (const p of paths) {
    if (p && fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {
        // abaikan ralat pembersihan
      }
    }
  }
}

async function runFfmpeg(args) {
  try {
    return await execFileAsync('ffmpeg', args, { windowsHide: true, maxBuffer: 20 * 1024 * 1024 });
  } catch (error) {
    const stderr = error?.stderr ? `\n${error.stderr.slice(-500)}` : '';
    throw new Error(`FFmpeg gagal dijalankan: ${error.message}${stderr}`);
  }
}

/**
 * Semak maklumat stream (ada audio atau tidak & durasi video) menggunakan ffprobe.
 */
export async function probeMedia(inputPath) {
  try {
    const { stdout } = await execFileAsync(
      'ffprobe',
      [
        '-v', 'error',
        '-show_entries', 'stream=codec_type:format=duration',
        '-of', 'json',
        inputPath,
      ],
      { windowsHide: true }
    );
    const info = JSON.parse(stdout || '{}');
    const streams = Array.isArray(info.streams) ? info.streams : [];
    const hasAudio = streams.some((s) => s.codec_type === 'audio');
    const hasVideo = streams.some((s) => s.codec_type === 'video');
    const duration = Number.parseFloat(info.format?.duration || '0') || 0;
    return { hasAudio, hasVideo, duration };
  } catch {
    return { hasAudio: true, hasVideo: true, duration: 0 };
  }
}

/**
 * Tukar gambar (JPG/PNG/WebP) kepada sticker WebP 512x512 lutsinar.
 */
export async function imageToWebp(inputBuffer, ext = 'jpg') {
  const inputPath = createTempPath(ext);
  const outputPath = createTempPath('webp');

  try {
    fs.writeFileSync(inputPath, inputBuffer);
    await runFfmpeg([
      '-y',
      '-i', inputPath,
      '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
      '-vcodec', 'libwebp',
      '-lossless', '0',
      '-compression_level', '6',
      '-q:v', '80',
      '-preset', 'picture',
      '-an',
      '-fps_mode', 'passthrough',
      outputPath,
    ]);

    return fs.readFileSync(outputPath);
  } finally {
    safeUnlink(inputPath, outputPath);
  }
}

/**
 * Tukar video pendek kepada animated WebP sticker 512x512 (dioptimumkan bawah 950KB).
 */
export async function videoToWebp(inputBuffer, { maxDuration = 8, ext = 'mp4' } = {}) {
  const inputPath = createTempPath(ext);
  const outputPath = createTempPath('webp');

  try {
    fs.writeFileSync(inputPath, inputBuffer);

    const presets = [
      { fps: 15, quality: 55, duration: maxDuration },
      { fps: 12, quality: 40, duration: Math.min(maxDuration, 7) },
      { fps: 10, quality: 28, duration: Math.min(maxDuration, 6) },
    ];

    let resultBuffer = null;
    for (const preset of presets) {
      await runFfmpeg([
        '-y',
        '-i', inputPath,
        '-t', String(preset.duration),
        '-vf', `fps=${preset.fps},scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000`,
        '-vcodec', 'libwebp',
        '-loop', '0',
        '-preset', 'default',
        '-compression_level', '6',
        '-q:v', String(preset.quality),
        '-an',
        '-fps_mode', 'passthrough',
        outputPath,
      ]);

      resultBuffer = fs.readFileSync(outputPath);
      if (resultBuffer.length <= 950 * 1024) {
        break;
      }
    }

    return resultBuffer;
  } finally {
    safeUnlink(inputPath, outputPath);
  }
}

/**
 * Tukar video beraudio kepada pasangan Animated WebP + Audio Ogg/Opus
 * untuk WhatsApp Animated Sound Sticker (StickerMessage field 26).
 */
export async function videoToSoundStickerAssets(inputBuffer, { maxDuration = 8, ext = 'mp4' } = {}) {
  const inputPath = createTempPath(ext);
  const webpPath = createTempPath('webp');
  const audioPath = createTempPath('ogg');

  try {
    fs.writeFileSync(inputPath, inputBuffer);

    const mediaInfo = await probeMedia(inputPath);
    if (!mediaInfo.hasAudio) {
      throw new Error('NO_AUDIO_STREAM');
    }

    const effectiveDuration =
      mediaInfo.duration > 0 ? Math.min(mediaInfo.duration, maxDuration) : maxDuration;

    // 1. Jana Animated WebP (dioptimumkan agar sesuai dengan had saiz WhatsApp)
    const presets = [
      { fps: 15, quality: 50, duration: effectiveDuration },
      { fps: 12, quality: 35, duration: Math.min(effectiveDuration, 7) },
      { fps: 10, quality: 25, duration: Math.min(effectiveDuration, 6) },
    ];

    let webpBuffer = null;
    let finalDuration = effectiveDuration;

    for (const preset of presets) {
      finalDuration = preset.duration;
      await runFfmpeg([
        '-y',
        '-i', inputPath,
        '-t', String(preset.duration),
        '-vf', `fps=${preset.fps},scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000`,
        '-vcodec', 'libwebp',
        '-loop', '0',
        '-preset', 'default',
        '-compression_level', '6',
        '-q:v', String(preset.quality),
        '-an',
        '-fps_mode', 'passthrough',
        webpPath,
      ]);

      webpBuffer = fs.readFileSync(webpPath);
      if (webpBuffer.length <= 900 * 1024) {
        break;
      }
    }

    // 2. Ekstrak audio Ogg/Opus yang selari dengan durasi animasi
    await runFfmpeg([
      '-y',
      '-i', inputPath,
      '-t', String(finalDuration),
      '-vn',
      '-c:a', 'libopus',
      '-b:a', '64k',
      '-vbr', 'on',
      '-compression_level', '10',
      '-ar', '48000',
      '-ac', '1',
      '-f', 'ogg',
      audioPath,
    ]);

    const audioBuffer = fs.readFileSync(audioPath);

    return {
      webpBuffer,
      audioBuffer,
      durationSeconds: Math.max(1, Math.round(finalDuration)),
    };
  } finally {
    safeUnlink(inputPath, webpPath, audioPath);
  }
}
