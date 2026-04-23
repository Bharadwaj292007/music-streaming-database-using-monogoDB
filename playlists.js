const express  = require('express');
const router   = express.Router();
const crypto   = require('crypto');
const Playlist = require('../models/Playlist');
const Song     = require('../models/Song');
const User     = require('../models/User');
const { protect } = require('../middleware/auth');

// ─── GET /api/playlists — my playlists ───────────────────────────────────────
router.get('/', protect, async (req, res) => {
  try {
    const playlists = await Playlist.find({
      $or: [
        { owner: req.user._id },
        { 'collaborators.user': req.user._id, 'collaborators.inviteStatus': 'accepted' },
      ],
    })
      .populate('owner', 'username avatar')
      .populate('songs.song', 'title artist coverArt duration')
      .sort('-updatedAt');

    res.json({ success: true, count: playlists.length, playlists });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 1 — AUTO-GENERATE PERSONALIZED PLAYLIST ────────────────────────
// POST /api/playlists/generate
router.post('/generate', protect, async (req, res) => {
  try {
    const { type = 'taste', limit = 30, genres, moods } = req.body;
    const user = req.user;

    let filter = { isAvailable: true };
    let playlistName = '';

    if (type === 'taste') {
      // Use user's top genres from play history
      const topGenres = [...user.tasteProfile.topGenresScore.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([g]) => g);

      if (topGenres.length > 0) filter.genre = { $in: topGenres };
      playlistName = `Your Daily Mix 🎵`;

    } else if (type === 'mood') {
      filter.mood = { $in: moods || user.tasteProfile.moodPreferences };
      playlistName = `Mood Mix — ${(moods || ['chill'])[0]}`;

    } else if (type === 'genre') {
      filter.genre = { $in: genres };
      playlistName = `${genres[0]} Mix 🎶`;

    } else if (type === 'discover') {
      // Songs user hasn't heard
      const played = user.tasteProfile.recentlyPlayed.map((r) => r.song);
      filter._id = { $nin: played };
      playlistName = `Discover Weekly 🔍`;
    }

    const songs = await Song.find(filter)
      .sort('-popularityScore')
      .limit(Number(limit))
      .select('_id');

    const playlist = await Playlist.create({
      name:  playlistName,
      owner: user._id,
      type:  type === 'taste' ? 'daily_mix' : type === 'discover' ? 'discover_weekly' : 'mood_mix',
      songs: songs.map((s, i) => ({ song: s._id, addedBy: user._id, order: i })),
      autoGenConfig: {
        basedOn: type,
        genres:  genres || [],
        moods:   moods  || [],
        lastRefreshed: new Date(),
      },
    });

    await playlist.populate('songs.song', 'title artist coverArt duration');

    res.status(201).json({
      success: true,
      message: `✅ "${playlistName}" generated with ${songs.length} songs.`,
      playlist,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/playlists — create personal playlist ─────────────────────────
router.post('/', protect, async (req, res) => {
  try {
    const { name, description, visibility, isCollaborative } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Playlist name required.' });

    const playlist = await Playlist.create({
      name, description, owner: req.user._id,
      type:            isCollaborative ? 'collaborative' : 'personal',
      isCollaborative: !!isCollaborative,
      visibility:      visibility || 'private',
      inviteLink:      isCollaborative
        ? crypto.randomBytes(12).toString('hex')
        : undefined,
    });

    res.status(201).json({ success: true, playlist });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── POST /api/playlists/:id/songs — add song ───────────────────────────────
router.post('/:id/songs', protect, async (req, res) => {
  try {
    const { songId, note } = req.body;
    const playlist = await Playlist.findById(req.params.id);
    if (!playlist) return res.status(404).json({ success: false, message: 'Playlist not found.' });

    // Check permission
    const isOwner = playlist.owner.toString() === req.user._id.toString();
    const collaborator = playlist.collaborators.find(
      (c) => c.user.toString() === req.user._id.toString() && c.inviteStatus === 'accepted'
    );
    if (!isOwner && (!collaborator || !collaborator.canAddSongs)) {
      return res.status(403).json({ success: false, message: 'No permission to add songs.' });
    }

    const alreadyIn = playlist.songs.some((s) => s.song.toString() === songId);
    if (alreadyIn) return res.status(400).json({ success: false, message: 'Song already in playlist.' });

    playlist.songs.push({ song: songId, addedBy: req.user._id, order: playlist.songs.length, note });
    playlist.logActivity(req.user._id, 'added_song', songId, note);
    await playlist.recalculateDuration();
    await playlist.save();

    res.json({ success: true, message: 'Song added! 🎶', totalSongs: playlist.songs.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 4 — INVITE COLLABORATOR via link ────────────────────────────────
// POST /api/playlists/join/:inviteLink
router.post('/join/:inviteLink', protect, async (req, res) => {
  try {
    const playlist = await Playlist.findOne({ inviteLink: req.params.inviteLink });
    if (!playlist) return res.status(404).json({ success: false, message: 'Invalid invite link.' });

    const isOwner = playlist.owner.toString() === req.user._id.toString();
    if (isOwner) return res.status(400).json({ success: false, message: 'You own this playlist.' });

    playlist.addCollaborator(req.user._id, 'contributor');
    await playlist.save();

    res.json({ success: true, message: `Joined "${playlist.name}" as collaborator! 🤝`, playlistId: playlist._id });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── GET /api/playlists/:id/activity — collaboration activity log ─────────────
router.get('/:id/activity', protect, async (req, res) => {
  try {
    const playlist = await Playlist.findById(req.params.id)
      .populate('activityLog.user', 'username avatar')
      .populate('activityLog.song', 'title');

    if (!playlist) return res.status(404).json({ success: false, message: 'Playlist not found.' });

    res.json({ success: true, activity: playlist.activityLog.slice(0, 50) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
