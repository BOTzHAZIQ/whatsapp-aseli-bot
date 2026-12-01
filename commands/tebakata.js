import config from '../config.js';
import { addUserScore, getLeaderboard, getUserProfile } from '../utils/database.js';

const WORD_BANK = [
  { word: 'KOMPUTER', category: 'Teknologi', clue: 'Peranti elektronik untuk memproses data dan menjalankan perisian.' },
  { word: 'INTERNET', category: 'Teknologi', clue: 'Rangkaian global yang menghubungkan berbilion peranti di seluruh dunia.' },
  { word: 'ALGORITMA', category: 'Teknologi', clue: 'Langkah-langkah logik untuk menyelesaikan sesuatu masalah pengaturcaraan.' },
  { word: 'PELAYAN', category: 'Teknologi', clue: 'Komputer berkuasa tinggi yang menyediakan perkhidmatan kepada klien (server).' },
  { word: 'PANGKALAN', category: 'Teknologi', clue: 'Tempat penyimpanan data tersusun (_____ data / database).' },
  { word: 'HARIMAU', category: 'Haiwan', clue: 'Haiwan pemangsa berbelang yang menjadi simbol negara Malaysia.' },
  { word: 'GAJAH', category: 'Haiwan', clue: 'Mamalia darat terbesar yang mempunyai belalai panjang.' },
  { word: 'KELAWAR', category: 'Haiwan', clue: 'Satu-satunya mamalia yang mampu terbang dan aktif pada waktu malam.' },
  { word: 'PENYU', category: 'Haiwan', clue: 'Reptilia laut bercengkerang yang bertelur di pantai berpasir.' },
  { word: 'BURUNG', category: 'Haiwan', clue: 'Haiwan bersayap dan berbulu pelepah yang bertelur.' },
  { word: 'RENDANG', category: 'Makanan', clue: 'Hidangan daging berempah dan bersantan yang popular di hari raya.' },
  { word: 'KARIPAP', category: 'Makanan', clue: 'Kuih tradisional berbentuk separa bulat berinti kentang atau sardin.' },
  { word: 'CENDOL', category: 'Makanan', clue: 'Pencuci mulut sejuk dengan santan, gula melaka, dan isi hijau.' },
  { word: 'SATAY', category: 'Makanan', clue: 'Daging dicucuk lidi, dibakar atas arang, dan dimakan dengan kuah kacang.' },
  { word: 'DURIAN', category: 'Buah', clue: 'Raja segala buah yang berkulit tajam dan berbau kuat.' },
  { word: 'RAMBUTAN', category: 'Buah', clue: 'Buah tropika berkulit merah dengan rerambut lembut di luarnya.' },
  { word: 'MANGGIS', category: 'Buah', clue: 'Ratu buah berkulit ungu gelap dengan isi putih manis berulas.' },
  { word: 'KINABALU', category: 'Geografi', clue: 'Gunung tertinggi di Malaysia yang terletak di Sabah.' },
  { word: 'MELAKA', category: 'Geografi', clue: 'Negeri bersejarah di Malaysia yang terkenal dengan Kota A Famosa.' },
  { word: 'LANGKAWI', category: 'Geografi', clue: 'Pulau pelancongan terkenal di Kedah dengan legenda Mahsuri.' },
  { word: 'MATAHARI', category: 'Sains', clue: 'Bintang di pusat sistem suria kita yang membekalkan cahaya dan haba.' },
  { word: 'GRAVITI', category: 'Sains', clue: 'Daya tarikan semula jadi yang membuatkan objek jatuh ke bumi.' },
  { word: 'OKSIGEN', category: 'Sains', clue: 'Gas penting di udara yang diperlukan manusia untuk bernafas.' },
  { word: 'PELANGI', category: 'Alam', clue: 'Lengkung tujuh warna yang muncul di langit selepas hujan.' },
  { word: 'HALILINTAR', category: 'Alam', clue: 'Kilat dan guruh kuat yang berlaku semasa ribut petir.' },
  { word: 'SEJARAH', category: 'Pendidikan', clue: 'Ilmu yang mengkaji peristiwa-peristiwa masa lampau.' },
  { word: 'PERPUSTAKAAN', category: 'Tempat', clue: 'Bangunan atau bilik yang menyimpan koleksi buku untuk dibaca dan dipinjam.' },
  { word: 'HOSPITAL', category: 'Tempat', clue: 'Tempat pesakit menerima rawatan daripada doktor dan jururawat.' },
  { word: 'BASIKAL', category: 'Pengangkutan', clue: 'Kenderaan beroda dua yang digerakkan dengan mengayuh pedal.' },
  { word: 'KAPAL', category: 'Pengangkutan', clue: 'Kenderaan besar yang belayar merentasi lautan.' },
  { word: 'GITAR', category: 'Muzik', clue: 'Alat muzik bertali yang dimainkan dengan memetik.' },
  { word: 'BADMINTON', category: 'Sukan', clue: 'Sukan raket popular di Malaysia menggunakan bulu tangkis.' },
  { word: 'KAMERA', category: 'Gadget', clue: 'Peranti optik untuk merakam gambar foto dan video.' },
  { word: 'TELEFON', category: 'Gadget', clue: 'Alat komunikasi harian untuk membuat panggilan dan menghantar mesej.' },
  { word: 'MENTOL', category: 'Objek', clue: 'Komponen kaca elektrik yang mengeluarkan cahaya apabila dinyalakan.' },
];

