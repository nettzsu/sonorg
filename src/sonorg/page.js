const form = document.querySelector("#job"),
  status = document.querySelector("#status"),
  org = document.querySelector("#org"),
  notes = document.querySelector("#notes"),
  previewCard = document.querySelector(".preview-card"),
  player = document.querySelector("#player"),
  download = document.querySelector("#download"),
  submit = form.querySelector(".submit"),
  filename = document.querySelector("#filename"),
  fileInput = form.querySelector("input[type=file]"),
  dropzone = document.querySelector("#dropzone"),
  sourcePreview = document.querySelector("#source-preview"),
  urlInput = document.querySelector("#url"),
  urlField = document.querySelector("#url-field"),
  fileField = document.querySelector("#file-field"),
  tabs = [...document.querySelectorAll(".tab")];
function setStatus(text, failed) {
  status.textContent = text || "";
  status.classList.toggle("error", Boolean(failed));
  document.querySelector("#submit-label").textContent = failed
    ? "Try again"
    : text && text !== "Done."
      ? "Working…"
      : "Generate notes";
}
function youtubeVideoId(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    let id = null;
    if (host === "youtu.be") {
      id = url.pathname.split("/").filter(Boolean)[0];
    } else if (
      ["youtube.com", "m.youtube.com", "music.youtube.com"].includes(host)
    ) {
      if (url.pathname === "/watch") {
        id = url.searchParams.get("v");
      } else {
        id = url.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
      }
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
function hideSourcePreview() {
  sourcePreview.classList.add("hidden");
  player.removeAttribute("src");
  delete player.dataset.videoId;
}
function setVideo(videoId, start = null, autoplay = false) {
  if (!videoId) return;
  const query = new URLSearchParams();
  if (start !== null) query.set("start", String(start));
  if (autoplay) query.set("autoplay", "1");
  const params = query.toString();
  const suffix = params ? "?" + params : "";
  const src =
    "https://www.youtube-nocookie.com/embed/" + videoId + suffix;
  if (player.getAttribute("src") !== src) player.src = src;
  player.dataset.videoId = videoId;
  sourcePreview.classList.remove("hidden");
}
function updateSourcePreview() {
  const activeTab = tabs.find((tab) => tab.classList.contains("active"));
  if (activeTab?.dataset.tab !== "youtube") {
    hideSourcePreview();
    return;
  }
  const videoId = youtubeVideoId(urlInput.value.trim());
  if (videoId) setVideo(videoId);
  else hideSourcePreview();
}
function setInputMode(mode) {
  const isFile = mode === "audio";
  urlField.classList.toggle("hidden", isFile);
  fileField.classList.toggle("hidden", !isFile);
  tabs.forEach((tab) => {
    const active = tab.dataset.tab === mode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
  if (isFile) {
    urlInput.value = "";
    hideSourcePreview();
  } else {
    fileInput.value = "";
    filename.textContent = "";
    filename.classList.add("hidden");
    updateSourcePreview();
  }
}
tabs.forEach((tab) =>
  tab.addEventListener("click", () => {
    if (tab.classList.contains("active")) return;
    setInputMode(tab.dataset.tab);
    if (tab.dataset.tab === "youtube") urlInput.focus();
  }),
);
urlInput.addEventListener("input", updateSourcePreview);
fileInput.addEventListener("change", () => {
  const file = fileInput.files[0];
  filename.textContent = file ? file.name : "";
  filename.classList.toggle("hidden", !file);
  if (file) {
    setInputMode("audio");
    filename.textContent = file.name;
    filename.classList.remove("hidden");
  }
});
for (const event of ["dragenter", "dragover"])
  dropzone.addEventListener(event, (e) => {
    e.preventDefault();
    dropzone.classList.add("drag");
  });
for (const event of ["dragleave", "drop"])
  dropzone.addEventListener(event, (e) => {
    e.preventDefault();
    dropzone.classList.remove("drag");
  });
dropzone.addEventListener("drop", (e) => {
  if (e.dataTransfer.files.length) {
    fileInput.files = e.dataTransfer.files;
    fileInput.dispatchEvent(new Event("change"));
  }
});
function show(job) {
  previewCard.classList.add("has-result");
  document.querySelector("#empty").classList.add("hidden");
  document.querySelector("#result-content").classList.remove("hidden");
  document.querySelector("#preview-sub").textContent =
    job.title || "Generated notes";
  org.textContent = job.org || "";
  download.href = "/job/" + job.id + "/note.org";
  notes.replaceChildren();
  const title = document.createElement("h2");
  title.textContent = job.title || "Notes";
  notes.append(title);
  if (job.overview) {
    const lead = document.createElement("p");
    lead.className = "lead";
    lead.textContent = job.overview;
    notes.append(lead);
  }
  for (const chapter of job.chapters || []) {
    const block = document.createElement("div");
    block.className = "chapter";
    const button = document.createElement(job.video_id ? "button" : "h3");
    if (job.video_id) button.type = "button";
    button.textContent = chapter.heading || "Section";
    if (chapter.stamp) button.title = "Play from " + chapter.stamp;
    button.addEventListener("click", () => {
      if (!job.video_id) return;
      setVideo(job.video_id, Math.floor(chapter.start), true);
    });
    const paragraph = document.createElement("p");
    paragraph.textContent = chapter.paragraph || "";
    block.append(button, paragraph);
    notes.append(block);
  }
  if (job.video_id) {
    setVideo(job.video_id);
  }
}
async function poll(id) {
  try {
    const response = await fetch("/job/" + id),
      job = await response.json();
    if (!response.ok) {
      setStatus(job.detail || "Lost the job.", true);
      submit.disabled = false;
      return;
    }
    if (job.status === "done") {
      setStatus("Done.");
      show(job);
      submit.disabled = false;
      return;
    }
    if (job.status === "error") {
      setStatus(job.error || "Failed.", true);
      submit.disabled = false;
      return;
    }
    setStatus(job.stage || "Working");
    setTimeout(() => poll(id), 800);
  } catch {
    setStatus("Connection interrupted. Please try again.", true);
    submit.disabled = false;
  }
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  submit.disabled = true;
  setStatus("Starting");
  previewCard.classList.remove("has-result");
  document.querySelector("#preview-sub").textContent = "";
  updateSourcePreview();
  document.querySelector("#empty").classList.remove("hidden");
  document.querySelector("#result-content").classList.add("hidden");
  try {
    const response = await fetch("/job", {
        method: "POST",
        body: new FormData(form),
      }),
      body = await response.json();
    if (!response.ok) {
      setStatus(body.detail || "Could not start.", true);
      submit.disabled = false;
      return;
    }
    poll(body.id);
  } catch {
    setStatus("Could not reach sonorg. Is the server running?", true);
    submit.disabled = false;
  }
});

const keyDialog = document.querySelector("#key-dialog");
const openKey = document.querySelector("#open-key");
const keyForm = document.querySelector("#key-form");
const keyInput = document.querySelector("#api-key");
const cancelKey = document.querySelector("#cancel-key");
const saveKey = keyForm.querySelector(".save-key");
const keyStatus = document.querySelector("#key-status");

function showKeyStatus(text, failed) {
  keyStatus.textContent = text;
  keyStatus.classList.toggle("error", Boolean(failed));
}

async function refreshKey() {
  try {
    const response = await fetch("/key");
    if (response.status === 403) {
      openKey.hidden = true;
      keyDialog.close();
      return;
    }
    const body = await response.json();
    if (!response.ok) {
      showKeyStatus(body.detail || "Could not check the key.", true);
      return;
    }
    showKeyStatus(
      body.set
        ? "A key is configured. Paste another to replace it."
        : "No key yet. Paste one from Google AI Studio.",
    );
  } catch {
    showKeyStatus("Could not check the key.", true);
  }
}

openKey.addEventListener("click", () => keyDialog.showModal());
cancelKey.addEventListener("click", () => keyDialog.close());
keyDialog.addEventListener("cancel", (event) => {
  if (saveKey.disabled) event.preventDefault();
});
keyDialog.addEventListener("close", () => {
  keyForm.reset();
  if (keyStatus.classList.contains("error")) refreshKey();
});

keyForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveKey.disabled = true;
  cancelKey.disabled = true;
  keyInput.readOnly = true;
  try {
    const response = await fetch("/key", {
      method: "POST",
      body: new FormData(keyForm),
    });
    const body = await response.json();
    if (!response.ok) {
      showKeyStatus(body.detail || "Could not save the key.", true);
      return;
    }
    showKeyStatus("Key saved on this machine. Paste another to replace it.");
    keyDialog.close();
  } catch {
    showKeyStatus("Could not reach sonorg.", true);
  } finally {
    saveKey.disabled = false;
    cancelKey.disabled = false;
    keyInput.readOnly = false;
  }
});
refreshKey();
