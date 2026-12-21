import mongoose from 'mongoose';

const roommateRequestSchema = new mongoose.Schema(
  {
    fromUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    toUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    postId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RoommatePost',
      required: true,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined'],
      default: 'pending',
    },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null,
    },
  },
  { timestamps: true }
);

roommateRequestSchema.index({ fromUserId: 1, toUserId: 1 }, { unique: true });
roommateRequestSchema.index({ toUserId: 1, status: 1 });

export const RoommateRequest = mongoose.model('RoommateRequest', roommateRequestSchema);
