import config from '../config.js';
import { addStickerExif } from '../utils/exif.js';
import { imageToWebp, videoToWebp } from '../utils/ffmpeg.js';
import { downloadMediaBuffer, getMediaFromMessage } from '../utils/media.js';

export default {
  name: 'sticker',
  aliases: ['s'],
  category: 'Media & Sticker',
  usage: `${config.prefix}s / ${config.prefix}sticker`,
  description: 'Tukar gambar atau video pendek yang dihantar/dibalas kepada sticker WhatsApp.',
  async execute({ sock, msg, remoteJid }) {
    const media = getMediaFromMessage(msg, ['image', 'video']);

    if (!media) {
      await sock.sendMessage(
        remoteJid,
        {
          text: [
            `🖼️ *Cara guna Sticker Maker:*`,
            `1. Hantar gambar atau video pendek dengan kapsyen *${config.prefix}s* atau *${config.prefix}sticker*`,
            `2. Atau balas (reply) mana-mana gambar/video dengan *${config.prefix}s*`,
          ].join('\n'),
        },
        { quoted: msg }
      );
      return;
    }

    if (media.type === 'video' && (media.mediaMsg.seconds || 0) > 15) {
      await sock.sendMessage(
        remoteJid,
        { text: '⚠️ Video terlalu panjang! Sila hantar video pendek (maksimum 15 saat; akan dipotong kepada 8 saat untuk sticker).' },
        { quoted: msg }
      );
      return;
    }

    try {
      await sock.sendMessage(remoteJid, {
        react: { text: '⏳', key: msg.key },
      }).catch(() => {});

      const buffer = await downloadMediaBuffer(media.mediaMsg, media.type);

      let webpBuffer;
      if (media.type === 'image') {
        const ext = media.mimetype.includes('png') ? 'png' : 'jpg';
        webpBuffer = await imageToWebp(buffer, ext);
      } else {
        webpBuffer = await videoToWebp(buffer, { maxDuration: 8, ext: 'mp4' });
      }

      const finalSticker = await addStickerExif(webpBuffer, {
        packname: config.sticker.packname,
        author: config.sticker.author,
        emojis: ['✨'],
      });

      await sock.sendMessage(remoteJid, { sticker: finalSticker }, { quoted: msg });

      await sock.sendMessage(remoteJid, {
        react: { text: '✅', key: msg.key },
      }).catch(() => {});
    } catch (error) {
      console.error('[Sticker Command Error]:', error?.message || error);
      await sock.sendMessage(
        remoteJid,
        { text: `❌ Gagal menukar media kepada sticker.\n*Ralat:* ${error.message}` },
        { quoted: msg }
      );
    }
  },
};
