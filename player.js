const tracks = [
  {
    title: "Super Again",
    artist: "Gainpas",
    album: "Gainpas · Singles",
    cover: "public/covers/super-again.png",
    src: "public/audio/super-again.wav",
  },
  {
    title: "Beautiful Again",
    artist: "Gainpas",
    album: "Gainpas · Singles",
    cover: "public/covers/beautiful-again.png",
    src: "public/audio/beautiful-again.wav",
  },
];

const audio = document.querySelector("#audio");
const screen = document.querySelector(".ipod-screen");
const playButton = document.querySelector("#play-button");
const seek = document.querySelector("#seek");
const status = document.querySelector("#player-status");
const trackTitle = document.querySelector("#track-title");
const trackArtist = document.querySelector("#track-artist");
const trackAlbum = document.querySelector("#track-album");
const albumCover = document.querySelector("#album-cover");
const currentTime = document.querySelector("#current-time");
const duration = document.querySelector("#duration");
const screenTitle = document.querySelector("#screen-title");
const backButton = document.querySelector("#back-button");
const mediaApp = document.querySelector("#media-app");
const mediaForm = document.querySelector("#media-form");
const mediaFile = document.querySelector("#media-file");
const mediaCaption = document.querySelector("#media-caption");
const mediaFeed = document.querySelector("#media-feed");
const mediaStatus = document.querySelector("#media-status");
const fileName = document.querySelector("#file-name");
const musicFile = document.querySelector("#music-file");
const musicFileName = document.querySelector("#music-file-name");
const musicStatus = document.querySelector("#music-status");
const databaseName = "gainpas-media";
let currentTrack = 0;
let currentView = "home";
let databasePromise;

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("Could not read the selected media."));
    reader.readAsDataURL(file);
  });
}

function updatePlayState() {
  const playing = !audio.paused;
  screen.classList.toggle("is-playing", playing);
  playButton.setAttribute("aria-label", playing ? "Pause" : "Play");
}

function updateProgress() {
  const progress = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
  seek.value = audio.duration ? Math.round((audio.currentTime / audio.duration) * 1000) : 0;
  seek.style.setProperty("--progress", `${progress}%`);
  currentTime.textContent = formatTime(audio.currentTime);
  duration.textContent = formatTime(audio.duration);
}

function showView(view) {
  currentView = view;
  screen.classList.toggle("show-library", view === "library");
  screen.classList.toggle("show-media", view === "media");
  mediaApp.hidden = view !== "media";
  screenTitle.textContent = view === "media" ? "Gainpas Media" : view === "library" ? "Music" : "Home";
  backButton.querySelector(".back-label").textContent = view === "media" || view === "library" ? "Home" : "Music";
  backButton.setAttribute("aria-label", view === "media" || view === "library" ? "Return to Home" : "Show song list");
  if (view === "media") loadMediaPosts();
}

function setTrack(index, autoplay = false) {
  currentTrack = (index + tracks.length) % tracks.length;
  const track = tracks[currentTrack];
  audio.src = track.src;
  audio.load();
  trackTitle.textContent = track.title;
  trackArtist.textContent = track.artist;
  trackAlbum.textContent = track.album;
  albumCover.hidden = !track.cover;
  if (track.cover) albumCover.src = track.cover;
  document.querySelectorAll(".song-row").forEach((card, cardIndex) => {
    const active = cardIndex === currentTrack;
    card.classList.toggle("is-active", active);
    if (active) card.setAttribute("aria-current", "true");
    else card.removeAttribute("aria-current");
  });
  currentTime.textContent = "0:00";
  duration.textContent = "0:00";
  seek.value = 0;
  seek.style.setProperty("--progress", "0%");
  status.textContent = "Ready to play";
  if (autoplay) startPlayback();
}

async function startPlayback() {
  try {
    await audio.play();
    status.textContent = "Now playing";
  } catch {
    status.textContent = "Tap play to start this song";
  }
}

function togglePlayback() {
  if (audio.paused) startPlayback();
  else audio.pause();
}

function openMediaDatabase() {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("This browser does not support local media storage."));
      return;
    }
    const request = indexedDB.open(databaseName, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("posts")) request.result.createObjectStore("posts", { keyPath: "id" });
      if (!request.result.objectStoreNames.contains("music")) request.result.createObjectStore("music", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open media storage."));
  });
  return databasePromise;
}

async function getMediaPosts() {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("posts", "readonly");
    const request = transaction.objectStore("posts").getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.createdAt - a.createdAt));
    request.onerror = () => reject(request.error || new Error("Could not read media posts."));
  });
}

