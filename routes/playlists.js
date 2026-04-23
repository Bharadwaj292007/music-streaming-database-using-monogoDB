const express = require('express');
const router = express.Router();
const Playlist = require('../models/Playlist');
const Song = require('../models/Song');

// Create playlist
router.post('/', async (req, res) => {
  try {
    const playlist = new Playlist({ name: req.body.name });
    await playlist.save();
    res.json(playlist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all playlists (with songs)
router.get('/', async (req, res) => {
  try {
    const playlists = await Playlist.find().populate('songs');
    res.json(playlists);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add song to playlist
router.post('/:id/add', async (req, res) => {
  try {
    const playlist = await Playlist.findById(req.params.id);
    playlist.songs.push(req.body.songId);
    await playlist.save();
    res.json(playlist);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;