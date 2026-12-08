// The flat overlay drawn on top of the 3D view: tower map, labels, captions, floating keywords, voice ribbon, credits.
import * as THREE from "three";
import { clamp, lerp, sst, hash, rgb, sup, HOSTC, GUESTC, WHITE, SOFT, GOLD, HOSTN, GUESTN, FPS, envAt, isHost,
  MILESTONES, CAPS, F } from "./data.js";

export const labels = []; // scenes push { s, p:[x,y,z] world, size, c, a, weight, spacing, dy } each frame
export function label3(s, x, y, z, size, c, a = 1, weight = 400, spacing = 0, dy = 0) { if (a > 0.01 && s) labels.push({ s, x, y, z, size, c, a, weight, spacing, dy }); }

// Key words and short phrases from the conversation, at roughly the moment they are spoken.
const WORDS = [[2, "fascinating"], [19, "Until the End of Time"], [28, "the future"], [36, "Empire State Building"], [52, "every floor"],
  [58, "× 10"], [61, "one year"], [67, "10"], [68.6, "100"], [70.2, "1,000"], [71.6, "10,000"], [73, "100,000"], [76, "exponentially"],
  [80, "the Big Bang"], [84, "the 10th floor"], [88, "10¹⁰ years"], [95, "the far future"], [102, "milestones"], [105, "scary"],
  [113, "10¹¹ years"], [117, "the Sun"], [119.5, "swells"], [122, "Mercury"], [123.5, "Venus"], [126, "the Earth?"], [130, "so hot"],
  [136, "10¹² years"], [140, "expanding"], [144, "distant galaxies"], [148, "faster than light"], [153, "only darkness"], [158, "cosmic horizon"],
  [165, "speeding up"], [168, "no limit"], [173, "assumptions"], [179, "will it persist?"], [184, "best guess"],
  [190, "20th floor"], [196, "spiral"], [200, "dead Sun"], [204, "gravitational radiation"], [208, "ripples in space"], [212, "orbit decays"], [216, "the end of the Earth"],
  [226, "30th floor"], [232, "stars"], [236, "black hole"], [242, "Milky Way"], [250, "only black holes"], [258, "elsewhere?"], [263, "activity"], [268, "ripped apart"],
  [281, "10³⁰ years"], [288, "burned out"], [292, "14th floor"], [295, "nuclear fuel"], [299, "fade to black"], [304, "observable universe"], [309, "dark stars"], [314, "no life"],
  [318, "optimistic"], [325, "38th floor"], [329, "protons"], [332, "heart of matter"], [336, "disintegrate"], [343, "organized matter"], [352, "no matter"], [357, "particles"],
  [372, "50th floor"], [378, "conscious being"], [383, "darkness"], [387, "electrical signals"], [392, "final thought"], [400, "heat"], [406, "entropy"],
  [412, "cannot absorb"], [419, "one more thought"], [422.5, "burn up"], [430, "consciousness"], [437, "1,000 years"], [442, "no way"],
  [449, "68th floor"], [453, "black holes"], [456, "Hawking"], [460, "not fully black"], [463, "quantum physics"], [467, "emit particles"], [471, "shrink"], [474.5, "disappear"],
  [478, "10⁶⁸ years"], [483, "billions of Suns"], [488, "10¹⁰⁰ years"], [492, "the very top"], [498, "detritus"], [502, "larger"], [504, "colder"], [506, "quiet"],
  [516, "start again?"], [520, "beyond the top"], [525, "speculative"], [530, "extrapolating"], [537, "is it true?"], [541, "best guess"],
  [548, "exponential of an exponential"], [554, "by chance"], [558, "another Big Bang"], [564, "possible"],
  [570, "not appealing"], [578, "my take"], [583, "realm of darkness"], [590, "before life"], [598, "special time"], [606, "consciousness"], [611, "wondrous"],
  [614.5, "brief window"], [619, "Nabokov"], [623, "crack of light"], [632, "how beautiful"], [636, "gratitude"], [642, "meaning"], [648, "cosmic history"],
  [652, "look around"], [656, "insight"], [658.5, "it all goes away"], [662, "brief moment"], [667, "wonderful"], [672, "intelligence"], [676, "communicate"],
  [681, "understandable"], [687, "string theory"], [694, "books"], [706, "connected"], [712, "connection"], [725, "look up"],
  [740, "continue the conversation"], [748, "World Science Festival"], [758, "AI education"], [784, "four books"], [792, "philosophical"], [800, "space and time"]];

