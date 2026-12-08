import dotenv from 'dotenv';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { runSeed } from './seed/seedData.js';
import { User } from './models/User.js';
import { Property } from './models/Property.js';
import { VisitBooking } from './models/VisitBooking.js';
import { Review } from './models/Review.js';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);

async function startServer() {
  await connectDatabase();

  await Promise.all([
    User.syncIndexes(),
    Property.syncIndexes(),
    VisitBooking.syncIndexes(),
    Review.syncIndexes(),
  ]);

  if (process.env.AUTO_SEED !== 'false') {
    const seedResult = await runSeed({ force: false });
    if (!seedResult.skipped) {
      console.log('[Seed] Initialized database with starter users and properties.');
    }
  }

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[Server] Smart PG API running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Startup error:', err);
  process.exit(1);
});
