const mongoose = require('mongoose');

// ─── ARTIST ─────────────────────────────────────────────────────────────────
const ArtistSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    bio:         { type: String, maxlength: 2000 },
    profileImage:{ type: String },
    coverImage:  { type: String },
    genres:      [{ type: String }],
    country:     { type: String },
    formedYear:  { type: Number },

    // Social
    verified:    { type: Boolean, default: false },
    monthlyListeners: { type: Number, default: 0 },
    followers:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    followersCount: { type: Number, default: 0 },

    // Links
    socialLinks: {
      website:   { type: String },
      instagram: { type: String },
      twitter:   { type: String },
      youtube:   { type: String },
      spotify:   { type: String },
    },

    popularityScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

ArtistSchema.index({ name: 'text', genres: 'text', bio: 'text' });
ArtistSchema.index({ popularityScore: -1 });

// ─── ALBUM ──────────────────────────────────────────────────────────────────
const AlbumSchema = new mongoose.Schema(
  {
    title:       { type: String, required: true, trim: true },
    artist:      { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', required: true },
    coverArt:    { type: String },
    releaseDate: { type: Date },
    type:        { type: String, enum: ['album', 'ep', 'single', 'compilation'], default: 'album' },
    genre:       { type: String },
    label:       { type: String },
    description: { type: String },
    songs:       [{ type: mongoose.Schema.Types.ObjectId, ref: 'Song' }],
    totalTracks: { type: Number, default: 0 },
    duration:    { type: Number, default: 0 }, // seconds
    playCount:   { type: Number, default: 0 },
    isExplicit:  { type: Boolean, default: false },
  },
  { timestamps: true }
);

AlbumSchema.index({ title: 'text' });
AlbumSchema.index({ artist: 1, releaseDate: -1 });

module.exports = {
  Artist: mongoose.model('Artist', ArtistSchema),
  Album: mongoose.model('Album', AlbumSchema),
};
