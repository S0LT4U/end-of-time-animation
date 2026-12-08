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
// Phones only let the video player itself start sound, so a tap on our own button may do nothing.
// If nothing moves shortly after asking, point the viewer at the player instead.
let tapTimer = 0;
function startMsg(html, show = true) { const el = document.getElementById("start"); el.firstElementChild.innerHTML = html; el.style.display = show ? "flex" : "none"; }
function tapHint(on) { document.body.classList.toggle("needtap", on); if (on) startMsg("Tap the video " + (innerWidth < 700 ? "above" : "at the top right") + " to start"); }
export function toggle() {
  fixedT = null;
  if (!ytReady) { startMsg("Loading the player…"); return; }
  if (yt.getPlayerState() === 1) { yt.pauseVideo(); return; }
  const before = yt.getCurrentTime() || 0; yt.playVideo(); startMsg("", false);
  clearTimeout(tapTimer); tapTimer = setTimeout(() => { const s = yt.getPlayerState(), moved = Math.abs((yt.getCurrentTime() || 0) - before) > 0.2;
    if (s !== 1 && s !== 3 && !moved) tapHint(true); }, 1800);
}
export function setT(v) {
  v = clamp(v, 0, DUR); fixedT = null;
  if (ytReady) { yt.seekTo(v, true); ytV = v; ytGood = v; ytStamp = performance.now(); }
}

export function initClock() {
  const btn = document.getElementById("play"), seek = document.getElementById("seek"), timeEl = document.getElementById("time"),
    startEl = document.getElementById("start"), credBtn = document.getElementById("credbtn"), credEl = document.getElementById("credits");
  window.onYouTubeIframeAPIReady = () => { yt = new YT.Player("yt", { videoId: "hhhp8UYyDSQ", width: 260, height: 200,
    playerVars: { playsinline: 1, rel: 0 }, events: { onReady: () => { ytReady = true; window.__yt = yt; if (document.getElementById("start").style.display !== "none" && fixedT === null) startMsg("&#9654;&nbsp; Play"); },
      onStateChange: ev => { if (ev.data === 1 || ev.data === 3) { clearTimeout(tapTimer); tapHint(false); startMsg("", false); } } } }); };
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
