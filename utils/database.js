import fs from 'fs';
import path from 'path';
import config from '../config.js';

export const DEFAULT_BIO = `Pengguna setia ${config.botName} ✨`;

const DEFAULT_DB = {
  users: {},
  stats: {
    gamesPlayed: 0,
    totalCommandsUsed: 0,
  },
};

function ensureDatabaseFile() {
  const dir = path.dirname(config.databasePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(config.databasePath)) {
    fs.writeFileSync(config.databasePath, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
  }
}

export function loadDatabase() {
  ensureDatabaseFile();
  try {
    const raw = fs.readFileSync(config.databasePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
      stats: {
        gamesPlayed: parsed.stats?.gamesPlayed || 0,
        totalCommandsUsed: parsed.stats?.totalCommandsUsed || 0,
      },
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

export function saveDatabase(db) {
  ensureDatabaseFile();
  const tempPath = `${config.databasePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempPath, config.databasePath);
}

function ensureUserRecord(db, jid, displayName = 'Pengguna') {
  const now = new Date().toISOString();
  const cleanName =
    displayName && displayName !== 'Pengguna'
      ? displayName
      : jid.split('@')[0].split(':')[0] || 'Pengguna';

  let changed = false;

  if (!db.users[jid]) {
    db.users[jid] = {
      name: cleanName,
      jid,
      registeredAt: now,
      commandsUsed: 0,
      score: 0,
      wins: 0,
      bio: DEFAULT_BIO,
      lastPlayed: null,
      lastActive: now,
    };
    changed = true;
  } else {
    const user = db.users[jid];
    if (!user.jid) {
      user.jid = jid;
      changed = true;
    }
    if (!user.registeredAt) {
      user.registeredAt = user.lastPlayed || now;
      changed = true;
    }
    if (typeof user.commandsUsed !== 'number') {
      user.commandsUsed = 0;
      changed = true;
    }
    if (typeof user.score !== 'number') {
      user.score = 0;
      changed = true;
    }
    if (typeof user.wins !== 'number') {
      user.wins = 0;
      changed = true;
    }
    if (typeof user.bio !== 'string' || !user.bio.trim()) {
      user.bio = DEFAULT_BIO;
      changed = true;
    }
    if (displayName && displayName !== 'Pengguna' && user.name !== displayName) {
      user.name = displayName;
      changed = true;
    }
  }

  return { user: db.users[jid], changed };
}

/**
 * Rekod penggunaan arahan secara automatik setiap kali pengguna menjalankan arahan yang sah.
 */
export function recordCommandUsage(jid, displayName = 'Pengguna') {
  const db = loadDatabase();
  const { user } = ensureUserRecord(db, jid, displayName);

  user.commandsUsed += 1;
  user.lastActive = new Date().toISOString();
  db.stats.totalCommandsUsed = (db.stats.totalCommandsUsed || 0) + 1;

  saveDatabase(db);
  return user;
}

export function getUserProfile(jid, displayName = 'Pengguna') {
  const db = loadDatabase();
  const { user, changed } = ensureUserRecord(db, jid, displayName);
  if (changed) {
    saveDatabase(db);
  }
  return user;
}

export function setUserBio(jid, displayName, bio) {
  const db = loadDatabase();
  const { user } = ensureUserRecord(db, jid, displayName);

  user.bio = bio;
  user.lastActive = new Date().toISOString();

  saveDatabase(db);
  return user;
}

export function addUserScore(jid, displayName, points, isWin = true) {
  const db = loadDatabase();
  const { user } = ensureUserRecord(db, jid, displayName);

  user.score += points;
  if (isWin) {
    user.wins += 1;
    db.stats.gamesPlayed = (db.stats.gamesPlayed || 0) + 1;
  }
  user.lastPlayed = new Date().toISOString();
  user.lastActive = user.lastPlayed;

  saveDatabase(db);
  return user;
}

/**
 * Kira pangkat & tahap (level) berdasarkan gabungan skor .tebakata dan jumlah arahan digunakan.
 */
export function calculateUserRank(user) {
  const score = user?.score || 0;
  const commandsUsed = user?.commandsUsed || 0;
  const xp = score + commandsUsed * 10;
  const level = Math.floor(xp / 100) + 1;

  let title = '🌱 Pemula';
  if (xp >= 800) {
    title = '🏆 Legenda';
  } else if (xp >= 350) {
    title = '🔥 Veteran';
  } else if (xp >= 100) {
    title = '⚡ Aktif';
  }

  return { xp, level, title };
}

export function getLeaderboard(limit = 10) {
  const db = loadDatabase();
  return Object.entries(db.users)
    .map(([jid, data]) => ({
      jid,
      name: data.name || jid.split('@')[0],
      score: data.score || 0,
      wins: data.wins || 0,
    }))
    .sort((a, b) => b.score - a.score || b.wins - a.wins)
    .slice(0, limit);
}