async function getSavedMusic() {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("music", "readonly").objectStore("music").getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => a.createdAt - b.createdAt));
    request.onerror = () => reject(request.error || new Error("Could not read saved music."));
  });
}

async function saveMediaPost(post) {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("posts", "readwrite");
    transaction.objectStore("posts").put(post);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not save this post."));
    transaction.onabort = () => reject(transaction.error || new Error("Saving this post was cancelled."));
  });
}

async function saveMusic(track) {
  const db = await openMediaDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("music", "readwrite");
    transaction.objectStore("music").put(track);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not save this song."));
    transaction.onabort = () => reject(transaction.error || new Error("Saving this song was cancelled."));
  });
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function addSongRow(track, index) {
  const row = makeElement("button", "song-row");
  row.type = "button";
  row.dataset.track = String(index);
  row.append(makeElement("span", "row-marker", "♪"));
  const copy = makeElement("span", "row-copy");
  copy.append(makeElement("span", "row-title", track.title), makeElement("span", "row-subtitle", track.artist));
  row.append(copy, makeElement("span", "row-duration", "--:--"), makeElement("span", "row-chevron", "›"));
  row.lastElementChild.setAttribute("aria-hidden", "true");
  row.querySelector(".row-marker").setAttribute("aria-hidden", "true");
  row.querySelector(".row-duration").dataset.duration = String(index);
  document.querySelector(".song-rows").append(row);
  return row;
}

function updateSongCount() {
  document.querySelector("#song-count").textContent = `${tracks.length} ITEMS`;
}

async function restoreSavedMusic() {
  try {
    const savedTracks = await getSavedMusic();
    savedTracks.forEach((savedTrack) => {
      const track = {
        ...savedTrack,
        artist: "Your music",
        album: "Added to Home",
        cover: null,
      };
      tracks.push(track);
      addSongRow(track, tracks.length - 1);
    });
    updateSongCount();
  } catch (error) {
    musicStatus.textContent = error.message || "Could not load music saved on this device.";
  }
}

function clearFeed() {
  mediaFeed.replaceChildren();
}

function makePostCard(post) {
  const card = makeElement("article", "media-post");
  const heading = makeElement("div", "post-heading");
  heading.append(makeElement("span", "post-author", "You"), makeElement("time", "post-date", new Date(post.createdAt).toLocaleString()));
  card.append(heading, makeElement("p", "post-caption", post.caption));

  const preview = makeElement(post.mediaType.startsWith("video/") ? "video" : "img", "post-media");
  preview.src = post.mediaData;
  if (preview instanceof HTMLVideoElement) {
    preview.controls = true;
    preview.playsInline = true;
  } else {
    preview.alt = post.caption || "Shared photo";
  }
  card.append(preview);

  const actions = makeElement("div", "post-actions");
  const likeButton = makeElement("button", `media-action${post.liked ? " is-active" : ""}`, `♥ Like${post.likes ? ` · ${post.likes}` : ""}`);
  likeButton.type = "button";
  likeButton.setAttribute("aria-pressed", String(Boolean(post.liked)));
  likeButton.addEventListener("click", async () => {
    post.liked = !post.liked;
    post.likes = Math.max(0, post.likes + (post.liked ? 1 : -1));
    await persistAndRender(post);
  });

  const favoriteButton = makeElement("button", `media-action${post.favorited ? " is-active" : ""}`, post.favorited ? "★ Saved" : "☆ Favorite");
  favoriteButton.type = "button";
  favoriteButton.setAttribute("aria-pressed", String(Boolean(post.favorited)));
  favoriteButton.addEventListener("click", async () => {
    post.favorited = !post.favorited;
    await persistAndRender(post);
  });
  actions.append(likeButton, favoriteButton, makeElement("span", "post-count", `${post.comments.length} comments`));
  card.append(actions);

  const comments = makeElement("div", "comment-list");
  post.comments.forEach((comment) => {
    const line = makeElement("div", "comment");
    line.append(makeElement("strong", "", comment.author), document.createTextNode(comment.text));
    comments.append(line);
  });
  card.append(comments);

  const commentForm = makeElement("form", "comment-form");
  const commentInput = makeElement("input");
  commentInput.type = "text";
  commentInput.maxLength = 280;
  commentInput.placeholder = "Write a comment...";
  commentInput.setAttribute("aria-label", "Write a comment");
  commentInput.required = true;
  const commentButton = makeElement("button", "", "Comment");
  commentButton.type = "submit";
  commentForm.append(commentInput, commentButton);
  commentForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = commentInput.value.trim();
    if (!text) return;
    post.comments.push({ author: "You", text, createdAt: Date.now() });
    await persistAndRender(post);
  });
  card.append(commentForm);
  return card;
}