const GAME_DURATION_MS = 60_000;
const BASE_POINTS = 100;
const HINT_PENALTY = 25;

// Simpan sesi permainan aktif mengikut chat JID
const activeGames = new Map();

function buildMaskedWord(word, revealedIndices) {
  return word
    .split('')
    .map((ch, idx) => (revealedIndices.has(idx) ? ch : '_'))
    .join(' ');
}

function getInitialRevealed(word) {
  const revealed = new Set();
  if (word.length > 0) revealed.add(0);
  if (word.length >= 6) revealed.add(word.length - 1);
  return revealed;
}

function stopGame(remoteJid) {
  const game = activeGames.get(remoteJid);
  if (game?.timeoutId) {
    clearTimeout(game.timeoutId);
  }
  activeGames.delete(remoteJid);
}

/**
 * Kendalikan jawapan terus pengguna dalam chat apabila permainan sedang aktif.
 * Mengembalikan true jika mesej telah diproses sebagai jawapan yang betul.
 */
export async function handleTebakKataAnswer({ sock, msg, remoteJid, senderJid, pushName, text }) {
  const game = activeGames.get(remoteJid);
  if (!game || !text) return false;

  const guess = text.trim().toUpperCase();
  if (!guess || guess.startsWith(config.prefix)) return false;

  if (guess === game.word) {
    const reward = Math.max(25, BASE_POINTS - game.hintsUsed * HINT_PENALTY);
    stopGame(remoteJid);

    const updatedUser = addUserScore(senderJid, pushName, reward, true);

    await sock.sendMessage(
      remoteJid,
      {
        text: [
          `🎉 *TAHNIAH, JAWAPAN BETUL!*`,
          ``,
          `🏆 *Pemenang:* ${updatedUser.name}`,
          `✅ *Jawapan:* ${game.word}`,
          `💰 *Mata Diperoleh:* +${reward} mata`,
          `📊 *Jumlah Skor:* ${updatedUser.score} mata (${updatedUser.wins} kemenangan)`,
          ``,
          `_Taip *${config.prefix}tebakata* untuk pusingan seterusnya!_`,
        ].join('\n'),
      },
      { quoted: msg }
    );
    return true;
  }

  return false;
}

