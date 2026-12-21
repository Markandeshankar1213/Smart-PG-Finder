import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    contextType: {
      type: String,
      enum: ['property', 'roommate'],
      default: 'property',
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
    },
    roommateRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoommateRequest',
      default: null,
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
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

conversationSchema.index(
  { propertyId: 1, tenantId: 1, ownerId: 1 },
  {
    unique: true,
    partialFilterExpression: { propertyId: { $type: 'objectId' } },
  }
);
conversationSchema.index(
  { roommateRequestId: 1 },
  {
    unique: true,
    partialFilterExpression: { roommateRequestId: { $type: 'objectId' } },
  }
);
conversationSchema.index({ tenantId: 1, lastMessageAt: -1 });
conversationSchema.index({ ownerId: 1, lastMessageAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
