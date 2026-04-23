const express = require('express');
const router = express.Router();
const Song = require('../models/Song');

// GET all songs
router.get('/', async (req, res) => {
  try {
    const songs = await Song.find();
    res.json(songs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST add new song
router.post('/', async (req, res) => {
  try {
    const newSong = new Song({
      title: req.body.title,
      artist: req.body.artist
    });

    const savedSong = await newSong.save();
    res.json(savedSong);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;