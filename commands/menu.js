import config from '../config.js';

function formatUptime(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${hrs}j ${mins}m ${secs}s`;
}

export default {
  name: 'menu',
  aliases: ['help', 'bantuan'],
  category: 'Utama',
  usage: `${config.prefix}menu`,
  description: 'Paparkan senarai semua arahan bot beserta maklumat bot & pemilik.',
  async execute({ sock, msg, remoteJid, pushName, commands }) {
    const p = config.prefix;
    const uniqueCommands = new Map();
    for (const cmd of commands.values()) {
      uniqueCommands.set(cmd.name, cmd);
    }

    const categoryOrder = [
      'Utama',
      'Profil & Status',
      'AI & Pintar',
      'Media & Sticker',
      'Permainan',
    ];

    const categories = new Map();
    for (const cmd of uniqueCommands.values()) {
      const cat = cmd.category || 'Lain-lain';
      if (!categories.has(cat)) categories.set(cat, []);
      categories.get(cat).push(cmd);
    }

    const sortedCategories = [...categories.entries()].sort(([a], [b]) => {
      const idxA = categoryOrder.indexOf(a);
      const idxB = categoryOrder.indexOf(b);
      if (idxA === -1 && idxB === -1) return a.localeCompare(b);
      if (idxA === -1) return 1;
      if (idxB === -1) return -1;
      return idxA - idxB;
    });

    let commandLines = '';
    for (const [category, cmds] of sortedCategories) {
      commandLines += `\n*📌 ${category.toUpperCase()}*\n`;
      for (const cmd of cmds) {
        const aliasText = cmd.aliases?.length
          ? ` (${cmd.aliases.map((a) => `${p}${a}`).join(', ')})`
          : '';
        commandLines += `• *${cmd.usage || `${p}${cmd.name}`}*${aliasText}\n  _${cmd.description}_\n`;
      }
    }

    const menuText = [
      `╭━━━━━━━━━━━━━━━━━━━━╮`,
      `│   🤖 *${config.botName}*`,
      `╰━━━━━━━━━━━━━━━━━━━━╯`,
      ``,
      `Hai *${pushName || 'Pengguna'}*! 👋`,
      ``,
      `*ℹ️ MAKLUMAT BOT*`,
      `• *Nama Bot:* ${config.botName}`,
      `• *Pemilik:* ${config.ownerName}`,
      `• *No. Pemilik:* wa.me/${config.ownerNumber}`,
      `• *Prefix:* \`${p}\``,
      `• *Uptime:* ${formatUptime(process.uptime())}`,
      commandLines.trimEnd(),
      ``,
      `_Dikuasakan oleh Node.js, Baileys, FFmpeg & Google Gemini (${config.geminiModel})_`,
    ].join('\n');

    await sock.sendMessage(remoteJid, { text: menuText }, { quoted: msg });
  },
};
