import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Property } from '../models/Property.js';
import { VisitBooking } from '../models/VisitBooking.js';
import { Review } from '../models/Review.js';

dotenv.config();

export async function runSeed({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return { skipped: true };
  }

  if (force) {
    await Promise.all([
      Review.deleteMany({}),
      VisitBooking.deleteMany({}),
      Property.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const passwordHash = await bcrypt.hash('Demo@123', 10);

  const [admin, owner1, owner2, tenant1, tenant2] = await User.create([
    {
      name: 'Aarav Sharma (Admin)',
      email: 'admin@smartpg.in',
      passwordHash,
      role: 'admin',
      phone: '+91 98100 00001',
    },
    {
      name: 'Rajesh Kulkarni',
      email: 'owner@smartpg.in',
      passwordHash,
      role: 'owner',
      phone: '+91 98450 11223',
    },
    {
      name: 'Meera Nair',
      email: 'meera.owner@smartpg.in',
      passwordHash,
      role: 'owner',
      phone: '+91 98220 44556',
    },
    {
      name: 'Riya Verma',
      email: 'tenant@smartpg.in',
      passwordHash,
      role: 'tenant',
      phone: '+91 97310 88990',
      preferences: {
        lifestyleTags: ['non-smoker', 'vegetarian', 'quiet-study'],
        preferredCity: 'Bengaluru',
        maxBudget: 16000,
        genderPreference: 'Girls',
      },
    },
    {
      name: 'Kabir Mehta',
      email: 'kabir@smartpg.in',
      passwordHash,
      role: 'tenant',
      phone: '+91 99001 33445',
      preferences: {
        lifestyleTags: ['non-smoker', 'early-riser', 'fitness-focused'],
        preferredCity: 'Bengaluru',
        maxBudget: 18000,
        genderPreference: 'Boys',
      },
    },
  ]);

  const properties = await Property.create([
    {
      ownerId: owner1._id,
      title: 'Stanza Crest — Koramangala 4th Block',
      description:
        'Modern student & tech-professional PG within walking distance of Christ University and Koramangala BDA Complex. Includes home-style meals, 200 Mbps fiber Wi-Fi, biometric entry, and quiet study lounge.',
      city: 'Bengaluru',
      locality: 'Koramangala',
      address: '14th Main Rd, 4th Block, Koramangala, Bengaluru 560034',
      landmark: 'Christ University / Sony World Signal',
      type: 'PG',
      genderAllowed: 'Girls',
      rentMonthly: 12500,
      deposit: 20000,
      amenities: ['Wi-Fi', 'AC', 'Meals', 'Power Backup', 'Laundry', 'CCTV', 'Housekeeping'],
      houseRules: ['No smoking on premises', 'Visitor hours 9 AM – 8 PM', 'Quiet hours after 11 PM'],
      roommatePreferences: ['non-smoker', 'vegetarian', 'quiet-study', 'early-riser'],
      totalBeds: 12,
      availableBeds: 4,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=1000&q=80',
        },
        {
          url: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      isVerified: true,
      averageRating: 4.7,
      reviewCount: 1,
    },
    {
      ownerId: owner1._id,
      title: 'GreenPark Shared Flat — HSR Sector 2',
      description:
        'Spacious 2BHK shared apartment ideal for IT professionals working around HSR Layout & Bellandur Outer Ring Road. Fully equipped modular kitchen, washing machine, and balcony overlooking park.',
      city: 'Bengaluru',
      locality: 'HSR Layout',
      address: '27th Main Rd, Sector 2, HSR Layout, Bengaluru 560102',
      landmark: 'HSR BDA Complex',
      type: 'Shared Flat',
      genderAllowed: 'Co-ed',
      rentMonthly: 14800,
      deposit: 30000,
      amenities: ['Wi-Fi', 'Power Backup', 'Laundry', 'Furnished', 'Parking', 'Gym'],
      houseRules: ['Shared kitchen cleaning rota', 'Pets allowed with deposit'],
      roommatePreferences: ['non-smoker', 'early-riser', 'fitness-focused', 'pet-friendly'],
      totalBeds: 4,
      availableBeds: 2,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1000&q=80',
        },
        {
          url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [77.6387, 12.9121] },
      isVerified: true,
      averageRating: 4.5,
      reviewCount: 0,
    },
    {
      ownerId: owner2._id,
      title: 'Indiranagar Studio 1BHK — 100ft Road',
      description:
        'Independent furnished 1BHK steps away from Indiranagar Metro Station. Perfect for remote engineers and consultants seeking privacy with quick metro access.',
      city: 'Bengaluru',
      locality: 'Indiranagar',
      address: '12th Main, HAL 2nd Stage, Indiranagar, Bengaluru 560038',
      landmark: 'Indiranagar Metro Station',
      type: '1BHK',
      genderAllowed: 'Co-ed',
      rentMonthly: 22000,
      deposit: 50000,
      amenities: ['Wi-Fi', 'AC', 'Power Backup', 'Furnished', 'Parking', 'CCTV'],
      houseRules: ['11 months standard agreement', 'No loud parties'],
      roommatePreferences: ['quiet-study', 'non-smoker'],
      totalBeds: 2,
      availableBeds: 1,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1560185007-cde436f6a4d0?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [77.6412, 12.9784] },
      isVerified: true,
    },
    {
      ownerId: owner1._id,
      title: 'BTM Scholars Boys PG — Near Silk Board',
      description:
        'Budget-friendly Boys PG with 3-time fresh South & North Indian meals, high-speed study Wi-Fi, and 24/7 power backup near BTM 2nd Stage.',
      city: 'Bengaluru',
      locality: 'BTM Layout',
      address: '16th Main Rd, BTM 2nd Stage, Bengaluru 560076',
      landmark: 'Udupi Garden Junction',
      type: 'PG',
      genderAllowed: 'Boys',
      rentMonthly: 8900,
      deposit: 12000,
      amenities: ['Wi-Fi', 'Meals', 'Power Backup', 'Laundry', 'CCTV'],
      houseRules: ['No alcohol or smoking', 'ID proof mandatory at check-in'],
      roommatePreferences: ['non-smoker', 'quiet-study', 'early-riser'],
      totalBeds: 18,
      availableBeds: 6,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [77.6101, 12.9166] },
      isVerified: true,
    },
    {
      ownerId: owner2._id,
      title: 'North Campus Scholar Residency — Vijay Nagar',
      description:
        'Walking distance to Delhi University North Campus & Vishwavidyalaya Metro. Air-conditioned twin sharing rooms with nutritious vegetarian meals.',
      city: 'Delhi',
      locality: 'Vijay Nagar',
      address: 'Block D, Single Storey, Vijay Nagar, New Delhi 110009',
      landmark: 'Vishwavidyalaya Metro Station',
      type: 'PG',
      genderAllowed: 'Girls',
      rentMonthly: 11500,
      deposit: 15000,
      amenities: ['Wi-Fi', 'AC', 'Meals', 'Power Backup', 'CCTV', 'Housekeeping'],
      houseRules: ['Vegetarian kitchen', 'Quiet study zone after 10:30 PM'],
      roommatePreferences: ['vegetarian', 'non-smoker', 'quiet-study'],
      totalBeds: 10,
      availableBeds: 3,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [77.2041, 28.6939] },
      isVerified: true,
    },
    {
      ownerId: owner2._id,
      title: 'Hinjewadi Phase 1 Tech Nest — Shared 2BHK',
      description:
        'Bright 2BHK flat 5 mins from Rajiv Gandhi Infotech Park Phase 1. Ideal for Infosys/TCS/Wipro engineers looking for compatible flatmates.',
      city: 'Pune',
      locality: 'Hinjewadi',
      address: 'Megapolis Splendour, Phase 1, Hinjewadi, Pune 411057',
      landmark: 'Infosys Circle Phase 1',
      type: '2BHK',
      genderAllowed: 'Boys',
      rentMonthly: 10500,
      deposit: 20000,
      amenities: ['Wi-Fi', 'Power Backup', 'Laundry', 'Furnished', 'Parking', 'Gym'],
      houseRules: ['Respect work-from-home calls', 'Maintain common area cleanliness'],
      roommatePreferences: ['non-smoker', 'fitness-focused', 'night-owl'],
      totalBeds: 4,
      availableBeds: 2,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [73.7389, 18.5913] },
      isVerified: true,
    },
    {
      ownerId: owner1._id,
      title: 'Bellandur Lakeview Co-Living PG (Pending Verification)',
      description:
        'Newly renovated coliving spaces near Ecospace Tech Park. Submitted for administrator verification.',
      city: 'Bengaluru',
      locality: 'Bellandur',
      address: 'Green Glen Layout, Bellandur, Bengaluru 560103',
      landmark: 'RMZ Ecospace',
      type: 'PG',
      genderAllowed: 'Co-ed',
      rentMonthly: 13200,
      deposit: 22000,
      amenities: ['Wi-Fi', 'AC', 'Meals', 'Laundry', 'Gym'],
      houseRules: ['No smoking indoors'],
      roommatePreferences: ['non-smoker', 'early-riser'],
      totalBeds: 8,
      availableBeds: 5,
      images: [
        {
          url: 'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1000&q=80',
        },
      ],
      location: { type: 'Point', coordinates: [77.6762, 12.9279] },
      isVerified: false,
    },
  ]);

  tenant1.savedProperties = [properties[0]._id, properties[1]._id];
  await tenant1.save();

  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
  const pastDate = new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  await VisitBooking.create([
    {
      propertyId: properties[0]._id,
      tenantId: tenant1._id,
      ownerId: owner1._id,
      visitDate: pastDate,
      timeSlot: '11:00 - 11:30',
      status: 'completed',
      notes: 'Checking twin-sharing room with balcony',
      ownerMessage: 'Thanks for visiting!',
    },
    {
      propertyId: properties[1]._id,
      tenantId: tenant2._id,
      ownerId: owner1._id,
      visitDate: tomorrow,
      timeSlot: '15:00 - 15:30',
      status: 'confirmed',
      notes: 'Would like to meet existing flatmates',
      ownerMessage: 'Confirmed. Call at the gate.',
    },
  ]);

  await Review.create({
    propertyId: properties[0]._id,
    tenantId: tenant1._id,
    rating: 5,
    cleanlinessScore: 5,
    foodScore: 4,
    comment: 'Super clean rooms, peaceful study vibe, and very responsive warden.',
  });

  return { skipped: false, usersCount: 5, propertiesCount: properties.length };
}

const isMainModule =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  connectDatabase()
    .then(() => runSeed({ force: true }))
    .then((res) => {
      console.log('[Seed] Completed:', res);
      return disconnectDatabase();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
