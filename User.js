const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const DeviceSchema = new mongoose.Schema({
  deviceId:   { type: String, required: true },
  deviceName: { type: String, required: true },
  deviceType: { type: String, enum: ['mobile', 'desktop', 'tablet', 'smart_tv', 'web'], default: 'web' },
  platform:   { type: String }, // iOS, Android, Windows, macOS, Linux
  lastActive: { type: Date, default: Date.now },
  isActive:   { type: Boolean, default: true },
});

const TasteProfileSchema = new mongoose.Schema({
  // Personalized Playlist — Taste Profile
  favoriteGenres:  [{ type: String }],
  favoriteArtists: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Artist' }],
  moodPreferences: [{ type: String, enum: ['happy', 'sad', 'energetic', 'calm', 'romantic', 'focused'] }],
  recentlyPlayed:  [
    {
      song:      { type: mongoose.Schema.Types.ObjectId, ref: 'Song' },
      playedAt:  { type: Date, default: Date.now },
      playCount: { type: Number, default: 1 },
    },
  ],
  topGenresScore: { type: Map, of: Number, default: {} }, // { "pop": 85, "rock": 60 }
});

const AudioPreferenceSchema = new mongoose.Schema({
  // High-Quality Audio Options
  streamingQuality: {
    type: String,
    enum: ['low', 'standard', 'high', 'lossless'],
    default: 'standard',
  },
  downloadQuality: {
    type: String,
    enum: ['standard', 'high', 'lossless'],
    default: 'high',
  },
  equalizer: {
    bass:     { type: Number, min: -10, max: 10, default: 0 },
    mid:      { type: Number, min: -10, max: 10, default: 0 },
    treble:   { type: Number, min: -10, max: 10, default: 0 },
    presence: { type: Number, min: -10, max: 10, default: 0 },
  },
  normalizeLoudness: { type: Boolean, default: true },
  crossfadeDuration: { type: Number, min: 0, max: 12, default: 0 }, // seconds
});

const UserSchema = new mongoose.Schema(
  {
    username:  { type: String, required: true, unique: true, trim: true, minlength: 3 },
    email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
    password:  { type: String, required: true, minlength: 6, select: false },
    fullName:  { type: String, required: true, trim: true },
    avatar:    { type: String, default: '' },
    isPremium: { type: Boolean, default: false },
    isActive:  { type: Boolean, default: true },

    // Feature 1 — Personalized Playlists For Your Taste
    tasteProfile: { type: TasteProfileSchema, default: () => ({}) },

    // Feature 3 — Offline Listening For On-The-Go Access
    offlineSongs: [
      {
        song:          { type: mongoose.Schema.Types.ObjectId, ref: 'Song' },
        downloadedAt:  { type: Date, default: Date.now },
        quality:       { type: String, enum: ['standard', 'high', 'lossless'], default: 'high' },
        deviceId:      { type: String },
        fileSize:      { type: Number }, // in KB
      },
    ],
    offlineLimit: { type: Number, default: 50 }, // songs

    // Feature 2 — High-Quality Audio
    audioPreferences: { type: AudioPreferenceSchema, default: () => ({}) },

    // Feature 6 — Device Compatibility For Seamless Streaming
    devices: [DeviceSchema],
    maxDevices: { type: Number, default: 5 },

    // Subscription
    subscription: {
      plan:      { type: String, enum: ['free', 'premium', 'family', 'student'], default: 'free' },
      startDate: { type: Date },
      endDate:   { type: Date },
      isActive:  { type: Boolean, default: false },
    },

    likedSongs:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'Song' }],
    followers:    [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    following:    [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

// Hash password before saving
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare passwords
UserSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Update taste profile when a song is played
UserSchema.methods.updateTasteProfile = async function (song) {
  const profile = this.tasteProfile;

  // Update recently played
  const existingIndex = profile.recentlyPlayed.findIndex(
    (r) => r.song.toString() === song._id.toString()
  );
  if (existingIndex >= 0) {
    profile.recentlyPlayed[existingIndex].playCount += 1;
    profile.recentlyPlayed[existingIndex].playedAt = new Date();
  } else {
    profile.recentlyPlayed.unshift({ song: song._id, playedAt: new Date() });
    if (profile.recentlyPlayed.length > 100) profile.recentlyPlayed.pop();
  }

  // Update genre scores
  if (song.genre) {
    const current = profile.topGenresScore.get(song.genre) || 0;
    profile.topGenresScore.set(song.genre, current + 1);
  }

  await this.save();
};

module.exports = mongoose.model('User', UserSchema);
