import mongoose from 'mongoose';
import { LIFESTYLE_TAGS } from './User.js';

const roommatePostSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    city: {
      type: String,
      required: [true, 'Preferred city is required'],
      trim: true,
      maxlength: 80,
    },
    locality: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    budgetMax: {
      type: Number,
      required: [true, 'Monthly budget is required'],
      min: [2000, 'Budget must be at least ₹2,000'],
      max: [200000, 'Budget must be under ₹2,00,000'],
    },
    genderPreference: {
      type: String,
      enum: ['Boys', 'Girls', 'Co-ed', 'Any'],
      default: 'Any',
    },
    moveInDate: {
      type: String,
      trim: true,
      maxlength: 40,
      default: 'Flexible',
    },
    occupation: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    lifestyleTags: {
      type: [String],
      enum: LIFESTYLE_TAGS,
      default: [],
    },
    bio: {
      type: String,
      required: [true, 'Short roommate intro bio is required'],
      trim: true,
      maxlength: 500,
    },
    preferredPropertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

roommatePostSchema.index({ isActive: 1, city: 1, budgetMax: 1 });

export const RoommatePost = mongoose.model('RoommatePost', roommatePostSchema);
