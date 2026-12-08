// Shared data: timing, speakers, captions and the loudness envelope.
/* ---------- helpers ---------- */
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, p) => a + (b - a) * p;
const sst = (a, b, x) => { const p = clamp((x - a) / (b - a)); return p * p * (3 - 2 * p); };
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0;
  let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
const mix = (c1, c2, p) => [lerp(c1[0], c2[0], p), lerp(c1[1], c2[1], p), lerp(c1[2], c2[2], p)];
const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = n => String(n).split("").map(d => SUP[+d]).join("");
const fmt = s => { s = Math.max(0, s | 0); return (s / 60 | 0) + ":" + String(s % 60).padStart(2, "0"); };

const HOSTC = [255, 184, 92], GUESTC = [120, 180, 255], WHITE = [235, 240, 255], SOFT = [150, 166, 204], GOLD = [255, 214, 150];
const HOSTN = "Steven Bartlett", GUESTN = "Brian Greene";

/* ---------- loudness envelope (precomputed from the audio) ---------- */
const ENVD = {};
for (const k of ["full", "low", "high"]) {
  const bin = atob(window.ENV[k]); const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  ENVD[k] = u;
}
const FPS = window.ENV.fps;
function envAt(k, t, w = 2) {
  const a = ENVD[k], i = Math.round(t * FPS); let s = 0, n = 0;
  for (let j = i - w; j <= i + w; j++) if (j >= 0 && j < a.length) { s += a[j]; n++; }
  return n ? s / n / 255 : 0;
}

/* ---------- who is speaking (approximate, from the transcript) ---------- */
const HOST = [[0, 13], [104.5, 107], [161, 164], [167.5, 169.2], [219, 223.5], [257, 258.6], [276, 279],
  [299, 302], [313, 315], [351, 353], [515, 517.5], [569, 572], [575, 575.8], [666, 689], [692, 736],
  [737, 746.5], [770, 772], [782, 789], [807, 822]];
const isHost = t => HOST.some(s => t >= s[0] && t < s[1]);

/* ---------- which floor we are on ---------- */
const KF = [[0, 0], [66, 0], [67, 1], [68, 1], [69, 2], [70, 2], [70.8, 3], [71.6, 3], [72.4, 4], [73.2, 4], [74, 5],
  [75, 5], [79, 9], [80, 9], [84, 10], [112, 10], [116, 11], [133, 11], [138, 12], [187, 12], [192, 20], [225, 20],
  [230, 30], [286, 30], [291, 14], [304, 14], [309, 30], [322, 30], [328, 38], [370, 38], [376, 50], [435, 50],
  [438, 2.7], [441, 2.7], [444, 50], [447, 50], [452, 68], [481, 68], [488, 100], [517, 100], [522, 104],
  [569, 104], [578, 10], [99999, 10]];
function floorAt(t) {
  for (let i = 1; i < KF.length; i++) if (t < KF[i][0]) return lerp(KF[i - 1][1], KF[i][1], sst(KF[i - 1][0], KF[i][0], t));
  return 10;
}
const MILESTONES = [[10, 84, "today"], [11, 116, "Sun swells"], [12, 138, "sky goes dark"], [14, 291, "stars burn out"],
  [20, 192, "Earth falls in"], [30, 230, "stars fall in"], [38, 328, "protons decay"], [50, 376, "last thought"],
  [68, 452, "black holes fade"], [100, 488, "the top"]];

const CAPS = [
  [0, "A host asks a physicist for the most fascinating idea in his work."],
  [19, "The answer comes from his book Until the End of Time: where the universe is heading."],
  [35, "His device: a skyscraper used as a ruler for time."],
  [51, "Every floor stands for a stretch of time ten times longer than the floor below."],
  [76, "Everything from the Big Bang to today only gets you to about the 10th floor."],
  [94, "From here the climb passes the milestones of the far future."],
  [110, "The Sun swells. Mercury and Venus are swallowed, and Earth becomes too hot for life."],
  [132, "Space expands ever faster. Distant galaxies slip past the cosmic horizon and the deep sky goes dark."],
  [161, "The expansion is speeding up with no known limit, assuming today's trend continues."],
  [187, "If Earth survived, it slowly loses energy to ripples in space and spirals into the dead Sun."],
  [223, "Stars spiral into the black hole at the centre of their galaxy. Black holes become the last large structures."],
  [257, "It is already visible today: stars being torn apart near the centre of our own galaxy."],
  [284, "A milestone skipped earlier: around the 14th floor nearly every star has used up its fuel and faded."],
  [304, "By the 30th floor those dead stars have fallen into black holes."],
  [315, "Protons, the heart of matter, are predicted to fall apart. Ordinary matter dissolves."],
  [351, "What remains is a thin haze of lighter particles."],
  [370, "Imagine some thinking being still adrift in the dark: a cloud of particles trading signals."],
  [399, "Thinking makes heat, and that heat has to go somewhere."],
  [408, "By now the universe can no longer absorb it."],
  [417, "One more thought and the thinker burns in its own waste heat."],
  [430, "Living a thousand years sits near the bottom of the tower. Lasting up to here is another matter."],
  [447, "Black holes are not fully black. They leak particles, shrink and finally vanish."],
  [481, "The largest ones last until the very top of the tower: about 10¹⁰⁰ years."],
  [494, "What is left: a mist of particles in a bigger, colder, quieter universe."],
  [515, "Beyond the top is speculation: known physics stretched far past where it was ever tested."],
  [545, "Could particles clump by chance and set off another Big Bang? It is within the realm of possibility."],
  [569, "Not a cheerful future. But look at where we are in it."],
  [580, "Before life there was a chaos of particles. Far ahead there is darkness."],
  [598, "In between lies a short era in which minds can exist at all."],
  [618, "He borrows Nabokov's image: a brief crack of light between two stretches of darkness."],
  [638, "For a moment, living beings can stand up, look around and understand a little."],
  [654, "Then it goes away. How remarkable that the moment exists, and that we are in it."],
  [666, "The host thanks him for making hard ideas understandable."],
  [692, "The book behind all this: Until the End of Time (2020)."],
  [737, "Where to find more: the World Science Festival."],
  [756, "Also mentioned: an AI education project, roughly a year away."],
  [782, "Of the four books on the table, his own pick is Until the End of Time."],
  [807, ""]];


export function starLevel(f) {
  if (f <= 12) return 1; if (f <= 14) return lerp(1, 0.3, (f - 12) / 2); if (f <= 20) return lerp(0.3, 0.1, (f - 14) / 6);
  if (f <= 30) return lerp(0.1, 0.035, (f - 20) / 10); return 0.03;
}
// One shared snapshot per frame, so every scene sees the same instant.
export const F = { t: 0, e: 0, el: 0, eh: 0, f: 0, camY: 0 };
export const DUR = 822;
export { TAU, clamp, lerp, sst, hash, rng, rgb, mix, sup, fmt, HOSTC, GUESTC, WHITE, SOFT, GOLD, HOSTN, GUESTN,
  FPS, envAt, isHost, floorAt, MILESTONES, CAPS };
