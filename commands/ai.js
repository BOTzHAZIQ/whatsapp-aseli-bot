import { GoogleGenAI } from '@google/genai';
import config from '../config.js';

// Jeda cuba semula berperingkat apabila berlaku ralat 503 (3 saat, 5 saat, 8 saat)
const RETRY_DELAYS_MS = [3000, 5000, 8000];

let aiClient = null;

function getAiClient() {
  if (!config.geminiApiKey) {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: config.geminiApiKey });
  }
  return aiClient;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isServiceUnavailableError(error) {
  const status = error?.status ?? error?.code ?? error?.error?.code;
  if (status === 503 || status === '503') return true;

  const message = String(error?.message || error?.error?.message || '');
  return /\b503\b|UNAVAILABLE|high demand|overloaded|service unavailable/i.test(message);
}

async function generateWithBackoff(ai, prompt, systemInstruction) {
  const model = config.geminiModel;
  let lastError = null;

  // Cubaan awal + 3 kali cuba semula berperingkat (3s, 5s, 8s) jika berlaku ralat 503
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await ai.models.generateContent({
        model,
        contents: prompt,
        config: { systemInstruction },
      });
    } catch (error) {
      lastError = error;
      if (!isServiceUnavailableError(error)) {
        throw error;
      }

      if (attempt < RETRY_DELAYS_MS.length) {
        const delayMs = RETRY_DELAYS_MS[attempt];
        console.warn(
          `[AI Command] Pelayan Gemini sibuk (503) pada ${model}. Cuba semula (${attempt + 1}/${RETRY_DELAYS_MS.length}) dalam ${delayMs / 1000} saat...`
        );
        await sleep(delayMs);
      }
    }
  }

  throw lastError;
}

export default {
  name: 'ai',
  aliases: ['gemini', 'tanya'],
  category: 'AI & Pintar',
  usage: `${config.prefix}ai <soalan>`,
  description: 'Tanya sebarang soalan kepada AI Google Gemini (gemini-3.8-flash).',
  async execute({ sock, msg, remoteJid, args }) {
    const prompt = args.join(' ').trim();
    if (!prompt) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `❓ Sila masukkan soalan anda.\n\n*Contoh:*\n${config.prefix}ai Terangkan apa itu Node.js secara ringkas`,
        },
        { quoted: msg }
      );
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      await sock.sendMessage(
        remoteJid,
        { text: '⚠️ `GEMINI_API_KEY` belum ditetapkan dalam fail `.env`.' },
        { quoted: msg }
      );
      return;
    }

    try {
      await sock.sendPresenceUpdate('composing', remoteJid);

      const systemInstruction = `Anda ialah ${config.botName}, pembantu AI WhatsApp yang pintar, mesra, dan padat. Jawab dalam bahasa yang sama dengan pengguna (utamakan Bahasa Melayu jika pengguna bertanya dalam Bahasa Melayu). Gunakan pemformatan ringkas yang kemas untuk WhatsApp.`;

      const response = await generateWithBackoff(ai, prompt, systemInstruction);

      const answer = response?.text?.trim();
      if (!answer) {
        await sock.sendMessage(
          remoteJid,
          { text: '⚠️ Maaf, AI tidak dapat menjana jawapan buat masa ini. Sila cuba lagi sebentar lagi ya!' },
          { quoted: msg }
        );
        return;
      }

      await sock.sendMessage(
        remoteJid,
        { text: `✨ *${config.botName} AI*\n\n${answer}` },
        { quoted: msg }
      );
    } catch (error) {
      console.error('[AI Command Error]:', error?.message || error);

      if (isServiceUnavailableError(error)) {
        await sock.sendMessage(
          remoteJid,
          {
            text: '⏳ Maaf, pelayan Google Gemini sedang mengalami trafik tinggi dan agak sibuk buat masa ini. Bot telah mencuba semula beberapa kali namun pelayan masih penuh. Sila cuba hantar soalan anda semula sebentar lagi ya! 🙏',
          },
          { quoted: msg }
        );
        return;
      }

      await sock.sendMessage(
        remoteJid,
        {
          text: '⚠️ Maaf, pembantu AI sedang mengalami gangguan teknikal buat sementara waktu. Sila cuba lagi sebentar lagi ya! 🙏',
        },
        { quoted: msg }
      );
    } finally {
      await sock.sendPresenceUpdate('paused', remoteJid).catch(() => {});
    }
  },
};
