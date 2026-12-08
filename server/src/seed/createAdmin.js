import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';

dotenv.config();

const [name, email, password, phone = ''] = process.argv.slice(2);

if (!name || !email || !password) {
  console.error(
    'Usage: npm --prefix server run create-admin -- "Admin Name" admin@example.com Password123'
  );
  process.exit(1);
}

if (password.length < 6) {
  console.error('Error: Password must be at least 6 characters.');
  process.exit(1);
}

async function main() {
  await connectDatabase();
  const normalizedEmail = email.toLowerCase().trim();
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    existing.name = name.trim();
    existing.passwordHash = passwordHash;
    existing.role = 'admin';
    existing.isActive = true;
    if (phone) existing.phone = phone.trim();
    await existing.save();
    console.log(`[Admin] Promoted/updated admin account: ${normalizedEmail}`);
  } else {
    await User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'admin',
      phone: phone.trim(),
      isActive: true,
    });
    console.log(`[Admin] Created new admin account: ${normalizedEmail}`);
  }

  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('[Admin] Failed:', err.message);
  await disconnectDatabase().catch(() => {});
  process.exit(1);
});
