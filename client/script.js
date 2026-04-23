const API = "http://localhost:5000/api/songs";

async function addSong() {
  const title = document.getElementById('title').value;
  const artist = document.getElementById('artist').value;

  await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, artist })
  });

  getSongs();
}

async function getSongs() {
  try {
    const res = await fetch(API);
    const data = await res.json();

    const list = document.getElementById('songs');
    list.innerHTML = "";

    data.forEach(song => {
     const div = document.createElement('div');
div.className = "song";
div.innerHTML = `
  ${song.title} - ${song.artist}
  <button onclick="playSong('${song.title}')">Play</button>
  <button onclick="addToPlaylist('${song._id}')">Add</button>
`;
list.appendChild(div);
    });
  } catch (err) {
    console.error("Error loading songs:", err);
  }
}

// auto load
window.onload = getSongs;