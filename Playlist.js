const mongoose = require('mongoose');

// Feature 4 — Collaborative Playlists For Group Fun
const CollaboratorSchema = new mongoose.Schema({
  user:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role:        { type: String, enum: ['viewer', 'contributor', 'editor', 'owner'], default: 'contributor' },
  addedAt:     { type: Date, default: Date.now },
  canAddSongs: { type: Boolean, default: true },
  canRemoveSongs:{ type: Boolean, default: false },
  canEditInfo: { type: Boolean, default: false },
  inviteStatus:{ type: String, enum: ['pending', 'accepted', 'declined'], default: 'accepted' },
});

const PlaylistSongSchema = new mongoose.Schema({
  song:     { type: mongoose.Schema.Types.ObjectId, ref: 'Song', required: true },
  addedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  addedAt:  { type: Date, default: Date.now },
  order:    { type: Number, default: 0 }, // for manual reordering
  note:     { type: String, maxlength: 200 }, // collaborator note on why added
});

const PlaylistSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    description: { type: String, maxlength: 500, default: '' },
    coverImage:  { type: String, default: '' },
    owner:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Feature 1 — Personalized Playlists
    type: {
      type: String,
      enum: [
        'personal',        // user-created
        'collaborative',   // Feature 4 — group fun
        'auto_generated',  // Feature 1 — AI taste-based
        'daily_mix',       // generated daily
        'mood_mix',        // based on mood
        'genre_mix',       // based on genre preference
        'discover_weekly', // new music
        'liked_songs',     // liked songs collection
      ],
      default: 'personal',
    },

    // Auto-generation metadata (Feature 1)
    autoGenConfig: {
      basedOn:    { type: String, enum: ['taste', 'genre', 'mood', 'artist', 'recent'] },
      genres:     [{ type: String }],
      moods:      [{ type: String }],
      artists:    [{ type: mongoose.Schema.Types.ObjectId, ref: 'Artist' }],
      minTempo:   { type: Number },
      maxTempo:   { type: Number },
      lastRefreshed: { type: Date },
      refreshInterval: { type: Number, default: 24 }, // hours
    },

    songs: [PlaylistSongSchema],

    // Feature 4 — Collaborative
    isCollaborative: { type: Boolean, default: false },
    collaborators:   [CollaboratorSchema],
    inviteLink:      { type: String, unique: true, sparse: true }, // shareable invite

    // Activity log for collaborations
    activityLog: [
      {
        user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        action:    { type: String, enum: ['added_song', 'removed_song', 'joined', 'left', 'edited_info'] },
        song:      { type: mongoose.Schema.Types.ObjectId, ref: 'Song' },
        timestamp: { type: Date, default: Date.now },
        note:      { type: String },
      },
    ],

    // Offline (Feature 3)
    isDownloadedOffline: { type: Boolean, default: false },
    offlineDevices:      [{ type: String }], // deviceIds that have this playlist offline

    // Privacy
    visibility:  { type: String, enum: ['private', 'friends', 'public'], default: 'private' },
    isPublic:    { type: Boolean, default: false },

    // Stats
    followersCount: { type: Number, default: 0 },
    followers:      [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    playCount:      { type: Number, default: 0 },
    totalDuration:  { type: Number, default: 0 }, // seconds
  },
  { timestamps: true }
);

// Indexes
PlaylistSchema.index({ name: 'text', description: 'text' });
PlaylistSchema.index({ owner: 1, type: 1 });
PlaylistSchema.index({ isPublic: 1, followersCount: -1 });

// Recalculate total duration when songs change
PlaylistSchema.methods.recalculateDuration = async function () {
  await this.populate('songs.song', 'duration');
  this.totalDuration = this.songs.reduce((sum, s) => sum + (s.song?.duration || 0), 0);
};

// Add collaborator
PlaylistSchema.methods.addCollaborator = function (userId, role = 'contributor') {
  const exists = this.collaborators.find((c) => c.user.toString() === userId.toString());
  if (!exists) {
    this.collaborators.push({ user: userId, role });
    this.isCollaborative = true;
    this.activityLog.push({ user: userId, action: 'joined', timestamp: new Date() });
  }
};

// Log activity
PlaylistSchema.methods.logActivity = function (userId, action, songId = null, note = '') {
  this.activityLog.unshift({ user: userId, action, song: songId, note, timestamp: new Date() });
  if (this.activityLog.length > 200) this.activityLog.pop(); // keep last 200
};

module.exports = mongoose.model('Playlist', PlaylistSchema);
