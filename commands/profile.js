import config from '../config.js';
import { calculateUserRank, getUserProfile } from '../utils/database.js';

const BULAN_MY = [
  'Januari',
  'Februari',
  'Mac',
  'April',
  'Mei',
  'Jun',
  'Julai',
  'Ogos',
  'September',
  'Oktober',
  'November',
  'Disember',
];

function extractDigits(jid) {
  if (!jid || typeof jid !== 'string') return '';
  return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
}

function isOwnerAccount(senderJid, msg) {
  if (!config.ownerNumber) return false;
  const candidates = [
    senderJid,
    msg?.key?.participantAlt,
    msg?.key?.remoteJidAlt,
  ];
  return candidates.some((jid) => extractDigits(jid) === config.ownerNumber);
}

function formatDateMY(isoString) {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  const day = date.getDate();
  const month = BULAN_MY[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

export default {
  name: 'profile',
  aliases: ['status', 'me'],
  category: 'Profil & Status',
  usage: `${config.prefix}profile`,
  description: 'Paparkan kad panel status peribadi, pangkat/level, skor game, jumlah arahan, dan bio anda.',
  async execute({ sock, msg, remoteJid, senderJid, pushName, userProfile }) {
    const profile = userProfile || getUserProfile(senderJid, pushName);
    const { xp, level, title } = calculateUserRank(profile);
    const isOwner = isOwnerAccount(senderJid, msg);

    const accountStatus = isOwner ? '👑 Owner' : '👤 Member';
    const tagId = senderJid.split('@')[0].split(':')[0];
    const registeredDate = formatDateMY(profile.registeredAt);

    const cardText = [
      `╭━━━━━━━━━━━━━━━━━━━━━━╮`,
      `│   🪪 *PANEL STATUS PERIBADI*`,
      `╰━━━━━━━━━━━━━━━━━━━━━━╯`,
      ``,
      `👤 *Nama:* ${profile.name}`,
      `🏷️ *Tag:* @${tagId}`,
      `🔰 *Status Akaun:* ${accountStatus}`,
      `🎖️ *Pangkat / Level:* ${title} (Level ${level} • ${xp} XP)`,
      ``,
      `📊 *STATISTIK PENGGUNA*`,
      `• *Skor Game (.tebakata):* ${profile.score} mata (${profile.wins} menang)`,
      `• *Jumlah Arahan Digunakan:* ${profile.commandsUsed} arahan`,
      ``,
      `📝 *Bio Peribadi:*`,
      `_${profile.bio}_`,
      ``,
      `📅 *Tarikh Mula Guna Bot:* ${registeredDate}`,
      ``,
      `_Tip: Taip *${config.prefix}setbio <teks>* untuk menukar bio anda (maks. 100 aksara)._`,
    ].join('\n');

    await sock.sendMessage(
      remoteJid,
      {
        text: cardText,
        mentions: [senderJid],
      },
      { quoted: msg }
    );
  },
};
