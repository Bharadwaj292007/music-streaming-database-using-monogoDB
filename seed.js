require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./db');
const Song     = require('./Song');
const { Artist, Album } = require('./ArtistAlbum');
const User     = require('./User');
const Playlist = require('./Playlist');

const seed = async () => {
  await connectDB();

  // Clear existing data
  await Promise.all([
    Song.deleteMany(), Artist.deleteMany(), Album.deleteMany(),
    User.deleteMany(), Playlist.deleteMany(),
  ]);
  console.log('🗑️  Cleared existing data');

  // ─── ARTISTS ────────────────────────────────────────────────────────────
  const artists = await Artist.insertMany([
    { name: 'The Midnight', genres: ['synthwave', 'pop'], country: 'US', verified: true, monthlyListeners: 2800000, popularityScore: 92 },
    { name: 'Billie Eilish', genres: ['pop', 'indie'],    country: 'US', verified: true, monthlyListeners: 68000000, popularityScore: 99 },
    { name: 'Tame Impala',  genres: ['psychedelic', 'indie rock'], country: 'AU', verified: true, monthlyListeners: 15000000, popularityScore: 95 },
    { name: 'Neon Trees',   genres: ['indie pop', 'rock'], country: 'US', verified: true, monthlyListeners: 3000000, popularityScore: 80 },
    { name: 'FKJ',          genres: ['electronic', 'jazz'], country: 'FR', verified: true, monthlyListeners: 4500000, popularityScore: 88 },
  ]);
  console.log('🎤 Artists seeded');

  // ─── ALBUMS ─────────────────────────────────────────────────────────────
  const albums = await Album.insertMany([
    { title: 'Endless Summer', artist: artists[0]._id, genre: 'synthwave', releaseDate: new Date('2022-06-01'), type: 'album' },
    { title: 'Happier Than Ever', artist: artists[1]._id, genre: 'pop', releaseDate: new Date('2021-07-30'), type: 'album' },
    { title: 'The Slow Rush',   artist: artists[2]._id, genre: 'psychedelic', releaseDate: new Date('2020-02-14'), type: 'album' },
  ]);
  console.log('💿 Albums seeded');

  // ─── SONGS ──────────────────────────────────────────────────────────────
  const songs = await Song.insertMany([
    {
      title: 'Sunset',
      artist: artists[0]._id,
      album:  albums[0]._id,
      genre:  'synthwave',
      duration: 245,
      mood: ['happy', 'calm'],
      tempo: 102,
      popularityScore: 88,
      tags: ['retro', 'summer', 'drive'],
      audioFormats: [
        { quality: 'standard', bitrate: '128kbps', format: 'mp3',  fileUrl: '/audio/sunset_128.mp3', fileSize: 3900 },
        { quality: 'high',     bitrate: '320kbps', format: 'mp3',  fileUrl: '/audio/sunset_320.mp3', fileSize: 9800 },
        { quality: 'lossless', bitrate: 'FLAC',    format: 'flac', fileUrl: '/audio/sunset.flac',    fileSize: 28000, sampleRate: 44100, bitDepth: 24 },
      ],
      lyrics: {
        isSynced: true,
        language: 'en',
        provider: 'Genius',
        plainText: 'Driving down the highway, sunset in my eyes\nFeel the wind around me, touching summer skies',
        lines: [
          { timestamp: 2500,  text: 'Driving down the highway, sunset in my eyes' },
          { timestamp: 6800,  text: 'Feel the wind around me, touching summer skies' },
          { timestamp: 11200, text: 'Every road behind me, every dream ahead' },
        ],
      },
    },
    {
      title: 'Happier Than Ever',
      artist: artists[1]._id,
      album:  albums[1]._id,
      genre:  'pop',
      duration: 298,
      mood: ['sad', 'calm'],
      tempo: 68,
      popularityScore: 97,
      tags: ['emotional', 'powerful', 'breakup'],
      audioFormats: [
        { quality: 'standard', bitrate: '128kbps', format: 'aac', fileUrl: '/audio/happier_128.aac', fileSize: 4700 },
        { quality: 'high',     bitrate: '320kbps', format: 'aac', fileUrl: '/audio/happier_320.aac', fileSize: 11900 },
        { quality: 'lossless', bitrate: 'FLAC',    format: 'flac', fileUrl: '/audio/happier.flac',  fileSize: 35000 },
      ],
      lyrics: {
        isSynced: false,
        language: 'en',
        provider: 'Genius',
        plainText: 'I had a dream that I was in your shoes\nAnd felt the weight of everything you choose',
      },
    },
    {
      title: 'Let It Happen',
      artist: artists[2]._id,
      album:  albums[2]._id,
      genre:  'psychedelic',
      duration: 467,
      mood: ['energetic', 'happy'],
      tempo: 118,
      popularityScore: 95,
      tags: ['psychedelic', 'trippy', 'indie'],
      audioFormats: [
        { quality: 'standard', bitrate: '128kbps', format: 'mp3',  fileUrl: '/audio/letit_128.mp3', fileSize: 7400 },
        { quality: 'high',     bitrate: '320kbps', format: 'mp3',  fileUrl: '/audio/letit_320.mp3', fileSize: 18600 },
        { quality: 'lossless', bitrate: 'FLAC',    format: 'flac', fileUrl: '/audio/letit.flac',    fileSize: 54000 },
      ],
      lyrics: {
        isSynced: true,
        language: 'en',
        provider: 'Musixmatch',
        plainText: 'It was always going to happen, I can feel it in my bones now',
        lines: [
          { timestamp: 10000, text: 'It was always going to happen' },
          { timestamp: 14000, text: 'I can feel it in my bones now' },
        ],
      },
    },
    {
      title: 'Vibin',
      artist: artists[4]._id,
      genre:  'electronic',
      duration: 188,
      mood: ['focused', 'calm'],
      tempo: 88,
      popularityScore: 82,
      tags: ['jazz', 'chill', 'lofi', 'focus'],
      audioFormats: [
        { quality: 'standard', bitrate: '128kbps', format: 'mp3',  fileUrl: '/audio/vibin_128.mp3', fileSize: 3000 },
        { quality: 'high',     bitrate: '320kbps', format: 'mp3',  fileUrl: '/audio/vibin_320.mp3', fileSize: 7500 },
      ],
      lyrics: { isSynced: false, language: 'en', plainText: '[Instrumental]' },
    },
  ]);
  console.log('🎵 Songs seeded');

  // Update album song refs
  await Album.findByIdAndUpdate(albums[0]._id, { songs: [songs[0]._id], totalTracks: 1 });
  await Album.findByIdAndUpdate(albums[1]._id, { songs: [songs[1]._id], totalTracks: 1 });
  await Album.findByIdAndUpdate(albums[2]._id, { songs: [songs[2]._id], totalTracks: 1 });

  // ─── USERS ──────────────────────────────────────────────────────────────
  const users = await User.insertMany([
    {
      username: 'alex_music',
      email:    'alex@example.com',
      password: 'password123',
      fullName: 'Alex Johnson',
      isPremium: true,
      subscription: { plan: 'premium', isActive: true, startDate: new Date(), endDate: new Date(Date.now() + 30 * 86400000) },
      audioPreferences: { streamingQuality: 'lossless', downloadQuality: 'lossless' },
      tasteProfile: {
        favoriteGenres: ['synthwave', 'electronic'],
        moodPreferences: ['energetic', 'happy'],
        topGenresScore: new Map([['synthwave', 45], ['electronic', 30], ['pop', 15]]),
      },
    },
    {
      username: 'jazz_fan',
      email:    'jazz@example.com',
      password: 'password123',
      fullName: 'Jordan Lee',
      isPremium: false,
      tasteProfile: {
        favoriteGenres: ['jazz', 'electronic'],
        moodPreferences: ['calm', 'focused'],
      },
    },
  ]);
  console.log('👤 Users seeded');

  // ─── PLAYLISTS ───────────────────────────────────────────────────────────
  await Playlist.insertMany([
    {
      name: 'Summer Vibes 🌊',
      owner: users[0]._id,
      type: 'personal',
      visibility: 'public',
      songs: [
        { song: songs[0]._id, addedBy: users[0]._id, order: 0 },
        { song: songs[2]._id, addedBy: users[0]._id, order: 1 },
      ],
    },
    {
      name: 'Chill & Focus 🎧',
      owner: users[1]._id,
      type: 'collaborative',
      isCollaborative: true,
      visibility: 'public',
      inviteLink: 'chill-focus-abc123xyz456',
      collaborators: [
        { user: users[0]._id, role: 'contributor', inviteStatus: 'accepted', canAddSongs: true },
      ],
      songs: [
        { song: songs[3]._id, addedBy: users[1]._id, order: 0 },
        { song: songs[1]._id, addedBy: users[0]._id, order: 1 },
      ],
    },
  ]);
  console.log('📋 Playlists seeded');

  console.log('\n✅ Database seeded successfully!');
  console.log('─────────────────────────────────');
  console.log('Test Credentials:');
  console.log('  Premium User — alex@example.com / password123');
  console.log('  Free User    — jazz@example.com / password123');
  console.log('─────────────────────────────────');
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ Seed error:', err);
  process.exit(1);
});
