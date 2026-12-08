import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema(
  {
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    cleanlinessScore: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    foodScore: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    comment: {
      type: String,
      required: [true, 'Review comment is required'],
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

// Compound unique index prevents duplicate reviews by the same tenant for one property
reviewSchema.index({ propertyId: 1, tenantId: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
