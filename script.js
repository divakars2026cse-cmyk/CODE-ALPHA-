// ================= 1. DATA =================
// Give every song a unique id. Playlists remember songs by id.
// Replace src with your own files, e.g. "songs/mysong.mp3".
const DEMO_LRC = `
[00:00.00]♪ Intro ♪
[00:08.00]Press play and let the music start
[00:16.00]Every beat is a brand new page
[00:24.00]Close your eyes and feel the sound
[00:32.00]Let the rhythm set the stage
[00:40.00]Hands up high, we're moving now
[00:48.00]Nothing in the world can slow us down
[00:56.00]♪ Instrumental ♪`;

const songs = [
  { id: 1, title: "SoundHelix Song 1", artist: "T. Schürger", mood: "focus",   lyrics: DEMO_LRC, src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { id: 2, title: "SoundHelix Song 2", artist: "T. Schürger", mood: "workout", lyrics: DEMO_LRC, src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { id: 3, title: "SoundHelix Song 3", artist: "T. Schürger", mood: "chill",   lyrics: "",       src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
  { id: 4, title: "SoundHelix Song 4", artist: "T. Schürger", mood: "focus",   lyrics: "",       src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3" },
  { id: 5, title: "SoundHelix Song 5", artist: "T. Schürger", mood: "workout", lyrics: "",       src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3" }
];
const MOODS = ["all", "focus", "workout", "chill"];

// ================= 2. ELEMENTS, HELPERS & STATE =================
const $ = id => document.getElementById(id);
const audio = new Audio();
const el = {
  title: $("title"), artist: $("artist"), vinyl: $("vinyl"),
  play: $("play"), prev: $("prev"), next: $("next"),
  progress: $("progress"), volume: $("volume"),
  current: $("current"), duration: $("duration"),
  loop: $("loop"), autoplay: $("autoplay"), mic: $("mic"),
  sleep: $("sleep"), sleepLabel: $("sleepLabel"),
  suggest: $("suggest"), chips: $("chips"), homeList: $("homeList"),
  plBody: $("plBody"), lyrics: $("lyrics"), lyrTitle: $("lyrTitle"), editLyrics: $("editLyrics"),
  toast: $("toast")
};
const views = { home: $("viewHome"), playlists: $("viewPlaylists"), lyrics: $("viewLyrics") };
const tabs = document.querySelectorAll(".tab");
const dlg = $("dlg");

const byId = id => songs.find(s => s.id === id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const format = s => isFinite(s) ? Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0") : "0:00";
const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

function fillBar(input) {
  const pct = ((input.value - input.min) / (input.max - input.min)) * 100;
  input.style.setProperty("--fill", pct + "%");
}
function toast(msg) {
  el.toast.textContent = msg;
  el.toast.classList.add("show");
  clearTimeout(toast.id);
  toast.id = setTimeout(() => el.toast.classList.remove("show"), 2500);
}

let playlists = load("wavely-playlists", []);   // [{ id, name, songIds: [] }]
let userLyrics = load("wavely-lyrics", {});     // { songId: "lrc text" }
let loop = load("wavely-loop", "off");          // "off" | "one" | "all"
let mood = "all";
let openPl = null;                              // id of the playlist being viewed
let current = songs[0].id;                      // id of the song loaded in the player
let queue = songs.map(s => s.id);               // ids that next/previous move through
let autoplay = true;
let lines = [], synced = false, activeLine = -1;
const durations = {};

// ================= 3. CORE PLAYBACK =================
function loadSong(id) {
  current = id;
  const s = byId(id);
  audio.src = s.src;
  el.title.textContent = s.title;
  el.artist.textContent = s.artist;
  el.lyrTitle.textContent = s.title;
  el.progress.value = 0; fillBar(el.progress);
  el.current.textContent = "0:00"; el.duration.textContent = "0:00";
  loadLyrics();
  render();
  updateMediaSession();
}
const play = () => audio.play().catch(() => {});
const pause = () => audio.pause();

// Start a song and remember which list it came from (Home or a playlist)
function playFrom(id, ids) { queue = ids; loadSong(id); play(); }

function step(dir) {
  const p = queue.indexOf(current);
  const n = p === -1 ? 0 : (p + dir + queue.length) % queue.length;
  loadSong(queue[n]);
  play();
}
const next = () => step(1);
function prev() {
  if (audio.currentTime > 3) { audio.currentTime = 0; return; }
  step(-1);
}

// ================= 4. LOOP MODES =================
const LOOPS = {
  off: ["🔁 Loop off", "Loop is off"],
  one: ["🔂 Loop song", "Repeating this song"],
  all: ["🔁 Loop list", "Repeating the whole list"]
};
function applyLoop() {
  audio.loop = loop === "one";                 // the browser repeats one song for us
  el.loop.textContent = LOOPS[loop][0];
  el.loop.setAttribute("aria-pressed", loop !== "off");
  save("wavely-loop", loop);
}
function cycleLoop() {
  loop = { off: "one", one: "all", all: "off" }[loop];
  applyLoop();
  toast(LOOPS[loop][1]);
}

// ================= 5. RENDERING =================
function render() { renderHome(); renderPlaylists(); }

function showView(v) {
  Object.entries(views).forEach(([name, node]) => node.hidden = name !== v);
  tabs.forEach(t => t.classList.toggle("on", t.dataset.view === v));
}
tabs.forEach(t => t.onclick = () => showView(t.dataset.view));

// One song row. Pass `pl` to show a remove button (inside a playlist) instead of the add button.
function songRow(id, ids, pl) {
  const s = byId(id);
  const li = document.createElement("li");
  li.className = "item" + (id === current ? " active" : "");
  li.innerHTML =
    `<button class="song"><span>${esc(s.title)}<small>${esc(s.artist)}</small></span>
       <span class="meta">${durations[id] || ""}<br><span class="tag">${s.mood}</span></span></button>` +
    (pl
      ? `<button class="icon" title="Remove from playlist" aria-label="Remove from playlist">✕</button>`
      : `<button class="icon" title="Add to playlist" aria-label="Add to playlist">＋</button>`);
  const [main, action] = li.querySelectorAll("button");
  main.onclick = () => playFrom(id, ids);
  action.onclick = () => pl ? removeFromPlaylist(pl, id) : openAddDialog(id);
  return li;
}

// ----- Home -----
const homeIds = () => songs.filter(s => mood === "all" || s.mood === mood).map(s => s.id);

function renderHome() {
  el.chips.innerHTML = "";
  MOODS.forEach(m => {
    const b = document.createElement("button");
    b.className = "chip" + (m === mood ? " on" : "");
    b.textContent = m[0].toUpperCase() + m.slice(1);
    b.onclick = () => { mood = m; renderHome(); };
    el.chips.appendChild(b);
  });
  el.homeList.innerHTML = "";
  const ids = homeIds();
  ids.forEach(id => el.homeList.appendChild(songRow(id, ids)));
}

function showSuggestion() {
  const h = new Date().getHours();
  let greeting = "Good evening", pick = "chill";
  if (h >= 5 && h < 12) { greeting = "Good morning"; pick = "focus"; }
  else if (h >= 12 && h < 18) { greeting = "Good afternoon"; pick = "workout"; }
  el.suggest.innerHTML = `<span>${greeting}! Try <b>${pick}</b> music.</span><button>Play</button>`;
  el.suggest.querySelector("button").onclick = () => {
    mood = pick;
    const ids = homeIds();
    playFrom(ids[0], ids);
  };
}

// ================= 6. PLAYLISTS =================
function createPlaylist(name) {
  name = name.trim();
  if (!name) { toast("Type a playlist name first"); return null; }
  const pl = { id: Date.now(), name, songIds: [] };
  playlists.push(pl);
  save("wavely-playlists", playlists);
  return pl;
}
function addToPlaylist(pl, songId) {
  if (pl.songIds.includes(songId)) { toast("Already in " + pl.name); return; }
  pl.songIds.push(songId);
  save("wavely-playlists", playlists);
  toast("Added to " + pl.name);
  render();
}
function removeFromPlaylist(pl, songId) {
  pl.songIds = pl.songIds.filter(x => x !== songId);
  save("wavely-playlists", playlists);
  render();
}
function deletePlaylist(pl) {
  if (!confirm(`Delete playlist "${pl.name}"?`)) return;
  playlists = playlists.filter(p => p.id !== pl.id);
  save("wavely-playlists", playlists);
  openPl = null;
  render();
}

function renderPlaylists() {
  const body = el.plBody;
  const pl = playlists.find(p => p.id === openPl);

  // --- Inside one playlist ---
  if (pl) {
    body.innerHTML = `<div class="pl-head">
        <button class="pill" id="plBack">← Back</button>
        <h3>${esc(pl.name)}</h3>
        <button class="pill on" id="plPlay">▶ Play all</button>
        <button class="icon" id="plDel" title="Delete playlist" aria-label="Delete playlist">🗑</button>
      </div><ul id="plSongs"></ul>`;
    $("plBack").onclick = () => { openPl = null; renderPlaylists(); };
    $("plPlay").onclick = () => pl.songIds.length ? playFrom(pl.songIds[0], pl.songIds) : toast("This playlist is empty");
    $("plDel").onclick = () => deletePlaylist(pl);
    const ul = $("plSongs");
    if (!pl.songIds.length) ul.innerHTML = `<p class="empty">This playlist is empty.<br>Go to Home and tap ＋ on a song to add it.</p>`;
    pl.songIds.forEach(id => ul.appendChild(songRow(id, pl.songIds, pl)));
    return;
  }

  // --- List of playlists ---
  body.innerHTML = `<div class="form-row">
      <input id="plName" placeholder="New playlist name" maxlength="30" aria-label="New playlist name">
      <button class="pill on" id="plCreate">Create</button>
    </div><div id="plList"></div>`;
  const create = () => {
    const made = createPlaylist($("plName").value);
    if (made) { openPl = made.id; toast("Playlist created. Add songs from Home."); renderPlaylists(); }
  };
  $("plCreate").onclick = create;
  $("plName").onkeydown = e => { if (e.key === "Enter") create(); };

  const list = $("plList");
  if (!playlists.length) list.innerHTML = `<p class="empty">No playlists yet.<br>Create one above, then add songs from Home with the ＋ button.</p>`;
  playlists.forEach(p => {
    const card = document.createElement("div");
    card.className = "plcard";
    card.innerHTML = `<button class="song"><span>${esc(p.name)}<small>${p.songIds.length} songs</small></span></button>
                      <button class="icon" title="Play playlist" aria-label="Play playlist">▶</button>`;
    const [open, playBtn] = card.querySelectorAll("button");
    open.onclick = () => { openPl = p.id; renderPlaylists(); };
    playBtn.onclick = () => p.songIds.length ? playFrom(p.songIds[0], p.songIds) : toast("This playlist is empty");
    list.appendChild(card);
  });
}

// Pop-up: choose which playlist gets this song
function openAddDialog(id) {
  const s = byId(id);
  dlg.innerHTML = `<div class="box">
      <h3>Add “${esc(s.title)}” to…</h3>
      <div class="dlg-list"></div>
      <div class="form-row">
        <input id="newPl" placeholder="New playlist name" maxlength="30" aria-label="New playlist name">
        <button class="pill on" id="newPlBtn">Create + add</button>
      </div>
      <button class="pill" id="dlgClose">Close</button>
    </div>`;
  const list = dlg.querySelector(".dlg-list");
  if (!playlists.length) list.innerHTML = `<p class="empty">No playlists yet. Create your first one below.</p>`;
  playlists.forEach(pl => {
    const b = document.createElement("button");
    b.className = "song";
    b.innerHTML = `<span>${esc(pl.name)}<small>${pl.songIds.length} songs</small></span>
                   <span class="meta">${pl.songIds.includes(id) ? "✓ Added" : ""}</span>`;
    b.onclick = () => { addToPlaylist(pl, id); dlg.close(); };
    list.appendChild(b);
  });
  $("newPlBtn").onclick = () => {
    const pl = createPlaylist($("newPl").value);
    if (pl) { addToPlaylist(pl, id); dlg.close(); }
  };
  $("dlgClose").onclick = () => dlg.close();
  dlg.showModal();
}
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };   // click outside to close

// ================= 7. LYRICS (view, sync, edit) =================
const lyricsFor = id => userLyrics[id] ?? byId(id).lyrics ?? "";

// Lines like [01:23.50] text are synced. Lines without a time are shown as plain lyrics.
function parseLyrics(text) {
  const timed = [], plain = [];
  text.split("\n").forEach(l => {
    const m = l.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/);
    if (m) timed.push({ time: +m[1] * 60 + parseFloat(m[2]), text: m[3] });
    else if (l.trim()) plain.push({ time: null, text: l.trim() });
  });
  timed.sort((a, b) => a.time - b.time);
  return timed.length ? { lines: timed, synced: true } : { lines: plain, synced: false };
}
function loadLyrics() {
  const r = parseLyrics(lyricsFor(current));
  lines = r.lines; synced = r.synced; activeLine = -1;
  el.editLyrics.textContent = lines.length ? "✎ Edit lyrics" : "＋ Add lyrics";
  renderLyrics();
}
function renderLyrics() {
  el.lyrics.classList.toggle("synced", synced);
  if (!lines.length) {
    el.lyrics.innerHTML = `<div class="empty">No lyrics for this song yet.<br><button class="pill on" id="addLyr">Add lyrics</button></div>`;
    $("addLyr").onclick = openLyricsDialog;
    return;
  }
  el.lyrics.innerHTML = lines.map(l => `<p class="line${synced ? "" : " plain"}">${esc(l.text)}</p>`).join("");
}
function syncLyrics() {
  if (!synced) return;
  let idx = -1;
  lines.forEach((l, i) => { if (audio.currentTime >= l.time) idx = i; });
  if (idx === activeLine) return;
  activeLine = idx;
  const nodes = el.lyrics.querySelectorAll(".line");
  nodes.forEach((n, i) => n.classList.toggle("active", i === idx));
  if (idx >= 0) {
    const n = nodes[idx];
    el.lyrics.scrollTo({ top: n.offsetTop - el.lyrics.clientHeight / 2 + n.clientHeight / 2, behavior: "smooth" });
  }
}

function openLyricsDialog() {
  const s = byId(current);
  dlg.innerHTML = `<div class="box">
      <h3>Lyrics: ${esc(s.title)}</h3>
      <p class="hint">One line per row. Start a line with a time like [00:12.50] for karaoke highlighting.
        Tip: let the song keep playing, put the cursor on a line and press Stamp time.
        Lines without a time show as plain lyrics.</p>
      <textarea id="lyrText" rows="10" spellcheck="false" placeholder="[00:00.00] First line"></textarea>
      <div class="form-row">
        <button class="pill" id="lyrStamp">⏱ Stamp time</button>
        <button class="pill on" id="lyrSave">Save</button>
      </div>
      <div class="form-row">
        <button class="pill" id="lyrReset">Reset to original</button>
        <button class="pill" id="lyrCancel">Cancel</button>
      </div>
    </div>`;
  const box = $("lyrText");
  box.value = lyricsFor(current).trim();

  $("lyrStamp").onclick = () => {
    const pos = box.selectionStart;
    const start = pos ? box.value.lastIndexOf("\n", pos - 1) + 1 : 0;
    const t = audio.currentTime;
    const stamp = `[${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}]`;
    box.setRangeText(stamp, start, start, "end");
    box.focus();
  };
  $("lyrSave").onclick = () => {
    userLyrics[current] = box.value;
    save("wavely-lyrics", userLyrics);
    loadLyrics(); dlg.close(); toast("Lyrics saved");
  };
  $("lyrReset").onclick = () => {
    delete userLyrics[current];
    save("wavely-lyrics", userLyrics);
    loadLyrics(); dlg.close(); toast("Lyrics reset");
  };
  $("lyrCancel").onclick = () => dlg.close();
  dlg.showModal();
}
el.editLyrics.onclick = openLyricsDialog;

// ================= 8. SLEEP TIMER (with fade-out) =================
let sleepTimer = null, sleepLeft = 0;
el.sleep.onchange = () => {
  clearInterval(sleepTimer);
  audio.volume = el.volume.value;
  const mins = parseFloat(el.sleep.value);
  if (!mins) { el.sleepLabel.textContent = ""; return; }
  sleepLeft = Math.round(mins * 60);
  el.sleepLabel.textContent = format(sleepLeft) + " left";
  sleepTimer = setInterval(() => {
    sleepLeft--;
    el.sleepLabel.textContent = format(sleepLeft) + " left";
    if (sleepLeft <= 10) audio.volume = el.volume.value * Math.max(sleepLeft, 0) / 10; // gradual fade
    if (sleepLeft <= 0) {
      clearInterval(sleepTimer);
      pause();
      audio.volume = el.volume.value;
      el.sleep.value = "0"; el.sleepLabel.textContent = "";
      toast("Sleep timer finished. Good night!");
    }
  }, 1000);
};

// ================= 9. VOICE CONTROL =================
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!SR) {
  el.mic.hidden = true;               // not supported (e.g. Firefox)
} else {
  const rec = new SR();
  rec.lang = "en-US";
  rec.onresult = e => handleVoice(e.results[0][0].transcript.toLowerCase());
  rec.onend = () => el.mic.classList.remove("listening");
  rec.onerror = () => toast("Couldn't hear that. Try again.");
  el.mic.onclick = () => {
    try { rec.start(); el.mic.classList.add("listening"); toast("Listening..."); } catch (e) {}
  };
}
function handleVoice(said) {
  toast(`Heard: "${said}"`);
  const vol = d => { el.volume.value = Math.min(1, Math.max(0, +el.volume.value + d)); el.volume.dispatchEvent(new Event("input")); };
  if (said.includes("pause") || said.includes("stop")) pause();
  else if (said.includes("next") || said.includes("skip")) next();
  else if (said.includes("previous") || said.includes("back")) prev();
  else if (said.includes("volume up") || said.includes("louder")) vol(0.2);
  else if (said.includes("volume down") || said.includes("quieter")) vol(-0.2);
  else if (said.includes("loop") || said.includes("repeat")) cycleLoop();
  else if (said.includes("play")) play();
  else toast("Try: play, pause, next, previous, loop, volume up");
}

// ================= 10. MEDIA SESSION (lock screen + headphone buttons) =================
function updateMediaSession() {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: byId(current).title,
    artist: byId(current).artist,
    artwork: [{ src: "icons/icon-512.png", sizes: "512x512", type: "image/png" }]
  });
}
if ("mediaSession" in navigator) {
  navigator.mediaSession.setActionHandler("play", play);
  navigator.mediaSession.setActionHandler("pause", pause);
  navigator.mediaSession.setActionHandler("nexttrack", next);
  navigator.mediaSession.setActionHandler("previoustrack", prev);
}

// ================= 11. EVENTS =================
el.play.onclick = () => (audio.paused ? play() : pause());
el.next.onclick = next;
el.prev.onclick = prev;
el.loop.onclick = cycleLoop;

audio.addEventListener("play", () => {
  el.play.innerHTML = "&#9208;"; el.play.setAttribute("aria-label", "Pause");
  el.vinyl.classList.add("playing");
});
audio.addEventListener("pause", () => {
  el.play.innerHTML = "&#9654;"; el.play.setAttribute("aria-label", "Play");
  el.vinyl.classList.remove("playing");
});
audio.addEventListener("loadedmetadata", () => {
  el.duration.textContent = format(audio.duration);
  durations[current] = format(audio.duration);
  render();
});
audio.addEventListener("timeupdate", () => {
  if (!audio.duration) return;
  el.progress.value = (audio.currentTime / audio.duration) * 100;
  fillBar(el.progress);
  el.current.textContent = format(audio.currentTime);
  syncLyrics();
});

// When a song ends: (loop "one" never reaches here, the browser repeats it)
audio.addEventListener("ended", () => {
  if (!autoplay) return;
  const isLast = queue.indexOf(current) >= queue.length - 1;
  if (!isLast || loop === "all") next();   // keep going, or wrap to the start when looping the list
});
audio.addEventListener("error", () => {
  el.title.textContent = "Can't load this song";
  el.artist.textContent = "Check the file path or your connection";
});

el.progress.oninput = () => {
  if (audio.duration) audio.currentTime = (el.progress.value / 100) * audio.duration;
  fillBar(el.progress);
};
el.volume.oninput = () => { audio.volume = el.volume.value; fillBar(el.volume); };

el.autoplay.onclick = () => {
  autoplay = !autoplay;
  el.autoplay.setAttribute("aria-pressed", autoplay);
  el.autoplay.textContent = autoplay ? "Autoplay on" : "Autoplay off";
};

// Space = play/pause (but never while typing)
document.addEventListener("keydown", e => {
  if (e.code === "Space" && !/BUTTON|INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
    e.preventDefault();
    audio.paused ? play() : pause();
  }
});

// ================= 12. PWA: register service worker =================
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

// ================= 13. START =================
audio.volume = el.volume.value;
fillBar(el.volume);
applyLoop();
showSuggestion();
loadSong(songs[0].id);
showView("home");