function profile(f) {
  if (f < 6) return 1; if (f < 21) return 0.82; if (f < 31) return 0.68; if (f < 73) return 0.52; if (f < 81) return 0.42;
  if (f < 87) return 0.32; if (f < 93) return 0.16; return lerp(0.07, 0.012, (f - 93) / 7);
}

const V = new THREE.Vector3();
let cv, g, W = 0, H = 0, DPR = 1;
export function initHud(canvas) { cv = canvas; g = cv.getContext("2d"); }

function text(s, x, y, size, c, a, align = "center", weight = 400, spacing = 0) {
  if (a <= 0 || !s) return;
  g.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`; g.textAlign = align; g.textBaseline = "middle";
  if ("letterSpacing" in g) g.letterSpacing = spacing + "px";
  g.globalAlpha = clamp(a); g.fillStyle = rgb(c); g.fillText(s, x, y);
  if ("letterSpacing" in g) g.letterSpacing = "0px";
}
function wrap(s, x, y, size, maxW, c, a) {
  g.font = `400 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = s.split(" "), lines = []; let cur = "";
  for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur); g.shadowColor = "rgba(0,0,0,0.95)"; g.shadowBlur = 10;
  lines.forEach((l, i) => text(l, x, y + i * size * 1.38, size, c, a)); g.shadowBlur = 0;
}
function glow(x, y, r, c, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
  g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
}

function tower(t, f, e, a) {
  if (a <= 0 || W < 620) return;
  const tx = Math.max(54, W * 0.065), tw = Math.min(30, W * 0.026), baseY = H * 0.86, topY = H * 0.16, fh = (baseY - topY) / 100;
  const fy = v => baseY - (v / 100) * (baseY - topY);
  for (let i = 0; i < 100; i++) {
    const hw = tw * profile(i), y = fy(i + 1), lit = i <= f, near = Math.exp(-Math.pow((i - f) / 1.5, 2));
    g.globalAlpha = a; g.fillStyle = lit ? "#211c22" : "#0d1120"; g.fillRect(tx - hw, y, hw * 2, fh + 0.6);
    if (i >= 93) continue;
    const n = Math.max(1, Math.floor(hw * 2 / 4)), ww = hw * 2 / n;
    for (let k = 0; k < n; k++) {
      const h = hash(i * 37 + k * 11);
      if (lit) { if (h > 0.74) continue; g.globalAlpha = a * (0.6 + 0.4 * near) * (0.78 + 0.22 * Math.sin(t * (0.4 + h * 2.5) + h * 40)); g.fillStyle = h < 0.18 ? "#fff0d2" : "#ffbf74"; }
      else { if (h > 0.45) continue; g.globalAlpha = a * 0.22; g.fillStyle = "#7f93c8"; }
      g.fillRect(tx - hw + k * ww + 0.7, y + fh * 0.22, Math.max(1, ww - 1.4), Math.max(1, fh * 0.56));
    }
  }
  if (f <= 100) glow(tx, fy(f + 0.5), tw * 1.8, GOLD, (0.3 + 0.25 * e) * a);
  glow(tx, topY - 3, 8, [255, 70, 70], (0.45 + 0.45 * Math.sin(t * 2.6)) * a);
  const curY = fy(f + 0.5); let lastY = 1e9;
  for (const [mf, mt, name] of MILESTONES) {
    const ma = sst(mt - 1, mt + 1, t) * a; if (ma <= 0) continue;
    const y = fy(mf + 0.5), cur = Math.abs(mf - f) < 0.6;
    g.globalAlpha = 0.5 * ma; g.fillStyle = "#96aad7"; g.fillRect(tx + tw * profile(mf) + 3, y, tw - tw * profile(mf) + 7, 1);
    if (cur) text(mf + " · " + name, tx + tw + 14, y, 12, GOLD, ma, "left", 600);
    else if (Math.abs(y - curY) > 13 && lastY - y > 12) { text(String(mf), tx + tw + 14, y, 11, [130, 146, 186], 0.75 * ma, "left"); lastY = y; }
  }
  const my = fy(f + 0.5), mx = tx - tw - 12;
  glow(mx, my, 14 + 8 * e, GOLD, 0.6 * a); g.globalAlpha = a; g.fillStyle = "#fff4de"; g.beginPath(); g.arc(mx, my, 3, 0, 6.2832); g.fill();
}

