import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { runSeed } from '../src/seed/seedData.js';
import { Property } from '../src/models/Property.js';
import { VisitBooking } from '../src/models/VisitBooking.js';
import { Review } from '../src/models/Review.js';
import { User } from '../src/models/User.js';
import { getLastTestEmail } from '../src/services/emailService.js';
import { clearNearbyCache } from '../src/services/nearbyService.js';

let app;

test.before(async () => {
  process.env.NODE_ENV = 'test';
  process.env.USE_MEMORY_DB = 'true';
  delete process.env.MONGODB_URI;
  await connectDatabase();
  await Promise.all([
    User.syncIndexes(),
    Property.syncIndexes(),
    VisitBooking.syncIndexes(),
    Review.syncIndexes(),
  ]);
  await runSeed({ force: true });
  app = createApp();
});

test.after(async () => {
  await disconnectDatabase();
});

test('GET /api/health returns ok', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.status, 'ok');
});

test('RBAC blocks unauthorized roles across endpoints', async () => {
  const tenantLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'tenant@smartpg.in', password: 'Demo@123' });
  assert.equal(tenantLogin.status, 200);
  const tenantToken = tenantLogin.body.token;

  const adminRes = await request(app)
    .get('/api/admin/stats')
    .set('Authorization', `Bearer ${tenantToken}`);
  assert.equal(adminRes.status, 403);

  const createPropRes = await request(app)
    .post('/api/properties')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ title: 'Illegal PG' });
  assert.equal(createPropRes.status, 403);
});

test('GET /api/properties/meta returns cities and popular hubs from verified DB listings', async () => {
  const res = await request(app).get('/api/properties/meta');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.cities));
  assert.ok(res.body.cities.includes('Bengaluru'));
  assert.ok(Array.isArray(res.body.hubs));
  assert.ok(res.body.hubs.length >= 1);
  // Bellandur pending property should not appear in verified hubs
  assert.ok(!res.body.hubs.some((h) => h.name === 'RMZ Ecospace'));
});

test('Geospatial radius query returns nearby verified listings with distanceKm', async () => {
  // Search within 3 km of Koramangala (12.9352, 77.6245)
  const res = await request(app).get(
    '/api/properties?lat=12.9352&lng=77.6245&radiusKm=3'
  );
  assert.equal(res.status, 200);
  assert.ok(res.body.properties.length >= 1);
  assert.equal(res.body.properties[0].city, 'Bengaluru');
  assert.equal(typeof res.body.properties[0].distanceKm, 'number');
  // Ensure Delhi/Pune properties are excluded
  assert.ok(res.body.properties.every((p) => p.city === 'Bengaluru'));
});

test('Admin verification gate hides unverified properties until approved', async () => {
  const ownerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'owner@smartpg.in', password: 'Demo@123' });
  const ownerToken = ownerLogin.body.token;

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@smartpg.in', password: 'Demo@123' });
  const adminToken = adminLogin.body.token;

  const createRes = await request(app)
    .post('/api/properties')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      title: 'Test Verification PG',
      description: 'Freshly submitted listing awaiting admin approval.',
      city: 'Bengaluru',
      locality: 'Whitefield',
      address: 'ITPL Main Rd, Whitefield',
      type: 'PG',
      genderAllowed: 'Co-ed',
      rentMonthly: 11000,
      deposit: 15000,
      totalBeds: 6,
      availableBeds: 6,
      latitude: 12.9698,
      longitude: 77.75,
    });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.property.isVerified, false);
  const newPropId = createRes.body.property._id;

  const publicBefore = await request(app).get('/api/properties?search=Test%20Verification%20PG');
  assert.equal(publicBefore.body.properties.length, 0);

  const verifyRes = await request(app)
    .patch(`/api/admin/properties/${newPropId}/verify`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isVerified: true, verificationNotes: 'Docs checked' });
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.body.property.isVerified, true);

  const publicAfter = await request(app).get('/api/properties?search=Test%20Verification%20PG');
  assert.equal(publicAfter.body.properties.length, 1);
});

