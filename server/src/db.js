import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../.data');
let embedded = null;

/**
 * Connects to MONGO_URI if set (local MongoDB or Atlas). Otherwise starts an embedded
 * MongoDB for development. Its binary and data both live in server/.data, so
 * deleting the project removes everything.
 */
export async function connectDb() {
  let uri = process.env.MONGO_URI;
  if (!uri) {
    process.env.MONGOMS_DOWNLOAD_DIR ||= path.join(DATA_DIR, 'mongodb-binaries');
    const { MongoMemoryServer } = await import('mongodb-memory-server-core');
    const dbPath = path.join(DATA_DIR, 'db');
    fs.mkdirSync(dbPath, { recursive: true });
    console.log('[db] MONGO_URI not set – starting embedded MongoDB (first run downloads it, ~150 MB)…');
    embedded = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: Number(process.env.EMBEDDED_MONGO_PORT) || 27028 },
    });
    uri = embedded.getUri('repairpulse');
    console.log(`[db] embedded MongoDB at ${uri}`);
  }
  await mongoose.connect(uri);
  console.log('[db] connected');
}

export async function disconnectDb() {
  await mongoose.disconnect();
  if (embedded) await embedded.stop({ doCleanup: false });
}
