import mongoose from 'mongoose';

const homepageCardSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subtitle: { type: String, default: '', trim: true, maxlength: 200 },
    level: { type: String, default: 'Easy', enum: ['Easy', 'Medium', 'Hard', 'All Levels'] },
    bars: { type: Number, default: 1, min: 1, max: 3 },
    category: { type: String, default: 'General', trim: true },
    icon: { type: String, default: 'chatbubbles', trim: true },
    imageUrl: { type: String, default: null, trim: true },
    graphic: { type: String, default: 'people_chatting', trim: true },
    color: { type: String, default: '#8B5CF6', trim: true },
    bgColor: { type: String, default: '#F5F3FF', trim: true },
    starterPrompt: { type: String, default: '', trim: true, maxlength: 500 },
    isPremium: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    linkedTopic: { type: String, default: 'talk_anything', trim: true },
    order: { type: Number, default: 0, index: true },
    published: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, versionKey: false }
);

export const HomepageCard = mongoose.models.HomepageCard
  || mongoose.model('HomepageCard', homepageCardSchema);
