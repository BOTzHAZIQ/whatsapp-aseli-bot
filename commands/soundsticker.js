import {
  generateWAMessageFromContent,
  prepareWAMessageMedia,
  proto,
} from '@whiskeysockets/baileys';
import config from '../config.js';
import { addStickerExif } from '../utils/exif.js';
import { videoToSoundStickerAssets } from '../utils/ffmpeg.js';
import { downloadMediaBuffer, getMediaFromMessage } from '../utils/media.js';
import { patchStickerMessageProto } from '../utils/soundStickerProto.js';

export default {
  name: 'asticker',
  aliases: ['sa', 'soundsticker'],
  category: 'Media & Sticker',
  usage: `${config.prefix}sa / ${config.prefix}asticker`,
  description: 'Tukar video beraudio kepada WhatsApp Animated Sound Sticker (WebP + Ogg/Opus via StickerMessage medan 26).',
  async execute({ sock, msg, remoteJid }) {
    // Pastikan patch protobuf untuk StickerMessage medan 26 aktif
    patchStickerMessageProto();

    const media = getMediaFromMessage(msg, ['video']);

    if (!media) {
      await sock.sendMessage(
        remoteJid,
        {
          text: [
            `🔊 *Cara guna Animated Sound Sticker:*`,
            `1. Hantar *video yang mempunyai audio* dengan kapsyen *${config.prefix}sa* atau *${config.prefix}asticker*`,
            `2. Atau balas (reply) video beraudio dengan *${config.prefix}sa*`,
          ].join('\n'),
        },
        { quoted: msg }
      );
      return;
    }

    if ((media.mediaMsg.seconds || 0) > 15) {
      await sock.sendMessage(
        remoteJid,
        { text: '⚠️ Video terlalu panjang! Sila gunakan video pendek (maksimum 15 saat; akan dipotong kepada 8 saat).' },
        { quoted: msg }
      );
      return;
    }

    try {
      await sock.sendMessage(remoteJid, {
        react: { text: '🔊', key: msg.key },
      }).catch(() => {});

      const videoBuffer = await downloadMediaBuffer(media.mediaMsg, 'video');

      // 1. Tukar video kepada Animated WebP + Audio Ogg/Opus melalui FFmpeg
      const { webpBuffer, audioBuffer, durationSeconds } = await videoToSoundStickerAssets(
        videoBuffer,
        { maxDuration: 8, ext: 'mp4' }
      );

      // 2. Suntik metadata EXIF sticker WhatsApp
      const webpWithExif = await addStickerExif(webpBuffer, {
        packname: config.sticker.packname,
        author: config.sticker.author,
        emojis: ['🔊', '🎵'],
      });

      // 3. Muat naik kedua-dua aset (Animated WebP & Audio Ogg/Opus) ke pelayan media WhatsApp
      const [uploadedSticker, uploadedAudio] = await Promise.all([
        prepareWAMessageMedia(
          { sticker: webpWithExif },
          { upload: sock.waUploadToServer }
        ),
        prepareWAMessageMedia(
          {
            audio: audioBuffer,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: false,
          },
          { upload: sock.waUploadToServer }
        ),
      ]);

      // 4. Gabungkan Animated WebP dan Audio Ogg/Opus ke dalam protobuf StickerMessage (medan 26: audioMessage)
      const audioPayload = proto.Message.AudioMessage.create({
        ...uploadedAudio.audioMessage,
        mimetype: 'audio/ogg; codecs=opus',
        seconds: durationSeconds,
        ptt: false,
      });

      const stickerPayload = proto.Message.StickerMessage.create({
        ...uploadedSticker.stickerMessage,
        mimetype: 'image/webp',
        width: 512,
        height: 512,
        isAnimated: true,
        audioMessage: audioPayload,
      });

      // 5. Bina WAMessage dan hantar melalui relayMessage
      const waMessage = generateWAMessageFromContent(
        remoteJid,
        { stickerMessage: stickerPayload },
        {
          userJid: sock.user?.id,
          quoted: msg,
        }
      );

      await sock.relayMessage(remoteJid, waMessage.message, {
        messageId: waMessage.key.id,
      });

      await sock.sendMessage(remoteJid, {
        react: { text: '✅', key: msg.key },
      }).catch(() => {});
    } catch (error) {
      if (error?.message === 'NO_AUDIO_STREAM') {
        await sock.sendMessage(
          remoteJid,
          {
            text: `🔇 Video ini tidak mempunyai trek audio!\nGunakan *${config.prefix}s* untuk sticker animasi biasa, atau hantar video yang mempunyai bunyi untuk *${config.prefix}sa*.`,
          },
          { quoted: msg }
        );
        return;
      }

      console.error('[SoundSticker Command Error]:', error?.message || error);
      await sock.sendMessage(
        remoteJid,
        { text: `❌ Gagal membina Sound Sticker.\n*Ralat:* ${error.message}` },
        { quoted: msg }
      );
    }
  },
};
