import config from '../config.js';
import { setUserBio } from '../utils/database.js';

const MAX_BIO_LENGTH = 100;

export default {
  name: 'setbio',
  aliases: ['bio'],
  category: 'Profil & Status',
  usage: `${config.prefix}setbio <teks>`,
  description: `Tetapkan bio/status peribadi anda untuk dipaparkan dalam ${config.prefix}profile (maksimum ${MAX_BIO_LENGTH} aksara).`,
  async execute({ sock, msg, remoteJid, senderJid, pushName, args }) {
    const rawBio = args.join(' ').replace(/\s+/g, ' ').trim();

    if (!rawBio) {
      await sock.sendMessage(
        remoteJid,
        {
          text: [
            `📝 Sila masukkan teks bio anda.`,
            ``,
            `*Contoh:*`,
            `${config.prefix}setbio Pembangun Bot WhatsApp & Peminat AI 🚀`,
            ``,
            `_Had maksimum: ${MAX_BIO_LENGTH} aksara._`,
          ].join('\n'),
        },
        { quoted: msg }
      );
      return;
    }

    if (rawBio.length > MAX_BIO_LENGTH) {
      await sock.sendMessage(
        remoteJid,
        {
          text: `⚠️ Bio terlalu panjang! Anda memasukkan *${rawBio.length}* aksara (had maksimum ialah *${MAX_BIO_LENGTH}* aksara). Sila ringkaskan sedikit ya.`,
        },
        { quoted: msg }
      );
      return;
    }

    const updated = setUserBio(senderJid, pushName, rawBio);

    await sock.sendMessage(
      remoteJid,
      {
        text: [
          `✅ *Bio peribadi berjaya dikemas kini!*`,
          ``,
          `📝 *Bio Baharu:*`,
          `_${updated.bio}_`,
          ``,
          `Taip *${config.prefix}profile* untuk melihat kad status anda.`,
        ].join('\n'),
      },
      { quoted: msg }
    );
  },
};