export default {
  name: 'tebakata',
  aliases: ['tekakata', 'hint', 'nyerah', 'skor', 'leaderboard'],
  category: 'Permainan',
  usage: `${config.prefix}tebakata [hint|nyerah|skor]`,
  description: 'Main permainan teka kata interaktif dalam chat & kumpul skor dalam database.json.',
  async execute({ sock, msg, remoteJid, senderJid, pushName, commandName, args }) {
    const subArg = (args[0] || '').toLowerCase();
    const action =
      commandName === 'hint'
        ? 'hint'
        : commandName === 'nyerah'
          ? 'nyerah'
          : commandName === 'skor' || commandName === 'leaderboard'
            ? 'skor'
            : subArg;

    // 1. Papar skor & papan pendahulu
    if (action === 'skor' || action === 'score' || action === 'top' || action === 'leaderboard') {
      const profile = getUserProfile(senderJid, pushName);
      const topPlayers = getLeaderboard(10);

      const boardLines = topPlayers.length
        ? topPlayers
            .map((u, idx) => {
              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
              return `${medal} *${u.name}* — ${u.score} mata (${u.wins} menang)`;
            })
            .join('\n')
        : '_Belum ada pemain dalam papan pendahulu._';

      await sock.sendMessage(
        remoteJid,
        {
          text: [
            `🏆 *PAPAN PENDAHULU TEKA KATA*`,
            ``,
            `👤 *Skor Anda (${profile.name}):* ${profile.score} mata (${profile.wins} menang)`,
            ``,
            `*Top 10 Pemain:*`,
            boardLines,
          ].join('\n'),
        },
        { quoted: msg }
      );
      return;
    }

    // 2. Beri petunjuk huruf (hint)
    if (action === 'hint' || action === 'petunjuk') {
      const game = activeGames.get(remoteJid);
      if (!game) {
        await sock.sendMessage(
          remoteJid,
          { text: `ℹ️ Tiada permainan aktif. Taip *${config.prefix}tebakata* untuk mula!` },
          { quoted: msg }
        );
        return;
      }

      const hiddenIndices = [];
      for (let i = 0; i < game.word.length; i++) {
        if (!game.revealed.has(i)) hiddenIndices.push(i);
      }

      if (hiddenIndices.length <= 1) {
        await sock.sendMessage(
          remoteJid,
          { text: `💡 Hampir semua huruf telah didedahkan:\n\`${buildMaskedWord(game.word, game.revealed)}\`` },
          { quoted: msg }
        );
        return;
      }

      const randomIdx = hiddenIndices[Math.floor(Math.random() * hiddenIndices.length)];
      game.revealed.add(randomIdx);
      game.hintsUsed += 1;

      await sock.sendMessage(
        remoteJid,
        {
          text: [
            `💡 *PETUNJUK TAMBAHAN* (-${HINT_PENALTY} mata)`,
            ``,
            `🔤 *Perkataan:* \`${buildMaskedWord(game.word, game.revealed)}\``,
            `📝 *Klu:* ${game.clue}`,
          ].join('\n'),
        },
        { quoted: msg }
      );
      return;
    }

    // 3. Menyerah kalah (nyerah)
    if (action === 'nyerah' || action === 'skip' || action === 'serah') {
      const game = activeGames.get(remoteJid);
      if (!game) {
        await sock.sendMessage(
          remoteJid,
          { text: `ℹ️ Tiada permainan sedang berlangsung di chat ini.` },
          { quoted: msg }
        );
        return;
      }

      const answer = game.word;
      stopGame(remoteJid);

      await sock.sendMessage(
        remoteJid,
        {
          text: `🏳️ *Permainan ditamatkan!*\nJawapan sebenar ialah: *${answer}*\n\nTaip *${config.prefix}tebakata* untuk cuba lagi.`,
        },
        { quoted: msg }
      );
      return;
    }

    // 4. Mula permainan baru
    if (activeGames.has(remoteJid)) {
      const current = activeGames.get(remoteJid);
      const remainingSec = Math.max(1, Math.ceil((current.expiresAt - Date.now()) / 1000));
      await sock.sendMessage(
        remoteJid,
        {
          text: [
            `⏳ *Permainan masih aktif di chat ini!*`,
            ``,
            `🏷️ *Kategori:* ${current.category}`,
            `📝 *Klu:* ${current.clue}`,
            `🔤 *Perkataan:* \`${buildMaskedWord(current.word, current.revealed)}\``,
            `⏱️ *Baki Masa:* ${remainingSec} saat`,
            ``,
            `_Taip jawapan terus di chat, atau guna *${config.prefix}hint* / *${config.prefix}nyerah*._`,
          ].join('\n'),
        },
        { quoted: msg }
      );
      return;
    }

    const picked = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)];
    const revealed = getInitialRevealed(picked.word);
    const expiresAt = Date.now() + GAME_DURATION_MS;

    const timeoutId = setTimeout(async () => {
      if (!activeGames.has(remoteJid)) return;
      activeGames.delete(remoteJid);
      try {
        await sock.sendMessage(remoteJid, {
          text: `⏰ *MASA TAMAT!*\nTiada siapa berjaya menjawab.\n\n✅ *Jawapan sebenar:* *${picked.word}*\nTaip *${config.prefix}tebakata* untuk bermain lagi!`,
        });
      } catch (err) {
        console.error('[TebakKata Timeout Error]:', err?.message || err);
      }
    }, GAME_DURATION_MS);

    activeGames.set(remoteJid, {
      word: picked.word,
      category: picked.category,
      clue: picked.clue,
      revealed,
      hintsUsed: 0,
      expiresAt,
      timeoutId,
    });

    await sock.sendMessage(
      remoteJid,
      {
        text: [
          `🎮 *TEKA KATA DIMULAKAN!*`,
          ``,
          `🏷️ *Kategori:* ${picked.category}`,
          `📝 *Klu:* ${picked.clue}`,
          `🔤 *Perkataan:* \`${buildMaskedWord(picked.word, revealed)}\` (${picked.word.length} huruf)`,
          `⏱️ *Masa:* ${GAME_DURATION_MS / 1000} saat`,
          `💰 *Ganjaran:* +${BASE_POINTS} mata`,
          ``,
          `👉 *Taip jawapan anda terus di ruangan chat!*`,
          `_Bantuan: *${config.prefix}hint* | *${config.prefix}nyerah* | *${config.prefix}skor*_`,
        ].join('\n'),
      },
      { quoted: msg }
    );
  },
};