async function renderMediaPosts() {
  const posts = (await getMediaPosts()).filter((post) => typeof post.mediaData === "string" && typeof post.mediaType === "string");
  clearFeed();
  if (!posts.length) {
    mediaFeed.append(makeElement("p", "media-empty", "Your feed is a blank canvas. Share a photo or video to get started."));
    return;
  }
  posts.forEach((post) => mediaFeed.append(makePostCard(post)));
}

async function loadMediaPosts() {
  try {
    await renderMediaPosts();
  } catch (error) {
    mediaStatus.textContent = error.message || "Could not load Gainpas Media.";
  }
}

async function persistAndRender(post) {
  try {
    await saveMediaPost(post);
    mediaStatus.textContent = "Saved on this device.";
    await renderMediaPosts();
  } catch (error) {
    mediaStatus.textContent = error.message || "Could not save this change.";
  }
}

document.querySelectorAll('[data-action="previous"]').forEach((button) => {
  button.addEventListener("click", () => setTrack(currentTrack - 1, true));
});
document.querySelectorAll('[data-action="next"]').forEach((button) => {
  button.addEventListener("click", () => setTrack(currentTrack + 1, true));
});
playButton.addEventListener("click", togglePlayback);
backButton.addEventListener("click", () => {
  if (currentView === "media" || currentView === "library") showView("home");
  else showView("library");
});
document.querySelector("#library-button").addEventListener("click", () => showView("home"));
document.querySelector("#media-link").addEventListener("click", () => showView("media"));
document.querySelector(".song-rows").addEventListener("click", (event) => {
  const row = event.target.closest(".song-row");
  if (!row) return;
  setTrack(Number(row.dataset.track), true);
  showView("home");
});

mediaFile.addEventListener("change", () => {
  fileName.textContent = mediaFile.files[0]?.name || "No file selected";
});
musicFile.addEventListener("change", () => {
  musicFileName.textContent = musicFile.files[0]?.name || "Your music stays on this device";
});
document.querySelector("#add-music-button").addEventListener("click", async () => {
  const file = musicFile.files[0];
  if (!file) {
    musicStatus.textContent = "Choose an audio file first.";
    return;
  }
  if (!file.type.startsWith("audio/") && !/\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name)) {
    musicStatus.textContent = "Please choose an audio file.";
    return;
  }
  musicStatus.textContent = "Adding song...";
  try {
    const track = {
      id: `music-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: file.name.replace(/\.[^.]+$/, "") || "Untitled song",
      src: await readAsDataUrl(file),
      createdAt: Date.now(),
    };
    await saveMusic(track);
    track.artist = "Your music";
    track.album = "Added to Home";
    track.cover = null;
    tracks.push(track);
    addSongRow(track, tracks.length - 1);
    updateSongCount();
    musicFile.value = "";
    musicFileName.textContent = "Your music stays on this device";
    musicStatus.textContent = "Added to Home.";
    setTrack(tracks.length - 1);
    showView("home");
  } catch (error) {
    musicStatus.textContent = error.message || "Could not add this song.";
  }
});
mediaForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = mediaFile.files[0];
  const caption = mediaCaption.value.trim();
  if (!file || !caption) {
    mediaStatus.textContent = "Choose a photo or video and add a caption.";
    return;
  }
  if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
    mediaStatus.textContent = "Please choose an image or video file.";
    return;
  }
  const post = {
    id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    caption,
    mediaData: "",
    mediaType: file.type,
    createdAt: Date.now(),
    likes: 0,
    liked: false,
    favorited: false,
    comments: [],
  };
  mediaStatus.textContent = "Posting...";
  try {
    post.mediaData = await readAsDataUrl(file);
    await saveMediaPost(post);
    mediaForm.reset();
    fileName.textContent = "No file selected";
    mediaStatus.textContent = "Posted! Saved on this device.";
    await renderMediaPosts();
  } catch (error) {
    mediaStatus.textContent = error.message || "Could not save this post.";
  }
});

audio.addEventListener("play", updatePlayState);
audio.addEventListener("pause", updatePlayState);
audio.addEventListener("timeupdate", updateProgress);
audio.addEventListener("loadedmetadata", () => {
  updateProgress();
  const trackDuration = document.querySelector(`[data-duration="${currentTrack}"]`);
  if (trackDuration) trackDuration.textContent = formatTime(audio.duration);
});
audio.addEventListener("ended", () => setTrack(currentTrack + 1, true));
audio.addEventListener("error", () => {
  status.textContent = "Song could not be loaded";
});
seek.addEventListener("input", () => {
  if (!audio.duration) return;
  audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
  updateProgress();
});

setTrack(0);
restoreSavedMusic();