test('Partial unique compound index prevents slot clashes and allows post-visit review', async () => {
  const tenantLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'kabir@smartpg.in', password: 'Demo@123' });
  const tenantToken = tenantLogin.body.token;

  const ownerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'owner@smartpg.in', password: 'Demo@123' });
  const ownerToken = ownerLogin.body.token;

  const propRes = await request(app).get('/api/properties?city=Bengaluru');
  const targetProp = propRes.body.properties.find((p) => p.title.includes('BTM Scholars'));
  assert.ok(targetProp);

  const visitDate = '2026-12-20';
  const timeSlot = '10:00 - 10:30';

  // Review before completed visit must fail with 403
  const earlyReview = await request(app)
    .post('/api/reviews')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({
      propertyId: targetProp._id,
      rating: 5,
      cleanlinessScore: 5,
      foodScore: 5,
      comment: 'Trying before visiting',
    });
  assert.equal(earlyReview.status, 403);

  // First booking succeeds
  const firstBook = await request(app)
    .post('/api/visits')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ propertyId: targetProp._id, visitDate, timeSlot, notes: 'First' });
  assert.equal(firstBook.status, 201);
  const bookingId = firstBook.body.booking._id;

  // Duplicate slot booking fails with 409 Conflict
  const clashBook = await request(app)
    .post('/api/visits')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ propertyId: targetProp._id, visitDate, timeSlot, notes: 'Clash' });
  assert.equal(clashBook.status, 409);

  // Owner confirms visit -> email includes Google Calendar invite link
  const confirmRes = await request(app)
    .patch(`/api/visits/${bookingId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ status: 'confirmed', ownerMessage: 'See you at 10 AM' });
  assert.equal(confirmRes.status, 200);
  assert.equal(confirmRes.body.booking.status, 'confirmed');
  const confirmedMail = getLastTestEmail();
  assert.ok(confirmedMail?.html?.includes('https://calendar.google.com/calendar/render'));

  // Owner marks visit completed
  const completeRes = await request(app)
    .patch(`/api/visits/${bookingId}`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ status: 'completed', ownerMessage: 'Great meeting you' });
  assert.equal(completeRes.status, 200);
  assert.equal(completeRes.body.booking.status, 'completed');

  // Now verified review succeeds
  const validReview = await request(app)
    .post('/api/reviews')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({
      propertyId: targetProp._id,
      rating: 4,
      cleanlinessScore: 4,
      foodScore: 5,
      comment: 'Great value near Silk Board.',
    });
  assert.equal(validReview.status, 201);

  // Duplicate review by same tenant fails with 409
  const dupReview = await request(app)
    .post('/api/reviews')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({
      propertyId: targetProp._id,
      rating: 5,
      cleanlinessScore: 5,
      foodScore: 5,
      comment: 'Duplicate attempt',
    });
  assert.equal(dupReview.status, 409);
});

test('Owner can edit profile & property info and Admin can delete users/listings', async () => {
  // Register a temporary owner
  const regRes = await request(app).post('/api/auth/register').send({
    name: 'Temp Owner',
    email: 'temp.owner@smartpg.in',
    password: 'Password123',
    role: 'owner',
    phone: '+91 90000 11111',
  });
  assert.equal(regRes.status, 201);
  const tempOwnerToken = regRes.body.token;
  const tempOwnerId = regRes.body.user.id;

  // Owner updates their own profile info
  const prefRes = await request(app)
    .put('/api/auth/preferences')
    .set('Authorization', `Bearer ${tempOwnerToken}`)
    .send({ name: 'Updated Owner Name', phone: '+91 99999 88888' });
  assert.equal(prefRes.status, 200);
  assert.equal(prefRes.body.user.name, 'Updated Owner Name');
  assert.equal(prefRes.body.user.phone, '+91 99999 88888');

  // Owner creates and then edits a property
  const createRes = await request(app)
    .post('/api/properties')
    .set('Authorization', `Bearer ${tempOwnerToken}`)
    .send({
      title: 'Editable PG',
      description: 'Initial description',
      city: 'Bengaluru',
      address: 'MG Road',
      type: 'PG',
      genderAllowed: 'Co-ed',
      rentMonthly: 10000,
      deposit: 15000,
      totalBeds: 5,
      availableBeds: 5,
      latitude: 12.9716,
      longitude: 77.5946,
    });
  assert.equal(createRes.status, 201);
  const propId = createRes.body.property._id;

  const editRes = await request(app)
    .put(`/api/properties/${propId}`)
    .set('Authorization', `Bearer ${tempOwnerToken}`)
    .send({ title: 'Updated Editable PG', rentMonthly: 11500 });
  assert.equal(editRes.status, 200);
  assert.equal(editRes.body.property.title, 'Updated Editable PG');
  assert.equal(editRes.body.property.rentMonthly, 11500);

  // Admin deletes the temp owner (cascades property cleanup)
  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@smartpg.in', password: 'Demo@123' });
  const adminToken = adminLogin.body.token;

  const delUserRes = await request(app)
    .delete(`/api/admin/users/${tempOwnerId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(delUserRes.status, 200);

  const checkProp = await request(app).get(`/api/properties/${propId}`);
  assert.equal(checkProp.status, 404);
});

