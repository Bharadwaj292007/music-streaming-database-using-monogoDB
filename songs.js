const express = require('express');
const router  = express.Router();
const Song    = require('../models/Song');
const User    = require('../models/User');
const { protect, registerDevice } = require('../middleware/auth');

// ─── GET /api/songs  — list all songs with filtering ────────────────────────
router.get('/', async (req, res) => {
  try {
    const { genre, mood, artist, album, sort = '-popularityScore', page = 1, limit = 20 } = req.query;
    const filter = { isAvailable: true };

    if (genre)  filter.genre = genre;
    if (mood)   filter.mood  = { $in: [mood] };
    if (artist) filter.artist = artist;
    if (album)  filter.album  = album;

    const songs = await Song.find(filter)
      .populate('artist', 'name profileImage verified')
      .populate('album',  'title coverArt')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Song.countDocuments(filter);
    res.json({ success: true, total, page: Number(page), songs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 5 — SMART SEARCH ────────────────────────────────────────────────
// GET /api/songs/search?q=keyword&type=title|lyrics|artist|tag
router.get('/search', async (req, res) => {
  try {
    const { q, type = 'all', genre, mood, minBpm, maxBpm, page = 1, limit = 20 } = req.query;

    if (!q || q.trim().length < 2) {
      return res.status(400).json({ success: false, message: 'Search query too short.' });
    }

    let query = { isAvailable: true };

    if (type === 'lyrics') {
      // Lyric snippet search
      query['lyrics.plainText'] = { $regex: q, $options: 'i' };
    } else if (type === 'title') {
      query.title = { $regex: q, $options: 'i' };
    } else if (type === 'tag') {
      query.tags = { $regex: q, $options: 'i' };
    } else {
      // Full-text search across title, lyrics, and tags
      query.$text = { $search: q };
    }

    if (genre)  query.genre = genre;
    if (mood)   query.mood  = { $in: [mood] };
    if (minBpm) query.tempo = { ...query.tempo, $gte: Number(minBpm) };
    if (maxBpm) query.tempo = { ...query.tempo, $lte: Number(maxBpm) };

    const projection = type === 'all' ? { score: { $meta: 'textScore' } } : {};
    const sortBy = type === 'all' ? { score: { $meta: 'textScore' } } : { popularityScore: -1 };

    const songs = await Song.find(query, projection)
      .populate('artist', 'name profileImage verified')
      .populate('album', 'title coverArt')
      .sort(sortBy)
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      query: q,
      searchType: type,
      count: songs.length,
      songs,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/songs/:id — single song ────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const song = await Song.findById(req.params.id)
      .populate('artist', 'name profileImage bio verified')
      .populate('album', 'title coverArt releaseDate');

    if (!song) return res.status(404).json({ success: false, message: 'Song not found.' });

    res.json({ success: true, song });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 7 — INTEGRATED LYRICS ──────────────────────────────────────────
// GET /api/songs/:id/lyrics?synced=true
router.get('/:id/lyrics', async (req, res) => {
  try {
    const { synced } = req.query;
    const song = await Song.findById(req.params.id).select('title lyrics artist').populate('artist', 'name');

    if (!song) return res.status(404).json({ success: false, message: 'Song not found.' });

    if (!song.lyrics || !song.lyrics.lines?.length) {
      return res.status(404).json({ success: false, message: 'Lyrics not available for this song.' });
    }

    const lyricsData = {
      songTitle: song.title,
      artist:    song.artist.name,
      isSynced:  song.lyrics.isSynced,
      language:  song.lyrics.language,
      provider:  song.lyrics.provider,
    };

    if (synced === 'true' && song.lyrics.isSynced) {
      lyricsData.syncedLines = song.lyrics.lines; // [ { timestamp, text } ]
    } else {
      lyricsData.plainText = song.lyrics.plainText;
    }

    res.json({ success: true, lyrics: lyricsData });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 2 — HIGH-QUALITY AUDIO STREAM ───────────────────────────────────
// GET /api/songs/:id/stream?quality=high
router.get('/:id/stream', protect, registerDevice, async (req, res) => {
  try {
    const { quality } = req.query;
    const song = await Song.findById(req.params.id);
    if (!song) return res.status(404).json({ success: false, message: 'Song not found.' });

    // Determine quality based on user preference or query
    const preferredQuality = quality || req.user.audioPreferences.streamingQuality || 'standard';

    // Enforce quality tiers by subscription
    const qualityAllowed = req.user.isPremium ? preferredQuality : 'standard';
    if (!req.user.isPremium && ['high', 'lossless'].includes(preferredQuality)) {
      return res.status(403).json({
        success: false,
        message: 'High-quality audio requires Premium subscription.',
        upgrade: true,
      });
    }

    const audioFormat = song.getAudioByQuality(qualityAllowed);
    if (!audioFormat) {
      return res.status(404).json({ success: false, message: 'Audio file not found.' });
    }

    // Update play count
    song.playCount += 1;
    song.recalculatePopularity();
    await song.save();

    // Update user taste profile
    await req.user.updateTasteProfile(song);

    res.json({
      success: true,
      streamUrl:   audioFormat.fileUrl,
      quality:     audioFormat.quality,
      bitrate:     audioFormat.bitrate,
      format:      audioFormat.format,
      duration:    song.duration,
      title:       song.title,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/songs/:id/like ─────────────────────────────────────────────────
router.post('/:id/like', protect, async (req, res) => {
  try {
    const song = await Song.findById(req.params.id);
    if (!song) return res.status(404).json({ success: false, message: 'Song not found.' });

    const user = req.user;
    const alreadyLiked = user.likedSongs.includes(song._id);

    if (alreadyLiked) {
      user.likedSongs.pull(song._id);
      song.likeCount = Math.max(0, song.likeCount - 1);
    } else {
      user.likedSongs.push(song._id);
      song.likeCount += 1;
    }

    song.recalculatePopularity();
    await Promise.all([song.save(), user.save()]);

    res.json({ success: true, liked: !alreadyLiked, likeCount: song.likeCount });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
