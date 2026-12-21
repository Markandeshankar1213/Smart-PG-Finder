import mongoose from 'mongoose';

const bedAlertSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['property', 'search'],
      required: true,
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
    },
    filters: {
      city: { type: String, trim: true, default: '' },
      type: { type: String, trim: true, default: '' },
      genderAllowed: { type: String, trim: true, default: '' },
      maxRent: { type: Number, default: 0 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastNotifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

bedAlertSchema.index({ propertyId: 1, isActive: 1 });
bedAlertSchema.index({ userId: 1, isActive: 1 });

export const BedAlert = mongoose.model('BedAlert', bedAlertSchema);
