# 🎵 Music Streaming Platform — MongoDB + Node.js

A full-featured music streaming backend with 7 core features, built with Express.js and MongoDB.

---

## 🚀 Quick Start

### Prerequisites
- Node.js v18+
- MongoDB running locally (`mongod`) OR MongoDB Atlas URI

### Installation
```bash
cd music-streaming
npm install
```

### Configure Environment
Edit `.env`:
```
MONGO_URI=mongodb://localhost:27017/music_streaming_db
JWT_SECRET=your_secret_key
PORT=5000
```

### Seed Sample Data
```bash
npm run seed
```

### Start Server
```bash
npm run dev      # development (nodemon)
npm start        # production
```

Server runs at: **http://localhost:5000**

---

## 📦 Project Structure
```
music-streaming/
├── server.js               # Entry point
├── .env                    # Environment variables
├── config/
│   └── db.js               # MongoDB connection
├── models/
│   ├── User.js             # Users, devices, taste profile, offline songs
│   ├── Song.js             # Songs, audio formats, lyrics
│   ├── ArtistAlbum.js      # Artists & Albums
│   └── Playlist.js         # Playlists + collaboration
├── routes/
│   ├── auth.js             # Register / Login / Me
│   ├── songs.js            # Songs + Search + Stream + Lyrics
│   ├── playlists.js        # Playlist CRUD + Auto-generate + Collaboration
│   └── offline.js          # Offline downloads + Audio settings + Devices
├── middleware/
│   └── auth.js             # JWT protect + device register + premium check
└── utils/
    └── seed.js             # Sample data seeder
```

---

## ✨ Features & API Endpoints

### 1️⃣ Personalized Playlists For Your Taste

Auto-generates playlists based on user listening history.

```http
POST /api/playlists/generate
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "taste",     # taste | mood | genre | discover
  "limit": 30,
  "moods": ["happy", "energetic"],
  "genres": ["pop", "synthwave"]
}
```

**Taste Profile tracking** — updated automatically on every play:
- `tasteProfile.topGenresScore` — genre play counts (Map)
- `tasteProfile.recentlyPlayed` — last 100 songs with timestamps
- `tasteProfile.moodPreferences` — preferred moods

---

### 2️⃣ High-Quality Audio Options

| Quality   | Bitrate  | Format | Subscription |
|-----------|----------|--------|--------------|
| Low       | 96 kbps  | mp3    | Free         |
| Standard  | 128 kbps | aac    | Free         |
| High      | 320 kbps | mp3    | Premium      |
| Lossless  | FLAC     | flac   | Premium      |

**Stream a song with quality selection:**
```http
GET /api/songs/:id/stream?quality=lossless
Authorization: Bearer <token>
```

**Update audio preferences:**
```http
PUT /api/offline/audio-preferences
Authorization: Bearer <token>

{
  "streamingQuality": "high",
  "downloadQuality": "lossless",
  "equalizer": { "bass": 3, "mid": 0, "treble": 1 },
  "normalizeLoudness": true,
  "crossfadeDuration": 5
}
```

---

### 3️⃣ Offline Listening For On-The-Go

```http
# Download a song for offline use
POST /api/offline/songs/:songId
Authorization: Bearer <token>
{ "quality": "high", "deviceId": "iphone-abc123" }

# List offline songs
GET /api/offline/songs

# Remove from offline
DELETE /api/offline/songs/:songId
```

Limits:
- Free: 50 songs offline
- Premium: 500 songs offline
- Lossless offline: Premium only

---

### 4️⃣ Collaborative Playlists For Group Fun

**Create a collaborative playlist:**
```http
POST /api/playlists
Authorization: Bearer <token>
{ "name": "Road Trip 🚗", "isCollaborative": true, "visibility": "public" }
```
→ Returns `inviteLink` for sharing.

**Join via invite link:**
```http
POST /api/playlists/join/:inviteLink
Authorization: Bearer <token>
```

**Add a song (owner or contributor):**
```http
POST /api/playlists/:id/songs
Authorization: Bearer <token>
{ "songId": "...", "note": "Perfect for the vibe!" }
```

**Activity log:**
```http
GET /api/playlists/:id/activity
```
Tracks: `added_song`, `removed_song`, `joined`, `left`, `edited_info`

---

### 5️⃣ Smart Search Functions To Find Songs Fast

```http
GET /api/songs/search?q=sunset&type=all
GET /api/songs/search?q=driving&type=lyrics
GET /api/songs/search?q=summer&type=tag
GET /api/songs/search?q=chill&genre=electronic&mood=calm
GET /api/songs/search?q=fast&minBpm=120&maxBpm=160
```

Search types:
| type    | Searches in                          |
|---------|--------------------------------------|
| `all`   | Title + Lyrics + Tags (full-text)    |
| `title` | Song title only                       |
| `lyrics`| Lyric text snippet match             |
| `tag`   | Tags (genre, mood keywords)           |

Results ranked by **text relevance score** + **popularity score**.

---

### 6️⃣ Device Compatibility For Seamless Streaming

Send device headers with every request:
```
x-device-id: iphone-xyz-123
x-device-name: My iPhone 15
x-device-type: mobile        # mobile | desktop | tablet | smart_tv | web
x-platform: iOS
```

**Device types supported:** Mobile, Desktop, Tablet, Smart TV, Web

```http
# List registered devices
GET /api/offline/devices

# Remove a device
DELETE /api/offline/devices/:deviceId
```

Limits: 5 devices (Free), extendable with Premium.

---

### 7️⃣ Integrated Lyrics To Enhance Engagement

```http
# Plain text lyrics
GET /api/songs/:id/lyrics

# Synced (karaoke-style) lyrics with timestamps
GET /api/songs/:id/lyrics?synced=true
```

**Synced lyrics response:**
```json
{
  "isSynced": true,
  "syncedLines": [
    { "timestamp": 2500, "text": "Driving down the highway" },
    { "timestamp": 6800, "text": "Feel the wind around me" }
  ]
}
```
`timestamp` = milliseconds from song start. Use it to highlight lyrics in real-time!

---

## 🔐 Authentication

```http
# Register
POST /api/auth/register
{ "username": "...", "email": "...", "password": "...", "fullName": "..." }

# Login
POST /api/auth/login
{ "email": "...", "password": "..." }

# Get current user
GET /api/auth/me
Authorization: Bearer <token>
```

---

## 🧪 Test Accounts (after `npm run seed`)

| User        | Email                | Password    | Plan    |
|-------------|----------------------|-------------|---------|
| alex_music  | alex@example.com     | password123 | Premium |
| jazz_fan    | jazz@example.com     | password123 | Free    |

---

## 🗃️ MongoDB Collections

| Collection  | Purpose                                  |
|-------------|------------------------------------------|
| `users`     | Auth, devices, taste profile, offline    |
| `songs`     | Tracks, audio formats, lyrics            |
| `artists`   | Artist profiles and metadata             |
| `albums`    | Album groupings                          |
| `playlists` | Personal, collaborative, auto-generated  |

---

## 📝 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Database:** MongoDB + Mongoose
- **Auth:** JWT (JSON Web Tokens)
- **Password:** bcryptjs (salt rounds: 12)
- **Dev:** nodemon
