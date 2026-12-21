import mongoose from 'mongoose';

const tokenBookingSchema = new mongoose.Schema(
  {
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amountInr: {
      type: Number,
      required: true,
      min: 100,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    moveInDate: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    provider: {
      type: String,
      enum: ['razorpay', 'demo_sandbox'],
      default: 'demo_sandbox',
    },
    orderId: {
      type: String,
      required: true,
      unique: true,
    },
    paymentId: {
      type: String,
      default: '',
    },
    signature: {
      type: String,
      default: '',
    },
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
    },
    status: {
      type: String,
      enum: ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
      index: true,
    },
    bedLocked: {
      type: Boolean,
      default: false,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

tokenBookingSchema.index({ tenantId: 1, createdAt: -1 });
tokenBookingSchema.index({ ownerId: 1, createdAt: -1 });

export const TokenBooking = mongoose.model('TokenBooking', tokenBookingSchema);
