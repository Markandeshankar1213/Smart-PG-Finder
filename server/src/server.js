import http from 'node:http';
import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { initSocketServer } from './socket.js';
import { runSeed } from './seed/seedData.js';
import { User } from './models/User.js';
import { Property } from './models/Property.js';
import { VisitBooking } from './models/VisitBooking.js';
import { Review } from './models/Review.js';
import { Conversation } from './models/Conversation.js';
import { Message } from './models/Message.js';
import { BedAlert } from './models/BedAlert.js';
import { RoommatePost } from './models/RoommatePost.js';
import { RoommateRequest } from './models/RoommateRequest.js';
import { TokenBooking } from './models/TokenBooking.js';
import { Report } from './models/Report.js';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDatabase();

  await Promise.all([
    User.syncIndexes(),
    Property.syncIndexes(),
    VisitBooking.syncIndexes(),
    Review.syncIndexes(),
    Conversation.syncIndexes(),
    Message.syncIndexes(),
    BedAlert.syncIndexes(),
    RoommatePost.syncIndexes(),
    RoommateRequest.syncIndexes(),
    TokenBooking.syncIndexes(),
    Report.syncIndexes(),
  ]);

  if (process.env.AUTO_SEED === 'true') {
    const seedResult = await runSeed({ force: false });
    if (!seedResult.skipped) {
      console.log('[Seed] Initialized database with starter users and properties.');
    }
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`[Server] Smart PG API + Socket.IO running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Startup error:', err);
  process.exit(1);
});
