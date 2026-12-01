import { proto } from '@whiskeysockets/baileys';

// Protobuf wire tag untuk medan 26 (length-delimited / wire type 2): (26 << 3) | 2 = 210
const AUDIO_MESSAGE_FIELD_TAG = (26 << 3) | 2;

let isPatched = false;

/**
 * Patch runtime untuk proto.Message.StickerMessage supaya menyokong
 * medan 26 (audioMessage) bagi WhatsApp Animated Sound Sticker
 * tanpa perlu mengubah fail dalam node_modules secara manual.
 */
export function patchStickerMessageProto() {
  if (isPatched) return;

  const StickerMessage = proto?.Message?.StickerMessage;
  const AudioMessage = proto?.Message?.AudioMessage;

  if (!StickerMessage || !AudioMessage) {
    console.warn('[SoundStickerProto] StickerMessage atau AudioMessage tidak ditemui dalam WAProto.');
    return;
  }

  const origEncode = StickerMessage.encode.bind(StickerMessage);
  const origFromObject = StickerMessage.fromObject.bind(StickerMessage);
  const origToObject = StickerMessage.toObject.bind(StickerMessage);

  StickerMessage.encode = function patchedEncode(message, writer) {
    const w = origEncode(message, writer);
    if (message?.audioMessage != null && Object.prototype.hasOwnProperty.call(message, 'audioMessage')) {
      AudioMessage.encode(message.audioMessage, w.uint32(AUDIO_MESSAGE_FIELD_TAG).fork()).ldelim();
    }
    return w;
  };

  StickerMessage.fromObject = function patchedFromObject(obj) {
    const msg = origFromObject(obj);
    if (obj?.audioMessage != null) {
      msg.audioMessage = AudioMessage.fromObject(obj.audioMessage);
    }
    return msg;
  };

  StickerMessage.toObject = function patchedToObject(msg, options) {
    const obj = origToObject(msg, options);
    if (msg?.audioMessage != null && Object.prototype.hasOwnProperty.call(msg, 'audioMessage')) {
      obj.audioMessage = AudioMessage.toObject(msg.audioMessage, options);
    }
    return obj;
  };

  isPatched = true;
}

export default patchStickerMessageProto;
