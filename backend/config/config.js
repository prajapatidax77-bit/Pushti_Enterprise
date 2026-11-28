import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly load .env from backend directory regardless of cwd
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export const config = {
  port: process.env.PORT ? Number(process.env.PORT) : 5000,
  origin: process.env.ORIGIN ? process.env.ORIGIN.trim() : 'http://192.168.0.23:5173',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/tally_prime_db',
  jwtSecret: process.env.JWT_SECRET || 'tally_prime_jwt_secret_key_2026_super_secure',
  jwtExpire: process.env.JWT_EXPIRE || '7d'
};
