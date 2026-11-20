import mongoose from 'mongoose';

const subscriptionEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    provider: { type: String, required: true, default: 'razorpay' },
    eventType: { type: String, default: 'PURCHASE' },
    userId: { type: String, index: true },
    planId: { type: String },
    amount: { type: Number },
    currency: { type: String, default: 'INR' },
    status: { type: String, default: 'active' },
    expiresAt: { type: Date },
    rawPayload: { type: mongoose.Schema.Types.Mixed },
    receivedAt: { type: Date, default: Date.now },
  },
  { versionKey: false, strict: false }
);

export const SubscriptionEvent = mongoose.models.SubscriptionEvent
  || mongoose.model('SubscriptionEvent', subscriptionEventSchema);
