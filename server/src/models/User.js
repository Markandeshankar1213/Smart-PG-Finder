import mongoose from 'mongoose';

export const LIFESTYLE_TAGS = [
  'non-smoker',
  'vegetarian',
  'early-riser',
  'night-owl',
  'quiet-study',
  'pet-friendly',
  'fitness-focused',
];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    googleId: {
      type: String,
      default: '',
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailOtpHash: {
      type: String,
      default: '',
      select: false,
    },
    emailOtpExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    resetOtpHash: {
      type: String,
      default: '',
      select: false,
    },
    resetOtpExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    role: {
      type: String,
      enum: ['tenant', 'owner', 'admin'],
      default: 'tenant',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    preferences: {
      lifestyleTags: {
        type: [String],
        enum: LIFESTYLE_TAGS,
        default: [],
      },
      preferredCity: {
        type: String,
        trim: true,
        default: '',
      },
      maxBudget: {
        type: Number,
        default: 20000,
      },
      genderPreference: {
        type: String,
        enum: ['Boys', 'Girls', 'Co-ed', 'Any'],
        default: 'Any',
      },
    },
    savedProperties: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Property',
      },
    ],
    // Client-generated ECDH P-256 public key (JWK) for end-to-end encrypted chat
    publicKey: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    kyc: {
      status: {
        type: String,
        enum: ['none', 'pending', 'verified', 'rejected'],
        default: 'none',
      },
      docType: { type: String, trim: true, default: '' },
      organizationOrCollege: { type: String, trim: true, default: '' },
      documentUrl: { type: String, trim: true, default: '' },
      documentPublicId: { type: String, trim: true, default: '' },
      reviewedNotes: { type: String, trim: true, default: '' },
      submittedAt: { type: Date, default: null },
    },
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
