import crypto from 'crypto';
import webp from 'node-webpmux';
import config from '../config.js';

/**
 * Suntik metadata EXIF WhatsApp (packname & author) ke dalam buffer WebP.
 */
export async function addStickerExif(
  webpBuffer,
  {
    packname = config.sticker.packname,
    author = config.sticker.author,
    emojis = ['✨'],
  } = {}
) {
  try {
    const img = new webp.Image();
    await img.load(webpBuffer);

    const metadata = {
      'sticker-pack-id': crypto.randomBytes(16).toString('hex'),
      'sticker-pack-name': packname,
      'sticker-pack-publisher': author,
      emojis,
    };

    const exifAttr = Buffer.from([
      0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00,
      0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x16, 0x00, 0x00, 0x00,
    ]);

    const jsonBuffer = Buffer.from(JSON.stringify(metadata), 'utf-8');
    const exif = Buffer.concat([exifAttr, jsonBuffer]);
    exif.writeUIntLE(jsonBuffer.length, 14, 4);

    img.exif = exif;
    return await img.save(null);
  } catch (err) {
    // Jika EXIF gagal disuntik, kembalikan WebP asal supaya sticker tetap dihantar
    console.warn('[EXIF Warning]: Gagal menyuntik metadata EXIF:', err?.message || err);
    return webpBuffer;
  }
}
