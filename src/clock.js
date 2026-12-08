// The clock: the sound plays in YouTube's own embedded player and the animation follows its time.
import { clamp, fmt, DUR } from "./data.js";

const q = new URLSearchParams(location.search);
let fixedT = q.has("t") ? parseFloat(q.get("t")) : null; // ?t=123 freezes a moment, for checking a scene
let yt = null, ytReady = false, ytV = 0, ytStamp = 0, ytGood = 0, dragging = false;
window.__setT = v => { fixedT = v; };

function ytNow() { // the player reports time in steps, so glide between reports
  const st = yt.getPlayerState(); if (st === -1) return ytGood; // not started, or an advert is showing: hold still
  const v = yt.getCurrentTime() || 0, n = performance.now(); if (v !== ytV) { ytV = v; ytStamp = n; } ytGood = v;
  return st === 1 ? Math.min(DUR, ytV + Math.min(0.5, (n - ytStamp) / 1000)) : v;
}
export const now = () => fixedT !== null ? fixedT : ytReady ? ytNow() : 0;
export const playing = () => ytReady && yt.getPlayerState() === 1;
export function toggle() {
  document.getElementById("start").style.display = "none"; fixedT = null;
  if (ytReady) (yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo());
}
export function setT(v) {
  v = clamp(v, 0, DUR); fixedT = null;
  if (ytReady) { yt.seekTo(v, true); ytV = v; ytGood = v; ytStamp = performance.now(); }
}

export function initClock() {
  const btn = document.getElementById("play"), seek = document.getElementById("seek"), timeEl = document.getElementById("time"),
    startEl = document.getElementById("start"), credBtn = document.getElementById("credbtn"), credEl = document.getElementById("credits");
  window.onYouTubeIframeAPIReady = () => { yt = new YT.Player("yt", { videoId: "hhhp8UYyDSQ", width: 260, height: 200,
    playerVars: { playsinline: 1, rel: 0 }, events: { onReady: () => { ytReady = true; window.__yt = yt; } } }); };
  const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(sc);
  credBtn.addEventListener("click", () => { const on = credEl.style.display !== "block"; credEl.style.display = on ? "block" : "none"; credBtn.setAttribute("aria-expanded", on); });
  btn.addEventListener("click", toggle); startEl.addEventListener("click", toggle);
  seek.addEventListener("input", () => { dragging = true; setT(parseFloat(seek.value)); });
  seek.addEventListener("change", () => { dragging = false; });
  window.addEventListener("keydown", ev => {
    if (ev.code === "Space") { ev.preventDefault(); toggle(); }
    if (ev.code === "ArrowRight") setT(now() + 5); if (ev.code === "ArrowLeft") setT(now() - 5);
  });
  if (fixedT !== null) startEl.style.display = "none";
  let lastLabel = "";
  setInterval(() => { // keep the control bar in step
    const t = now(); if (!dragging) seek.value = t;
    const s = fmt(t) + " / " + fmt(DUR); if (s !== timeEl.textContent) timeEl.textContent = s;
    const l = playing() ? "Pause" : "Play"; if (l !== lastLabel) { btn.textContent = l; lastLabel = l; }
  }, 200);
}
