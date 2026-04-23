require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const morgan    = require('morgan');
const connectDB = require('./config/db');

const app = express();

// ─── Connect to MongoDB ──────────────────────────────────────────────────────
connectDB();

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/songs',    require('./routes/songs'));
app.use('/api/playlists',require('./routes/playlists'));
app.use('/api/offline',  require('./routes/offline'));

// ─── Health Check ────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    success: true,
    app:     '🎵 Music Streaming API',
    version: '1.0.0',
    status:  'Running',
    features: [
      '✅ Personalized Playlists (Taste-Based Auto-Generation)',
      '✅ High-Quality Audio (Standard / High / Lossless)',
      '✅ Offline Listening (Download Up To 500 Songs)',
      '✅ Collaborative Playlists (Invite Links + Roles)',
      '✅ Smart Search (Full-Text / Lyrics / Tag / BPM)',
      '✅ Device Compatibility (Up To 5 Devices)',
      '✅ Integrated Lyrics (Synced + Plain Text)',
    ],
    endpoints: {
      auth:      '/api/auth',
      songs:     '/api/songs',
      search:    '/api/songs/search?q=keyword',
      playlists: '/api/playlists',
      offline:   '/api/offline',
    },
  });
});

// ─── Error handler ───────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error', error: err.message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`);
  console.log(`📖 API docs available at http://localhost:${PORT}/\n`);
});
