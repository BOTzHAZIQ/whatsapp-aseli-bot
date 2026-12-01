import { downloadContentFromMessage } from '@whiskeysockets/baileys';

/**
 * Buka bungkusan mesej (ephemeral / viewOnce) untuk mendapatkan kandungan sebenar.
 */
export function unwrapMessage(message) {
  if (!message) return null;
  let current = message;
  while (
    current.ephemeralMessage?.message ||
    current.viewOnceMessage?.message ||
    current.viewOnceMessageV2?.message ||
    current.viewOnceMessageV2Extension?.message ||
    current.documentWithCaptionMessage?.message
  ) {
    current =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.viewOnceMessageV2Extension?.message ||
      current.documentWithCaptionMessage?.message;
  }
  return current;
}

/**
 * Ekstrak teks daripada pelbagai jenis mesej WhatsApp.
 */
export function extractMessageText(msg) {
  const content = unwrapMessage(msg?.message);
  if (!content) return '';

  return (
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    content.buttonsResponseMessage?.selectedButtonId ||
    content.listResponseMessage?.singleSelectReply?.selectedRowId ||
    ''
  ).trim();
}

/**
 * Dapatkan objek media (image atau video) daripada mesej semasa atau mesej yang dibalas (quoted).
 * @param {object} msg - WAMessage daripada Baileys
 * @param {string[]} allowedTypes - contoh: ['image', 'video'] atau ['video']
 * @returns {{ type: 'image'|'video', mediaMsg: object, mimetype: string } | null}
 */
export function getMediaFromMessage(msg, allowedTypes = ['image', 'video']) {
  const content = unwrapMessage(msg?.message);
  if (!content) return null;

  const checkContainer = (container) => {
    if (!container) return null;
    if (allowedTypes.includes('image') && container.imageMessage) {
      return {
        type: 'image',
        mediaMsg: container.imageMessage,
        mimetype: container.imageMessage.mimetype || 'image/jpeg',
      };
    }
    if (allowedTypes.includes('video') && container.videoMessage) {
      return {
        type: 'video',
        mediaMsg: container.videoMessage,
        mimetype: container.videoMessage.mimetype || 'video/mp4',
      };
    }
    return null;
  };

  // 1. Semak mesej semasa (pengguna hantar gambar/video dengan kapsyen arahan)
  const direct = checkContainer(content);
  if (direct) return direct;

  // 2. Semak mesej yang dibalas (quoted message)
  const contextInfo =
    content.extendedTextMessage?.contextInfo ||
    content.imageMessage?.contextInfo ||
    content.videoMessage?.contextInfo;

  if (contextInfo?.quotedMessage) {
    const quotedContent = unwrapMessage(contextInfo.quotedMessage);
    return checkContainer(quotedContent);
  }

  return null;
}

/**
 * Muat turun kandungan media Baileys kepada Buffer.
 */
export async function downloadMediaBuffer(mediaMsg, mediaType) {
  const stream = await downloadContentFromMessage(mediaMsg, mediaType);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
