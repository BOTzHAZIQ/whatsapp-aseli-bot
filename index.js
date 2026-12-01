import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { Boom } from '@hapi/boom';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  useMultiFileAuthState,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import config from './config.js';
import { handleTebakKataAnswer } from './commands/tebakata.js';
import { recordCommandUsage } from './utils/database.js';
import { extractMessageText } from './utils/media.js';
import { patchStickerMessageProto } from './utils/soundStickerProto.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Aktifkan sokongan protobuf StickerMessage medan 26 (Sound Sticker)
patchStickerMessageProto();

const logger = pino({ level: 'silent' });
const commands = new Map();
const botSentIds = new Set();

/**
 * Muatkan semua fail arahan secara modular daripada folder commands/.
 */
async function loadCommands() {
  commands.clear();
  const commandsDir = path.join(__dirname, 'commands');
  if (!fs.existsSync(commandsDir)) {
    fs.mkdirSync(commandsDir, { recursive: true });
    return;
  }

  const files = fs.readdirSync(commandsDir).filter((file) => file.endsWith('.js'));
  const loadedNames = [];

  for (const file of files) {
    const fileUrl = pathToFileURL(path.join(commandsDir, file)).href;
    const mod = await import(fileUrl);
    const cmd = mod.default;

    if (!cmd?.name || typeof cmd.execute !== 'function') {
      console.warn(`[Loader] Langkau fail arahan tidak sah: ${file}`);
      continue;
    }

    commands.set(cmd.name.toLowerCase(), cmd);
    loadedNames.push(`${config.prefix}${cmd.name}`);

    if (Array.isArray(cmd.aliases)) {
      for (const alias of cmd.aliases) {
        commands.set(alias.toLowerCase(), cmd);
      }
    }
  }

  console.log(`📦 Arahan modular dimuatkan (${loadedNames.length}): ${loadedNames.join(', ')}`);
}

/**
 * Balut fungsi sendMessage & relayMessage untuk menjejak ID mesej yang dihantar bot
 * supaya bot tidak membalas mesejnya sendiri apabila diuji dalam chat sendiri.
 */
function wrapBotSender(sock) {
  const origSendMessage = sock.sendMessage.bind(sock);
  sock.sendMessage = async (...args) => {
    const result = await origSendMessage(...args);
    if (result?.key?.id) {
      botSentIds.add(result.key.id);
      if (botSentIds.size > 500) {
        const first = botSentIds.values().next().value;
        botSentIds.delete(first);
      }
    }
    return result;
  };

  const origRelayMessage = sock.relayMessage.bind(sock);
  sock.relayMessage = async (jid, message, options = {}) => {
    if (options?.messageId) {
      botSentIds.add(options.messageId);
    }
    const result = await origRelayMessage(jid, message, options);
    if (typeof result === 'string') {
      botSentIds.add(result);
    }
    return result;
  };
}

/**
 * Mulakan sambungan WhatsApp Baileys.
 */
async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState(config.authFolder);
  const { version, isLatest } = await fetchLatestBaileysVersion();

  console.log(`==================================================`);
  console.log(`🤖 ${config.botName} | Pemilik: ${config.ownerName}`);
  console.log(`📡 Menggunakan WA Web v${version.join('.')} (terkini: ${isLatest ? 'Ya' : 'Tidak'})`);
  console.log(`⚙️  Prefix: "${config.prefix}" | Model AI: ${config.geminiModel}`);
  console.log(`==================================================`);

  const sock = makeWASocket({
    version,
    logger,
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logger),
    },
    browser: Browsers.ubuntu('Chrome'),
    syncFullHistory: false,
    markOnlineOnConnect: true,
    generateHighQualityLinkPreview: false,
  });

  wrapBotSender(sock);

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n📱 Imbas kod QR di bawah melalui WhatsApp (Peranti Dipautkan / Linked Devices):\n');
      qrcode.generate(qr, { small: true });
      console.log('');
    }

    if (connection === 'open') {
      console.log(`✅ ${config.botName} berjaya disambungkan ke WhatsApp!`);
      console.log(`💡 Hantar "${config.prefix}menu" di WhatsApp untuk melihat senarai arahan.\n`);
    }

    if (connection === 'close') {
      const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      console.log(
        `⚠️ Sambungan ditutup (kod: ${statusCode || 'tidak diketahui'}). Sambung semula: ${shouldReconnect ? 'Ya' : 'Tidak'}`
      );

      if (shouldReconnect) {
        setTimeout(() => {
          startBot().catch((err) => console.error('[Reconnect Error]:', err));
        }, 3000);
      } else {
        console.log('🔒 Sesi log keluar. Padam folder "auth_info" dan jalankan semula bot untuk mengimbas QR baru.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      try {
        if (!msg?.message) continue;

        const remoteJid = msg.key?.remoteJid;
        if (!remoteJid || remoteJid === 'status@broadcast') continue;

        // Abaikan mesej yang dihantar oleh bot sendiri untuk mengelakkan gelung tanpa henti
        if (msg.key?.id && botSentIds.has(msg.key.id)) continue;

        const text = extractMessageText(msg);
        if (!text) continue;

        const senderJid = msg.key.participant || remoteJid;
        const pushName = msg.pushName || senderJid.split('@')[0];

        // 1. Semak jika ada arahan berawalan prefix (contoh: .menu, .ai, .s, .sa, .tebakata)
        if (text.startsWith(config.prefix)) {
          const withoutPrefix = text.slice(config.prefix.length).trim();
          if (!withoutPrefix) continue;

          const parts = withoutPrefix.split(/\s+/);
          const commandName = parts.shift().toLowerCase();
          const args = parts;

          const command = commands.get(commandName);
          if (!command) continue;

          // Rekod atau kemas kini profil pengguna secara automatik dalam database.json
          const userProfile = recordCommandUsage(senderJid, pushName);

          console.log(`[CMD] ${pushName} (${remoteJid}): ${config.prefix}${commandName} ${args.join(' ')}`.trim());

          await command.execute({
            sock,
            msg,
            remoteJid,
            senderJid,
            pushName,
            commandName,
            args,
            text,
            commands,
            userProfile,
          });
          continue;
        }

        // 2. Jika bukan arahan, semak jika pengguna menjawab permainan Teka Kata yang aktif
        await handleTebakKataAnswer({
          sock,
          msg,
          remoteJid,
          senderJid,
          pushName,
          text,
        });
      } catch (error) {
        console.error('[Message Handler Error]:', error?.message || error);
      }
    }
  });
}

await loadCommands();
await startBot();