export function drawHud(camera, size, dpr) {
  if (!g) return;
  const t = F.t, f = F.f, e = F.e;
  if (W !== size.width || H !== size.height || DPR !== dpr) { W = size.width; H = size.height; DPR = dpr; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); }
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.clearRect(0, 0, W, H);
  const cx = W / 2, host = isHost(t);

  // floating key words from the talk
  for (let i = 0; i < WORDS.length; i++) {
    const [kt, s] = WORDS[i], p = (t - kt) / 5; if (p < 0 || p > 1) continue;
    const slot = i % 6, side = slot % 2 ? 1 : -1, row = slot >> 1, rx = W * (0.27 + 0.13 * hash(i * 3 + 1)), big = 15 + 20 * hash(i * 3 + 2) * Math.min(1, 14 / s.length + 0.35);
    let x = cx + side * rx + side * p * 26, y = H * (0.22 + row * 0.17 + 0.09 * hash(i * 3 + 3)) - p * 14;
    if (W < 620) { x = cx + side * W * 0.22; y = H * (row === 1 ? 0.26 : row ? 0.62 : 0.2) + 22 * (i % 2); }
    if (W >= 620) x = Math.max(x, W * 0.065 + 150); // keep clear of the tower map
    if (x > W - 300 && y < 236) y = 236 + 40 * hash(i); // keep clear of the video player
    text(s, x, y, W < 620 ? Math.min(big, 17) : big, isHost(kt) ? HOSTC : [190, 210, 255], Math.pow(Math.sin(Math.PI * p), 0.6) * 0.42, "center", 200, 1.5);
  }

  tower(t, f, F.el, sst(35, 43, t) * (1 - sst(804, 810, t)));

  // labels attached to things in the 3D scene
  for (const l of labels) {
    V.set(l.x, l.y, l.z).project(camera); if (V.z > 1) continue;
    text(l.s, (V.x * 0.5 + 0.5) * W, (-V.y * 0.5 + 0.5) * H + l.dy, l.size, l.c, l.a, "center", l.weight, l.spacing);
  }
  labels.length = 0;

  // title card
  const ta = 1 - sst(42, 48, t);
  const nar = W < 620;
  if (ta > 0) { const ty = H * (nar ? 0.24 : 0.17), ts = clamp(W / 26, nar ? 22 : 26, 52);
    text("A walk to the end of time", cx, ty, ts, WHITE, ta, "center", 200, nar ? 0.5 : 1.5);
    text(GUESTN.toUpperCase() + "   ×   " + HOSTN.toUpperCase(), cx, ty + ts * 0.95 + (nar ? 4 : 0), nar ? 11 : 14, GOLD, ta, "center", 600, nar ? 1.5 : 3.5);
    if (nar) wrap("an unofficial animation of their conversation on The Diary Of A CEO", cx, ty + ts * 0.95 + 26, 12, W * 0.86, SOFT, ta);
    else text("an unofficial animation of their conversation on The Diary Of A CEO", cx, ty + ts * 0.95 + 24, 13, SOFT, ta); }

  // end credits
  if (t > 806) { const ns = clamp(W / 30, 22, 44), p = sst(808, 811, t), p2 = sst(810, 813, t); let y = H * 0.14;
    text("The end", cx, y, ns * 1.4, WHITE, sst(806, 808, t), "center", 200, 2);
    text("of the clip, not the universe", cx, y += ns * 1.2, 14, SOFT, sst(806, 808, t));
    y = H * 0.66;
    text("A CONVERSATION BETWEEN", cx, y, 11, SOFT, p, "center", 600, 3);
    text(GUESTN + "   ·   " + HOSTN, cx, y += 34, nar ? 18 : 24, WHITE, p, "center", 300);
    if (nar) { wrap("physicist, author of Until the End of Time · host of The Diary Of A CEO", cx, y += 28, 11, W * 0.9, SOFT, p2); y += 16; }
    else text("physicist, author of Until the End of Time        host of The Diary Of A CEO", cx, y += 30, 12, SOFT, p2);
    wrap("Every idea and word is theirs. Unofficial fan animation: motion follows their voices, scenes follow the transcript.", cx, y += 30, nar ? 11 : 12, W * 0.9, [130, 144, 180], sst(812, 815, t)); }

  // floor badge
  if (t > 76 && t < 806) {
    const ff = Math.round(f), ba = sst(76, 78, t) * (1 - sst(803, 806, t));
    const badge = f > 100.5 ? "BEYOND THE TOP" : "FLOOR " + ff;
    const yrs = f > 100.5 ? "more than 10" + sup(100) + " years" : ff === 10 ? "10" + sup(10) + " years · today" : "10" + sup(ff) + " years after the Big Bang";
    const by = nar ? 76 : H * 0.075;
    text(badge, cx, by, nar ? 13 : 16, GOLD, ba, "center", 600, nar ? 3 : 5);
    text(yrs, cx, by + (nar ? 19 : 24), nar ? 12 : 15, [205, 216, 242], ba);
  }

  // caption
  let cap = "", ct = 0; for (const c of CAPS) if (t >= c[0]) { cap = c[1]; ct = c[0]; }
  if (cap) wrap(cap, cx, H - (nar ? 128 : 112), nar ? 14 : clamp(W / 68, 15, 20), nar ? W * 0.9 : Math.min(W * 0.6, 780), [226, 233, 250], sst(ct, ct + 0.8, t));

  // voice ribbon with the two names
  const rw = nar ? W * 0.42 : Math.min(W * 0.4, 620), ry = H - 30, n = 110;
  for (let i = -n; i <= n; i++) {
    const tt = t + i / FPS * 1.5; if (tt < 0) continue;
    const v = envAt("full", tt, 1), c = isHost(tt) ? HOSTC : GUESTC, h = 1 + v * 18;
    g.globalAlpha = (1 - Math.abs(i) / n) * (i > 0 ? 0.3 : 0.9); g.fillStyle = rgb(c); g.fillRect(cx + i * (rw / (2 * n)), ry - h, Math.max(1, rw / (2 * n) - 1), h * 2);
  }
  g.globalAlpha = 0.85; g.fillStyle = "#fff"; g.fillRect(cx - 0.5, ry - 22, 1, 44);
  text(HOSTN, cx - rw / 2 - (nar ? 6 : 14), ry, nar ? 10 : 12, HOSTC, host ? 1 : 0.4, "right", host ? 600 : 400);
  text(GUESTN, cx + rw / 2 + (nar ? 6 : 14), ry, nar ? 10 : 12, GUESTC, host ? 0.4 : 1, "left", host ? 400 : 600);
  g.globalAlpha = 1;
}
