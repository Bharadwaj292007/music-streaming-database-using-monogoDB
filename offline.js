const express = require('express');
const router  = express.Router();
const User    = require('../models/User');
const Song    = require('../models/Song');
const { protect, requirePremium } = require('../middleware/auth');

// ─── Feature 3 — OFFLINE LISTENING ───────────────────────────────────────────

// GET /api/offline/songs — list downloaded songs
router.get('/songs', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('offlineSongs.song', 'title artist album coverArt duration audioFormats');

    res.json({
      success: true,
      offlineLimit: user.offlineLimit,
      downloaded:   user.offlineSongs.length,
      remaining:    user.offlineLimit - user.offlineSongs.length,
      songs:        user.offlineSongs,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/offline/songs/:songId — download a song for offline
router.post('/songs/:songId', protect, async (req, res) => {
  try {
    const { quality = 'high', deviceId } = req.body;

    if (!req.user.isPremium && quality === 'lossless') {
      return res.status(403).json({ success: false, message: 'Lossless offline requires Premium.' });
    }

    if (req.user.offlineSongs.length >= req.user.offlineLimit) {
      return res.status(400).json({
        success: false,
        message: `Offline limit reached (${req.user.offlineLimit} songs). Remove some downloads first.`,
      });
    }

    const song = await Song.findById(req.params.songId);
    if (!song) return res.status(404).json({ success: false, message: 'Song not found.' });
    if (!song.isOfflineAllowed) {
      return res.status(403).json({ success: false, message: 'Offline not permitted for this song.' });
    }

    const alreadyDownloaded = req.user.offlineSongs.find(
      (o) => o.song.toString() === req.params.songId
    );
    if (alreadyDownloaded) {
      return res.status(400).json({ success: false, message: 'Song already downloaded.' });
    }

    const audioFormat = song.getAudioByQuality(quality);
    if (!audioFormat) return res.status(404).json({ success: false, message: 'Audio format not found.' });

    req.user.offlineSongs.push({
      song:         song._id,
      quality,
      deviceId:     deviceId || 'default',
      fileSize:     audioFormat.fileSize,
      downloadedAt: new Date(),
    });
    await req.user.save();

    res.json({
      success:   true,
      message:   `"${song.title}" ready for offline listening 📲`,
      fileUrl:   audioFormat.fileUrl,
      quality:   audioFormat.quality,
      fileSize:  audioFormat.fileSize,
      totalDownloaded: req.user.offlineSongs.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/offline/songs/:songId — remove offline song
router.delete('/songs/:songId', protect, async (req, res) => {
  try {
    req.user.offlineSongs = req.user.offlineSongs.filter(
      (o) => o.song.toString() !== req.params.songId
    );
    await req.user.save();
    res.json({ success: true, message: 'Removed from offline downloads.', remaining: req.user.offlineLimit - req.user.offlineSongs.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 2 — AUDIO QUALITY SETTINGS ─────────────────────────────────────
// PUT /api/offline/audio-preferences
router.put('/audio-preferences', protect, async (req, res) => {
  try {
    const { streamingQuality, downloadQuality, equalizer, normalizeLoudness, crossfadeDuration } = req.body;

    const qualityOptions = ['low', 'standard', 'high', 'lossless'];

    // Restrict lossless/high to premium
    if (!req.user.isPremium && ['high', 'lossless'].includes(streamingQuality)) {
      return res.status(403).json({ success: false, message: 'High/Lossless quality requires Premium.' });
    }

    if (streamingQuality && qualityOptions.includes(streamingQuality))
      req.user.audioPreferences.streamingQuality = streamingQuality;
    if (downloadQuality && qualityOptions.includes(downloadQuality))
      req.user.audioPreferences.downloadQuality = downloadQuality;
    if (equalizer)
      req.user.audioPreferences.equalizer = { ...req.user.audioPreferences.equalizer, ...equalizer };
    if (typeof normalizeLoudness === 'boolean')
      req.user.audioPreferences.normalizeLoudness = normalizeLoudness;
    if (typeof crossfadeDuration === 'number')
      req.user.audioPreferences.crossfadeDuration = Math.min(12, Math.max(0, crossfadeDuration));

    await req.user.save();
    res.json({ success: true, message: 'Audio preferences updated 🎚️', audioPreferences: req.user.audioPreferences });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── Feature 6 — DEVICE MANAGEMENT ──────────────────────────────────────────
// GET /api/offline/devices
router.get('/devices', protect, async (req, res) => {
  res.json({ success: true, devices: req.user.devices, maxDevices: req.user.maxDevices });
});

// DELETE /api/offline/devices/:deviceId — remove a device
router.delete('/devices/:deviceId', protect, async (req, res) => {
  try {
    req.user.devices = req.user.devices.filter((d) => d.deviceId !== req.params.deviceId);
    await req.user.save();
    res.json({ success: true, message: 'Device removed.', devices: req.user.devices });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
