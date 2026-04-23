const mongoose = require('mongoose');

// Feature 2 — High-Quality Audio Options
const AudioFormatSchema = new mongoose.Schema({
  quality:   { type: String, enum: ['low', 'standard', 'high', 'lossless'], required: true },
  bitrate:   { type: String }, // "128kbps", "320kbps", "FLAC"
  format:    { type: String, enum: ['mp3', 'aac', 'ogg', 'flac', 'wav'] },
  fileUrl:   { type: String, required: true },  // CDN / GridFS URL
  fileSize:  { type: Number }, // KB
  sampleRate:{ type: Number }, // Hz — 44100, 96000
  bitDepth:  { type: Number }, // 16, 24 (for lossless)
});

// Feature 7 — Integrated Lyrics
const LyricsLineSchema = new mongoose.Schema({
  timestamp: { type: Number }, // milliseconds from song start (for synced lyrics)
  text:      { type: String, required: true },
});

const LyricsSchema = new mongoose.Schema({
  isSynced:    { type: Boolean, default: false }, // true = karaoke-style timed lyrics
  language:    { type: String, default: 'en' },
  lines:       [LyricsLineSchema],
  plainText:   { type: String }, // full lyrics as one block (for search)
  provider:    { type: String }, // "Genius", "Musixmatch", etc.
  lastUpdated: { type: Date, default: Date.now },
});

const SongSchema = new mongoose.Schema(
  {
    title:      { type: String, required: true, trim: true },
    artist:     { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', required: true },
    album:      { type: mongoose.Schema.Types.ObjectId, ref: 'Album' },
    genre:      { type: String, required: true },
    subGenres:  [{ type: String }],
    duration:   { type: Number, required: true }, // seconds
    releaseDate:{ type: Date },
    coverArt:   { type: String },  // URL
    language:   { type: String, default: 'en' },
    isExplicit: { type: Boolean, default: false },
    mood:       [{ type: String, enum: ['happy', 'sad', 'energetic', 'calm', 'romantic', 'focused'] }],
    tempo:      { type: Number },  // BPM
    key:        { type: String },  // musical key e.g. "C#"
    tags:       [{ type: String }],

    // Feature 2 — High-Quality Audio
    audioFormats: [AudioFormatSchema],

    // Feature 7 — Integrated Lyrics
    lyrics: LyricsSchema,

    // Analytics
    playCount:  { type: Number, default: 0 },
    likeCount:  { type: Number, default: 0 },
    skipCount:  { type: Number, default: 0 },
    shareCount: { type: Number, default: 0 },

    isAvailable:      { type: Boolean, default: true },
    isOfflineAllowed: { type: Boolean, default: true },

    // Popularity score (used for smart search ranking)
    popularityScore: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// ─── Full-Text Search Indexes (Feature 5 — Smart Search) ────────────────────
SongSchema.index({ title: 'text', 'lyrics.plainText': 'text', tags: 'text' });
SongSchema.index({ genre: 1 });
SongSchema.index({ mood: 1 });
SongSchema.index({ popularityScore: -1 });
SongSchema.index({ playCount: -1 });
SongSchema.index({ artist: 1, releaseDate: -1 });

// Auto-update popularity score
SongSchema.methods.recalculatePopularity = function () {
  const w = { play: 1, like: 3, share: 5, skip: -0.5 };
  this.popularityScore =
    this.playCount * w.play +
    this.likeCount * w.like +
    this.shareCount * w.share +
    this.skipCount * w.skip;
};

// Get audio URL by quality preference
SongSchema.methods.getAudioByQuality = function (preferredQuality) {
  const order = ['lossless', 'high', 'standard', 'low'];
  const preferred = this.audioFormats.find((f) => f.quality === preferredQuality);
  if (preferred) return preferred;

  // Fallback to best available
  for (const q of order) {
    const found = this.audioFormats.find((f) => f.quality === q);
    if (found) return found;
  }
  return null;
};

module.exports = mongoose.model('Song', SongSchema);