test('E2EE chat exchanges ciphertext only and never exposes personal phone numbers', async () => {
  const { webcrypto } = await import('node:crypto');
  const subtle = webcrypto.subtle;

  const tenantLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'tenant@smartpg.in', password: 'Demo@123' });
  const tenantToken = tenantLogin.body.token;

  const ownerLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'owner@smartpg.in', password: 'Demo@123' });
  const ownerToken = ownerLogin.body.token;

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@smartpg.in', password: 'Demo@123' });
  const adminToken = adminLogin.body.token;

  // Generate real ECDH P-256 keys for both tenant and owner
  const [tenantKeys, ownerKeys] = await Promise.all([
    subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']),
    subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']),
  ]);

  const [tenantPubJwk, ownerPubJwk] = await Promise.all([
    subtle.exportKey('jwk', tenantKeys.publicKey),
    subtle.exportKey('jwk', ownerKeys.publicKey),
  ]);

  await request(app)
    .put('/api/chat/keys')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ publicKey: tenantPubJwk })
    .expect(200);

  await request(app)
    .put('/api/chat/keys')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ publicKey: ownerPubJwk })
    .expect(200);

  // Verify property detail hides owner phone & email
  const propsRes = await request(app).get('/api/properties?city=Bengaluru');
  const targetProp = propsRes.body.properties.find((p) => p.title.includes('Stanza Crest'));
  const detailRes = await request(app).get(`/api/properties/${targetProp._id}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.body.property.ownerId.phone, undefined);
  assert.equal(detailRes.body.property.ownerId.email, undefined);

  // Start conversation
  const convoRes = await request(app)
    .post('/api/chat/conversations')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ propertyId: targetProp._id });
  assert.equal(convoRes.status, 200);
  assert.equal(convoRes.body.conversation.ownerId.phone, undefined);
  const convoId = convoRes.body.conversation._id;

  // Plaintext attempt must be rejected by server
  const rejectPlain = await request(app)
    .post(`/api/chat/conversations/${convoId}/messages`)
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ plaintext: 'Hello unencrypted' });
  assert.equal(rejectPlain.status, 400);

  // Encrypt client-side with ECDH + AES-GCM
  const tenantAes = await subtle.deriveKey(
    { name: 'ECDH', public: ownerKeys.publicKey },
    tenantKeys.privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const secretMessage = 'Hi, is a single room available from next Monday?';
  const encryptedBuf = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    tenantAes,
    new TextEncoder().encode(secretMessage)
  );

  const sendRes = await request(app)
    .post(`/api/chat/conversations/${convoId}/messages`)
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({
      ciphertext: Buffer.from(encryptedBuf).toString('base64'),
      iv: Buffer.from(iv).toString('base64'),
      senderPublicKey: tenantPubJwk,
      recipientPublicKey: ownerPubJwk,
    });
  assert.equal(sendRes.status, 201);
  assert.ok(sendRes.body.message.ciphertext);

  // Owner unread count is 1 before reading
  const unreadBefore = await request(app)
    .get('/api/chat/unread-count')
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(unreadBefore.status, 200);
  assert.equal(unreadBefore.body.unreadCount, 1);

  // Non-participant cannot read conversation
  const outsiderRes = await request(app)
    .get(`/api/chat/conversations/${convoId}/messages`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(outsiderRes.status, 403);

  // Owner fetches and decrypts ciphertext back to original message
  const ownerFetch = await request(app)
    .get(`/api/chat/conversations/${convoId}/messages`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(ownerFetch.status, 200);
  assert.equal(ownerFetch.body.unreadCount, 0);

  const unreadAfter = await request(app)
    .get('/api/chat/unread-count')
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(unreadAfter.status, 200);
  assert.equal(unreadAfter.body.unreadCount, 0);

  const markReadRes = await request(app)
    .post(`/api/chat/conversations/${convoId}/read`)
    .set('Authorization', `Bearer ${ownerToken}`);
  assert.equal(markReadRes.status, 200);
  assert.equal(markReadRes.body.unreadCount, 0);
  const fetchedMsg = ownerFetch.body.messages.at(-1);

  const importedSenderPub = await subtle.importKey(
    'jwk',
    fetchedMsg.senderPublicKey,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
  const ownerAes = await subtle.deriveKey(
    { name: 'ECDH', public: importedSenderPub },
    ownerKeys.privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );
  const decryptedBuf = await subtle.decrypt(
    { name: 'AES-GCM', iv: Buffer.from(fetchedMsg.iv, 'base64') },
    ownerAes,
    Buffer.from(fetchedMsg.ciphertext, 'base64')
  );
  assert.equal(new TextDecoder().decode(decryptedBuf), secretMessage);
});

test('Email verification OTP and forgot/reset password OTP flows work end-to-end', async () => {
  const email = 'otp-flow-user@smartpg.in';
  const regRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'OTP Flow User',
      email,
      password: 'Password123',
      role: 'tenant',
    });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.body.user.isEmailVerified, false);
  const token = regRes.body.token;

  // Resend verification OTP and verify email
  const resendRes = await request(app)
    .post('/api/auth/send-verification-otp')
    .set('Authorization', `Bearer ${token}`);
  assert.equal(resendRes.status, 200);

  const verifyEmailMsg = getLastTestEmail();
  const verifyOtpMatch = verifyEmailMsg?.text?.match(/\b(\d{6})\b/);
  assert.ok(verifyOtpMatch, 'Verification OTP should be present in email');

  const badVerify = await request(app)
    .post('/api/auth/verify-email')
    .set('Authorization', `Bearer ${token}`)
    .send({ otp: '000000' });
  assert.equal(badVerify.status, 400);

  const goodVerify = await request(app)
    .post('/api/auth/verify-email')
    .set('Authorization', `Bearer ${token}`)
    .send({ otp: verifyOtpMatch[1] });
  assert.equal(goodVerify.status, 200);
  assert.equal(goodVerify.body.user.isEmailVerified, true);

  // Forgot password -> Reset password
  const forgotRes = await request(app)
    .post('/api/auth/forgot-password')
    .send({ email });
  assert.equal(forgotRes.status, 200);

  const resetEmailMsg = getLastTestEmail();
  const resetOtpMatch = resetEmailMsg?.text?.match(/\b(\d{6})\b/);
  assert.ok(resetOtpMatch, 'Reset OTP should be present in email');

  const badReset = await request(app)
    .post('/api/auth/reset-password')
    .send({ email, otp: '999999', newPassword: 'NewPassword456' });
  assert.equal(badReset.status, 400);

  const goodReset = await request(app)
    .post('/api/auth/reset-password')
    .send({ email, otp: resetOtpMatch[1], newPassword: 'NewPassword456' });
  assert.equal(goodReset.status, 200);

  // Old password fails, new password succeeds
  const oldLogin = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'Password123' });
  assert.equal(oldLogin.status, 401);

  const newLogin = await request(app)
    .post('/api/auth/login')
    .send({ email, password: 'NewPassword456' });
  assert.equal(newLogin.status, 200);
});

test('Google Sign-In verifies ID token and creates or signs in user', async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  const unconfiguredRes = await request(app)
    .post('/api/auth/google')
    .send({ credential: 'fake-token' });
  assert.equal(unconfiguredRes.status, 501);

  const originalFetch = globalThis.fetch;
  process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      aud: 'test-google-client-id',
      sub: 'google-sub-12345',
      email: 'google-tenant@smartpg.in',
      email_verified: 'true',
      name: 'Google Tenant',
    }),
  });

  try {
    const googleRes = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'valid-mock-id-token', role: 'tenant' });
    assert.equal(googleRes.status, 200);
    assert.equal(googleRes.body.user.email, 'google-tenant@smartpg.in');
    assert.equal(googleRes.body.user.isEmailVerified, true);
    assert.equal(googleRes.body.user.authProvider, 'google');
    assert.ok(googleRes.body.token);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.GOOGLE_CLIENT_ID;
  }
});

test('Forgot password sends OTP via Brevo HTTPS API when BREVO_API_KEY is configured', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedBody = null;
  process.env.BREVO_API_KEY = 'test-brevo-key';
  process.env.EMAIL_FROM = 'Smart PG <sender@smartpg.in>';
  globalThis.fetch = async (url, options) => {
    capturedUrl = url;
    capturedBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ messageId: '<test-msg-id>' }),
    };
  };

  try {
    const res = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'tenant@smartpg.in' });
    assert.equal(res.status, 200);
    assert.equal(capturedUrl, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(capturedBody.sender.email, 'sender@smartpg.in');
    assert.equal(capturedBody.to[0].email, 'tenant@smartpg.in');
    assert.match(capturedBody.textContent, /\b\d{6}\b/);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM;
  }
});

test('GET /api/properties/:id/nearby returns categorized essentials with Haversine distance and caches results', async () => {
  clearNearbyCache();
  const propsRes = await request(app).get('/api/properties?city=Bengaluru');
  const targetProp = propsRes.body.properties[0];
  assert.ok(targetProp?._id);
  const [lng, lat] = targetProp.location.coordinates;

  const originalFetch = globalThis.fetch;
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return {
      ok: true,
      json: async () => ({
        elements: [
          {
            type: 'node',
            id: 101,
            lat: lat + 0.002,
            lon: lng + 0.002,
            tags: { name: 'Koramangala Metro', railway: 'station', station: 'subway' },
          },
          {
            type: 'node',
            id: 102,
            lat: lat + 0.003,
            lon: lng,
            tags: { name: 'Christ University', amenity: 'university' },
          },
          {
            type: 'node',
            id: 103,
            lat,
            lon: lng + 0.004,
            tags: { name: 'St. John Hospital', amenity: 'hospital' },
          },
          {
            type: 'node',
            id: 104,
            lat: lat - 0.001,
            lon: lng,
            tags: { name: 'HDFC ATM', amenity: 'atm' },
          },
        ],
      }),
    };
  };

  try {
    const firstRes = await request(app).get(`/api/properties/${targetProp._id}/nearby`);
    assert.equal(firstRes.status, 200);
    assert.equal(firstRes.body.source, 'openstreetmap');
    assert.equal(firstRes.body.cached, false);
    assert.equal(firstRes.body.places.length, 4);
    assert.ok(firstRes.body.places[0].distanceMeters > 0);
    assert.ok(firstRes.body.places[0].distanceText);

    // Second call should hit the in-memory cache
    const secondRes = await request(app).get(`/api/properties/${targetProp._id}/nearby`);
    assert.equal(secondRes.status, 200);
    assert.equal(secondRes.body.cached, true);
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
    clearNearbyCache();
  }
});

test('Bed availability alerts notify subscribers on 0 -> 1+ beds and on admin approval of matching search alert', async () => {
  const { getLastTestEmail } = await import('../src/services/emailService.js');

  const [ownerLogin, adminLogin, tenantLogin] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'owner@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'admin@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'tenant@smartpg.in', password: 'Demo@123' }),
  ]);

  const ownerToken = ownerLogin.body.token;
  const adminToken = adminLogin.body.token;
  const tenantToken = tenantLogin.body.token;

  // Owner creates a full PG (0 beds open) and admin verifies it
  const createFullRes = await request(app)
    .post('/api/properties')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      title: 'Full House Test PG',
      description: 'Currently full PG for testing bed alert triggers.',
      city: 'Pune',
      locality: 'Hinjewadi',
      address: 'Phase 1 Road, Hinjewadi',
      type: 'PG',
      genderAllowed: 'Boys',
      rentMonthly: 12500,
      deposit: 15000,
      totalBeds: 4,
      availableBeds: 0,
      latitude: 18.5913,
      longitude: 73.7389,
    });
  assert.equal(createFullRes.status, 201);
  const fullPropId = createFullRes.body.property._id;

  const verifyFullRes = await request(app)
    .patch(`/api/admin/properties/${fullPropId}/verify`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isVerified: true });
  assert.equal(verifyFullRes.status, 200);

  // Tenant subscribes to property bed alert
  const toggleRes = await request(app)
    .post(`/api/alerts/property/${fullPropId}`)
    .set('Authorization', `Bearer ${tenantToken}`);
  assert.equal(toggleRes.status, 201);
  assert.equal(toggleRes.body.subscribed, true);

  const listBefore = await request(app)
    .get('/api/alerts')
    .set('Authorization', `Bearer ${tenantToken}`);
  assert.equal(listBefore.status, 200);
  assert.ok(
    listBefore.body.alerts.some(
      (a) => a.type === 'property' && a.propertyId?._id === fullPropId
    )
  );

  // Owner opens 2 beds (0 -> 2): triggers email and deactivates property alert
  const bedRes = await request(app)
    .patch(`/api/properties/${fullPropId}/beds`)
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ availableBeds: 2 });
  assert.equal(bedRes.status, 200);

  const bedAlertEmail = getLastTestEmail();
  assert.ok(bedAlertEmail);
  assert.equal(bedAlertEmail.to, 'tenant@smartpg.in');
  assert.match(bedAlertEmail.subject, /Bed Alert — Full House Test PG/i);

  const listAfterBedOpen = await request(app)
    .get('/api/alerts')
    .set('Authorization', `Bearer ${tenantToken}`);
  assert.equal(listAfterBedOpen.status, 200);
  assert.ok(
    !listAfterBedOpen.body.alerts.some(
      (a) => a.type === 'property' && a.propertyId?._id === fullPropId
    )
  );

  // Tenant saves a search filter alert
  const searchAlertRes = await request(app)
    .post('/api/alerts/search')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ city: 'Jaipur', type: 'PG', genderAllowed: 'Co-ed', maxRent: 15000 });
  assert.equal(searchAlertRes.status, 201);
  const searchAlertId = searchAlertRes.body.alert._id;

  // Owner lists a matching PG in Jaipur and admin approves it
  const createJaipurRes = await request(app)
    .post('/api/properties')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      title: 'Pink City Co-living PG',
      description: 'New PG in Malviya Nagar with open beds.',
      city: 'Jaipur',
      locality: 'Malviya Nagar',
      address: 'JLN Marg, Malviya Nagar',
      type: 'PG',
      genderAllowed: 'Co-ed',
      rentMonthly: 11000,
      deposit: 11000,
      totalBeds: 5,
      availableBeds: 3,
      latitude: 26.8549,
      longitude: 75.8243,
    });
  assert.equal(createJaipurRes.status, 201);

  const verifyJaipurRes = await request(app)
    .patch(`/api/admin/properties/${createJaipurRes.body.property._id}/verify`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isVerified: true });
  assert.equal(verifyJaipurRes.status, 200);

  const searchEmail = getLastTestEmail();
  assert.ok(searchEmail);
  assert.equal(searchEmail.to, 'tenant@smartpg.in');
  assert.match(searchEmail.subject, /Pink City Co-living PG/i);

  // Tenant deletes search alert cleanly
  const deleteAlertRes = await request(app)
    .delete(`/api/alerts/${searchAlertId}`)
    .set('Authorization', `Bearer ${tenantToken}`);
  assert.equal(deleteAlertRes.status, 200);
});

test('Roommate matchmaking computes compatibility, prevents duplicates, and unlocks E2EE chat on accept', async () => {
  const { webcrypto } = await import('node:crypto');
  const subtle = webcrypto.subtle;

  const [t1Login, t2Login] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'tenant@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'kabir@smartpg.in', password: 'Demo@123' }),
  ]);

  const t1Token = t1Login.body.token;
  const t2Token = t2Login.body.token;

  // Ensure tenant preferences have lifestyle tags for compatibility calculation
  await request(app)
    .put('/api/auth/preferences')
    .set('Authorization', `Bearer ${t1Token}`)
    .send({
      lifestyleTags: ['non-smoker', 'quiet-study', 'early-riser'],
      preferredCity: 'Bengaluru',
      maxBudget: 15000,
    });

  // Both tenants publish roommate cards
  const [post1Res, post2Res] = await Promise.all([
    request(app)
      .put('/api/roommates/mine')
      .set('Authorization', `Bearer ${t1Token}`)
      .send({
        city: 'Bengaluru',
        locality: 'Koramangala',
        budgetMax: 15000,
        genderPreference: 'Co-ed',
        moveInDate: 'Immediate',
        occupation: 'Data Analyst',
        lifestyleTags: ['non-smoker', 'quiet-study', 'early-riser'],
        bio: 'Quiet weekday routine, looking to share a 2BHK or twin PG.',
      }),
    request(app)
      .put('/api/roommates/mine')
      .set('Authorization', `Bearer ${t2Token}`)
      .send({
        city: 'Bengaluru',
        locality: 'BTM Layout',
        budgetMax: 14000,
        genderPreference: 'Boys',
        moveInDate: 'Next Month',
        occupation: 'Backend Engineer',
        lifestyleTags: ['non-smoker', 'quiet-study'],
        bio: 'Clean, non-smoker developer working nearby.',
      }),
  ]);
  assert.equal(post1Res.status, 200);
  assert.equal(post2Res.status, 200);
  const kabirPostId = post2Res.body.post._id;

  // Browse roommates as t1: verifies matchScore & no phone/email leak
  const listRes = await request(app)
    .get('/api/roommates?city=Bengaluru&maxBudget=15000')
    .set('Authorization', `Bearer ${t1Token}`);
  assert.equal(listRes.status, 200);
  const kabirCard = listRes.body.posts.find((p) => p._id === kabirPostId);
  assert.ok(kabirCard);
  assert.equal(kabirCard.matchScore, 67);
  assert.equal(kabirCard.userId.email, undefined);
  assert.equal(kabirCard.userId.phone, undefined);

  // t1 cannot send request to own card
  const selfReqRes = await request(app)
    .post(`/api/roommates/${post1Res.body.post._id}/request`)
    .set('Authorization', `Bearer ${t1Token}`)
    .send({ message: 'Self test' });
  assert.equal(selfReqRes.status, 400);

  // t1 sends roommate request to t2
  const sendReqRes = await request(app)
    .post(`/api/roommates/${kabirPostId}/request`)
    .set('Authorization', `Bearer ${t1Token}`)
    .send({ message: 'Hey Kabir, interested in splitting a 2BHK in Koramangala!' });
  assert.equal(sendReqRes.status, 201);
  const requestId = sendReqRes.body.request._id;

  // Duplicate request is blocked
  const dupReqRes = await request(app)
    .post(`/api/roommates/${kabirPostId}/request`)
    .set('Authorization', `Bearer ${t1Token}`)
    .send({ message: 'Duplicate' });
  assert.equal(dupReqRes.status, 400);

  // t2 checks incoming requests and accepts
  const mineRes = await request(app)
    .get('/api/roommates/mine')
    .set('Authorization', `Bearer ${t2Token}`);
  assert.equal(mineRes.status, 200);
  assert.ok(mineRes.body.incomingRequests.some((r) => r._id === requestId));

  const acceptRes = await request(app)
    .patch(`/api/roommates/requests/${requestId}`)
    .set('Authorization', `Bearer ${t2Token}`)
    .send({ status: 'accepted' });
  assert.equal(acceptRes.status, 200);
  assert.ok(acceptRes.body.conversationId);
  const convoId = acceptRes.body.conversationId;

  // Both tenants publish ECDH public keys and exchange encrypted message in roommate chat
  const [k1, k2] = await Promise.all([
    subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']),
    subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']),
  ]);
  const [pub1, pub2] = await Promise.all([
    subtle.exportKey('jwk', k1.publicKey),
    subtle.exportKey('jwk', k2.publicKey),
  ]);
  await Promise.all([
    request(app).put('/api/chat/keys').set('Authorization', `Bearer ${t1Token}`).send({ publicKey: pub1 }),
    request(app).put('/api/chat/keys').set('Authorization', `Bearer ${t2Token}`).send({ publicKey: pub2 }),
  ]);

  const aesKey = await subtle.deriveKey(
    { name: 'ECDH', public: k2.publicKey },
    k1.privateKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const encrypted = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    new TextEncoder().encode('Let us visit a PG together this Saturday!')
  );

  const msgRes = await request(app)
    .post(`/api/chat/conversations/${convoId}/messages`)
    .set('Authorization', `Bearer ${t1Token}`)
    .send({
      ciphertext: Buffer.from(encrypted).toString('base64'),
      iv: Buffer.from(iv).toString('base64'),
      senderPublicKey: pub1,
      recipientPublicKey: pub2,
    });
  assert.equal(msgRes.status, 201);

  const convosRes = await request(app)
    .get('/api/chat/conversations')
    .set('Authorization', `Bearer ${t2Token}`);
  assert.equal(convosRes.status, 200);
  const roommateConvo = convosRes.body.conversations.find((c) => c._id === convoId);
  assert.ok(roommateConvo);
  assert.equal(roommateConvo.contextType, 'roommate');
});

test('Token bed reservation locks 1 bed atomically and generates an official receipt', async () => {
  const [ownerLogin, adminLogin, tenantLogin] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'owner@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'admin@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'tenant@smartpg.in', password: 'Demo@123' }),
  ]);

  const ownerToken = ownerLogin.body.token;
  const adminToken = adminLogin.body.token;
  const tenantToken = tenantLogin.body.token;

  const propRes = await request(app)
    .post('/api/properties')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({
      title: 'One Bed Token PG',
      description: 'Single remaining bed test listing.',
      city: 'Pune',
      locality: 'Viman Nagar',
      address: 'Lane 4, Viman Nagar',
      type: 'PG',
      genderAllowed: 'Co-ed',
      rentMonthly: 12000,
      deposit: 12000,
      totalBeds: 2,
      availableBeds: 1,
      latitude: 18.5679,
      longitude: 73.9143,
    });
  assert.equal(propRes.status, 201);
  const propId = propRes.body.property._id;

  const verifyRes = await request(app)
    .patch(`/api/admin/properties/${propId}/verify`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ isVerified: true });
  assert.equal(verifyRes.status, 200);

  const orderRes = await request(app)
    .post('/api/payments/token/order')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ propertyId: propId, moveInDate: '2027-01-15' });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.body.order.amountInr, 3000);

  const verifyPayRes = await request(app)
    .post('/api/payments/token/verify')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ orderId: orderRes.body.order.id });
  assert.equal(verifyPayRes.status, 200);
  assert.equal(verifyPayRes.body.booking.status, 'paid');
  assert.equal(verifyPayRes.body.booking.bedLocked, true);
  assert.equal(verifyPayRes.body.booking.propertyId.availableBeds, 0);

  const receiptRes = await request(app)
    .get(`/api/payments/${verifyPayRes.body.booking._id}/receipt`)
    .set('Authorization', `Bearer ${tenantToken}`);
  assert.equal(receiptRes.status, 200);
  assert.match(receiptRes.body.receipt.receiptNumber, /^SPG-/);

  // Attempting another order on now-full property returns 409
  const secondOrderRes = await request(app)
    .post('/api/payments/token/order')
    .set('Authorization', `Bearer ${tenantToken}`)
    .send({ propertyId: propId, moveInDate: '2027-02-01' });
  assert.equal(secondOrderRes.status, 409);
});

test('KYC submission, admin approval, safety reporting, and blocking enforce trust rules', async () => {
  const [adminLogin, t1Login, t2Login] = await Promise.all([
    request(app).post('/api/auth/login').send({ email: 'admin@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'tenant@smartpg.in', password: 'Demo@123' }),
    request(app).post('/api/auth/login').send({ email: 'kabir@smartpg.in', password: 'Demo@123' }),
  ]);

  const adminToken = adminLogin.body.token;
  const t1Token = t1Login.body.token;
  const t2Token = t2Login.body.token;
  const t2Id = t2Login.body.user.id;

  // t2 submits Student / Work KYC
  const kycSubmitRes = await request(app)
    .post('/api/trust/kyc')
    .set('Authorization', `Bearer ${t2Token}`)
    .send({ docType: 'Company ID', organizationOrCollege: 'SmartPG Engineering' });
  assert.equal(kycSubmitRes.status, 200);
  assert.equal(kycSubmitRes.body.kyc.status, 'pending');

  // Admin approves t2 KYC
  const kycApproveRes = await request(app)
    .patch(`/api/admin/users/${t2Id}/kyc`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'verified' });
  assert.equal(kycApproveRes.status, 200);
  assert.equal(kycApproveRes.body.user.kyc.status, 'verified');

  // Roommate list reflects kycVerified: true before blocking
  const listBeforeBlock = await request(app)
    .get('/api/roommates?city=Bengaluru')
    .set('Authorization', `Bearer ${t1Token}`);
  const kabirBefore = listBeforeBlock.body.posts.find((p) => p.userId?._id === t2Id);
  assert.ok(kabirBefore);
  assert.equal(kabirBefore.userId.kycVerified, true);

  // t1 submits a safety report and admin resolves it
  const reportRes = await request(app)
    .post('/api/trust/report')
    .set('Authorization', `Bearer ${t1Token}`)
    .send({
      targetType: 'user',
      targetId: t2Id,
      reason: 'Test moderation check',
      details: 'Verifying admin safety queue.',
    });
  assert.equal(reportRes.status, 201);

  const reportsQueue = await request(app)
    .get('/api/admin/reports?status=open')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(reportsQueue.status, 200);
  assert.ok(reportsQueue.body.reports.some((r) => r._id === reportRes.body.report._id));

  const resolveRes = await request(app)
    .patch(`/api/admin/reports/${reportRes.body.report._id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'resolved' });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.body.report.status, 'resolved');

  // t1 blocks t2 -> hides t2 from roommate matches cleanly, then unblocks
  const blockRes = await request(app)
    .post(`/api/trust/block/${t2Id}`)
    .set('Authorization', `Bearer ${t1Token}`);
  assert.equal(blockRes.status, 200);
  assert.equal(blockRes.body.blocked, true);

  const listAfterBlock = await request(app)
    .get('/api/roommates?city=Bengaluru')
    .set('Authorization', `Bearer ${t1Token}`);
  assert.ok(!listAfterBlock.body.posts.some((p) => p.userId?._id === t2Id));

  // Unblock cleanly so future state remains clean
  const unblockRes = await request(app)
    .post(`/api/trust/block/${t2Id}`)
    .set('Authorization', `Bearer ${t1Token}`);
  assert.equal(unblockRes.status, 200);
  assert.equal(unblockRes.body.blocked, false);
});
