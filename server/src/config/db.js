import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB Atlas / local URI, or starts an in-memory MongoDB instance
 * when USE_MEMORY_DB=true or no MONGODB_URI is provided in development/test.
 */
export async function connectDatabase() {
  const useMemory =
    process.env.USE_MEMORY_DB === 'true' ||
    (!process.env.MONGODB_URI && process.env.NODE_ENV !== 'production');

  let uri = process.env.MONGODB_URI;

  if (useMemory && !uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
    console.log('[DB] Started in-memory MongoDB instance for local/test execution');
  }

  if (!uri) {
    throw new Error('MONGODB_URI is required when USE_MEMORY_DB is disabled.');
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
