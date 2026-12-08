import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB Atlas / local URI (defaults to mongodb://127.0.0.1:27017/smartpg in dev),
 * or starts an in-memory MongoDB instance ONLY when USE_MEMORY_DB=true.
 */
export async function connectDatabase() {
  const useMemory = process.env.USE_MEMORY_DB === 'true';

  let uri =
    process.env.MONGODB_URI ||
    (process.env.NODE_ENV !== 'production' && !useMemory
      ? 'mongodb://127.0.0.1:27017/smartpg'
      : '');

  if (useMemory && !process.env.MONGODB_URI) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Started in-memory MongoDB instance for local/test execution');
  }

  if (!uri) {
    throw new Error('MONGODB_URI is required in production when USE_MEMORY_DB is disabled.');
  }

  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  return { isMemoryDb: Boolean(memoryServer) };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
