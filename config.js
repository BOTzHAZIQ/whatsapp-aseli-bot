import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cleanEnv = (value, fallback = '') => {
  if (!value) return fallback;
  return value.trim().replace(/^\[(.*)\]$/, '$1');
};

const ownerNumber = cleanEnv(process.env.OWNER_NUMBER, '601116595988').replace(/\D/g, '');
const botName = cleanEnv(process.env.BOT_NAME, 'Aseli_BOT');
const ownerName = cleanEnv(process.env.OWNER_NAME, 'BOTzHAZIQ');

export const config = {
  geminiApiKey: cleanEnv(process.env.GEMINI_API_KEY, ''),
  geminiModel: cleanEnv(process.env.GEMINI_MODEL, 'gemini-3.8-flash'),
  botName,
  ownerName,
  ownerNumber,
  ownerJid: `${ownerNumber}@s.whatsapp.net`,
  prefix: cleanEnv(process.env.PREFIX, '.'),
  authFolder: path.join(__dirname, cleanEnv(process.env.AUTH_FOLDER, 'auth_info')),
  databasePath: path.join(__dirname, 'database.json'),
  tempDir: path.join(__dirname, 'temp'),
  sticker: {
    packname: botName,
    author: ownerName,
  },
};

export default config;
