import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IAchievement extends Document {
  userId: mongoose.Types.ObjectId;
  badgeId: string;
  badgeName: string;
  badgeIcon: string;
  badgeDescription: string;
  earnedAt: Date;
}

const achievementSchema = new Schema<IAchievement>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    badgeId: { type: String, required: true },
    badgeName: { type: String, required: true },
    badgeIcon: { type: String, required: true },
    badgeDescription: { type: String, default: '' },
    earnedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

achievementSchema.index({ userId: 1 });
achievementSchema.index({ userId: 1, badgeId: 1 }, { unique: true });

export const Achievement: Model<IAchievement> = mongoose.model<IAchievement>('Achievement', achievementSchema);

// Badge definitions (static configuration)
export const BADGE_DEFINITIONS = [
  { id: 'perfect_soldier', name: 'Perfect Soldier', icon: '🎖️', description: '100% attendance for a month' },
  { id: 'scholar', name: 'Scholar', icon: '📚', description: 'Score 90%+ in 5 subjects' },
  { id: 'sharpshooter', name: 'Sharpshooter', icon: '🎯', description: 'Perfect score in Weapons quiz' },
  { id: 'aviator', name: 'Aviator', icon: '✈️', description: 'Complete all Air Wing modules' },
  { id: 'camp_veteran', name: 'Camp Veteran', icon: '🏕️', description: 'Attend 3 camps' },
  { id: 'on_fire', name: 'On Fire', icon: '🔥', description: '7-day login streak' },
  { id: 'top_cadet', name: 'Top Cadet', icon: '⭐', description: '#1 on unit leaderboard' },
  { id: 'team_player', name: 'Team Player', icon: '🤝', description: 'Acknowledge 50 orders' },
  { id: 'navigator', name: 'Navigator', icon: '🧭', description: 'Complete Map Reading module' },
];
