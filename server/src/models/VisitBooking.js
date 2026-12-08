import mongoose from 'mongoose';

export const VISIT_TIME_SLOTS = [
  '09:00 - 09:30',
  '09:30 - 10:00',
  '10:00 - 10:30',
  '10:30 - 11:00',
  '11:00 - 11:30',
  '11:30 - 12:00',
  '14:00 - 14:30',
  '14:30 - 15:00',
  '15:00 - 15:30',
  '15:30 - 16:00',
  '16:00 - 16:30',
  '16:30 - 17:00',
  '17:00 - 17:30',
  '17:30 - 18:00',
];

export const VISIT_STATUSES = ['pending', 'confirmed', 'cancelled', 'completed'];

const visitBookingSchema = new mongoose.Schema(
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
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Normalized ISO calendar date string YYYY-MM-DD for exact slot uniqueness
    visitDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    timeSlot: {
      type: String,
      enum: VISIT_TIME_SLOTS,
      required: true,
    },
    status: {
      type: String,
      enum: VISIT_STATUSES,
      default: 'pending',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    ownerMessage: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { timestamps: true }
);

// Partial unique compound index: prevents double-booking of active (pending or confirmed) slots
// while still allowing re-booking if a prior request was cancelled.
visitBookingSchema.index(
  { propertyId: 1, visitDate: 1, timeSlot: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'confirmed'] } },
  }
);

visitBookingSchema.index({ tenantId: 1, visitDate: -1 });
visitBookingSchema.index({ ownerId: 1, visitDate: -1 });

export const VisitBooking = mongoose.model('VisitBooking', visitBookingSchema);
