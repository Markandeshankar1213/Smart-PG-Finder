import mongoose from 'mongoose';
import { LIFESTYLE_TAGS } from './User.js';

export const PROPERTY_TYPES = ['PG', '1BHK', '2BHK', 'Shared Flat'];
export const GENDER_CATEGORIES = ['Boys', 'Girls', 'Co-ed'];
export const AMENITIES_LIST = [
  'Wi-Fi',
  'AC',
  'Meals',
  'Power Backup',
  'Laundry',
  'Parking',
  'CCTV',
  'Furnished',
  'Gym',
  'Housekeeping',
];

const propertySchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Property title is required'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 2000,
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    locality: {
      type: String,
      trim: true,
      default: '',
    },
    district: {
      type: String,
      trim: true,
      default: '',
    },
    state: {
      type: String,
      trim: true,
      default: '',
    },
    pincode: {
      type: String,
      trim: true,
      maxlength: 10,
      default: '',
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
    },
    landmark: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      enum: PROPERTY_TYPES,
      required: true,
    },
    genderAllowed: {
      type: String,
      enum: GENDER_CATEGORIES,
      required: true,
    },
    rentMonthly: {
      type: Number,
      required: true,
      min: 500,
    },
    deposit: {
      type: Number,
      required: true,
      min: 0,
    },
    amenities: {
      type: [String],
      default: [],
    },
    houseRules: {
      type: [String],
      default: [],
    },
    roommatePreferences: {
      type: [String],
      enum: LIFESTYLE_TAGS,
      default: [],
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, default: '' },
      },
    ],
    totalBeds: {
      type: Number,
      default: 1,
      min: 1,
    },
    availableBeds: {
      type: Number,
      required: true,
      min: 0,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      // GeoJSON order: [longitude, latitude]
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'Coordinates must be [longitude, latitude]',
        },
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    verificationNotes: {
      type: String,
      default: '',
    },
    verificationDoc: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
      docType: { type: String, default: '' },
    },
    isFlagged: {
      type: Boolean,
      default: false,
    },
    flagReason: {
      type: String,
      default: '',
    },
    averageRating: {
      type: Number,
      default: 0,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

propertySchema.index({ location: '2dsphere' });
propertySchema.index({ city: 1, rentMonthly: 1, isVerified: 1 });

export const Property = mongoose.model('Property', propertySchema);
