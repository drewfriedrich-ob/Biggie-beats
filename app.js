// BiggieBeats, bundled from the app/js source modules by tools/package.py.

// app/js/state.js
var app = {
  p: null,
  ui: { tab: "beat", track: 0, pattern: 0, rec: false, padMode: "drums", repeat: false, playPat: 0, songPos: 0, cued: -1, lastNote: [0, 0, 0, 0, 0, 0, 0, 0] },
  engine: null,
  clip: null,
  views: {},
  // filled in by app.js
  commit: null,
  render: null,
  openSheet: null,
  closeSheet: null,
  setTab: null,
  loadProject: null
};

// app/js/model.js
var TRACKS = [
  { id: "kick", name: "Kick", color: "#ff5a3c", melodic: false },
  { id: "snare", name: "Snare", color: "#ffad1f", melodic: false },
  { id: "clap", name: "Clap", color: "#ffe04a", melodic: false },
  { id: "hat", name: "Hi-Hat", color: "#93e04e", melodic: false },
  { id: "ohat", name: "Open Hat", color: "#2fd6b5", melodic: false },
  { id: "perc", name: "Perc", color: "#45b8ff", melodic: false },
  { id: "bass", name: "808", color: "#9a7bff", melodic: true },
  { id: "keys", name: "Keys", color: "#ff62b6", melodic: true }
];
var KITS = {
  trap: { name: "Trap", desc: "Hard 808s and crisp hat rolls", bpm: 140, voices: ["Punch Kick", "Crack Snare", "Wide Clap", "Tight Hat", "Sizzle Hat", "Rim", "Long 808", "Glass Bell"] },
  drill: { name: "Drill", desc: "Sliding 808s and skippy hats", bpm: 142, voices: ["Drill Kick", "Snap Snare", "Slap Clap", "Skip Hat", "Hiss Hat", "Tick", "Glide 808", "Dark Pluck"] },
  phonk: { name: "Phonk", desc: "Distorted 808s and cowbell leads", bpm: 130, voices: ["Crush Kick", "Grit Snare", "Memphis Clap", "Tape Hat", "Smear Hat", "Cowbell", "Blown 808", "Lead Bell"] },
  boombap: { name: "Boom Bap", desc: "Dusty, punchy, golden era", bpm: 90, voices: ["Thump Kick", "Fat Snare", "Room Clap", "Dusty Hat", "Wash Hat", "Shaker", "Sub Bass", "Soul Keys"] },
  lofi: { name: "Lo-Fi", desc: "Warm, soft and a little worn", bpm: 80, voices: ["Soft Kick", "Brush Snare", "Snap", "Felt Hat", "Air Hat", "Wood Rim", "Warm Bass", "Tape Piano"] },
  studio: { name: "Studio", desc: "A real recorded drum kit", bpm: 92, recorded: true, voices: ["Studio Kick", "Studio Snare", "Hand Claps", "Closed Hat", "Open Hat", "Tambourine", "Sub 808", "Concert Grand"] },
  organic: { name: "Organic", desc: "Cajon, congas and shakers", bpm: 100, recorded: true, voices: ["Cajon Kick", "Cajon Slap", "Single Clap", "Shaker", "Tambourine", "Conga", "Warm Bass", "Kalimba"] },
  house: { name: "House", desc: "Four on the floor, bright and bouncy", bpm: 124, voices: ["Club Kick", "Tight Snare", "Disco Clap", "Chop Hat", "Open Hat", "Conga", "Rubber Bass", "Chord Stab"] }
};
var KEY_SOUNDS = {
  kit: "Kit sound",
  grand: "Concert Grand",
  epiano: "Electric Piano",
  vibes: "Vibraphone",
  marimba: "Marimba",
  kalimba: "Kalimba"
};
var STEP_COUNT = 16;
var PATTERN_COUNT = 4;
var PATTERN_NAMES = ["A", "B", "C", "D"];
var VOLS = [0.9, 0.78, 0.7, 0.58, 0.5, 0.55, 0.85, 0.62];
var PANS = [0, 0, 0.06, 0.18, -0.16, 0.24, 0, -0.08];
var SENDS = [0.02, 0.14, 0.2, 0.04, 0.1, 0.16, 0, 0.32];
var DELAYS = [0, 0, 0.06, 0.04, 0.08, 0.14, 0, 0.22];
var clamp = (x, a, b) => Math.min(b, Math.max(a, x));
var num = (x, d) => typeof x === "number" && isFinite(x) ? x : d;
var uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
function newStep(opts = {}) {
  return { v: 0.8, r: 1, n: 0, s: false, c: false, ...opts };
}
var emptyPattern = () => TRACKS.map(() => Array(STEP_COUNT).fill(null));
function defaultMix() {
  return {
    tracks: TRACKS.map((t, i) => ({ vol: VOLS[i], pan: PANS[i], mute: false, solo: false, tune: 0, decay: 1, cutoff: 1, send: SENDS[i], dly: DELAYS[i] })),
    reverb: 0.5,
    delay: 0.5,
    punch: 0.5,
    tone: 1,
    master: 0.85
  };
}
function newProject(opts = {}) {
  const now = Date.now();
  return normalizeProject({
    v: 1,
    id: uid(),
    name: opts.name || "Untitled Beat",
    created: now,
    updated: now,
    bpm: opts.bpm || 140,
    swing: opts.swing || 0,
    kit: opts.kit || "trap",
    root: opts.root ?? 5,
    scale: opts.scale || "minor",
    keysSound: opts.keysSound || "kit",
    mix: defaultMix(),
    patterns: Array.from({ length: PATTERN_COUNT }, emptyPattern),
    song: [],
    songMode: false
  });
}
function normStep(s) {
  if (!s || typeof s !== "object") return null;
  return {
    v: clamp(num(s.v, 0.8), 0.05, 1),
    r: [1, 2, 3, 4].includes(s.r) ? s.r : 1,
    n: Math.round(clamp(num(s.n, 0), -14, 21)),
    s: !!s.s,
    c: !!s.c
  };
}
function normalizeProject(o) {
  o = o && typeof o === "object" ? o : {};
  const dm = defaultMix();
  const m = o.mix && typeof o.mix === "object" ? o.mix : {};
  const mt = Array.isArray(m.tracks) ? m.tracks : [];
  const pats = Array.isArray(o.patterns) ? o.patterns : [];
  return {
    v: 1,
    id: typeof o.id === "string" && o.id ? o.id : uid(),
    name: (typeof o.name === "string" && o.name.trim() ? o.name.trim() : "Untitled Beat").slice(0, 40),
    created: num(o.created, Date.now()),
    updated: num(o.updated, Date.now()),
    ...o.starter === true ? { starter: true } : {},
    bpm: Math.round(clamp(num(o.bpm, 140), 60, 200)),
    swing: clamp(num(o.swing, 0), 0, 0.5),
    kit: KITS[o.kit] ? o.kit : "trap",
    root: Math.round(clamp(num(o.root, 5), 0, 11)),
    scale: typeof o.scale === "string" ? o.scale : "minor",
    keysSound: KEY_SOUNDS[o.keysSound] ? o.keysSound : "kit",
    mix: {
      tracks: TRACKS.map((t, i) => {
        const a = mt[i] && typeof mt[i] === "object" ? mt[i] : {}, d = dm.tracks[i];
        return {
          vol: clamp(num(a.vol, d.vol), 0, 1),
          pan: clamp(num(a.pan, d.pan), -1, 1),
          mute: !!a.mute,
          solo: !!a.solo,
          tune: Math.round(clamp(num(a.tune, 0), -12, 12)),
          decay: clamp(num(a.decay, 1), 0.2, 2),
          cutoff: clamp(num(a.cutoff, 1), 0, 1),
          send: clamp(num(a.send, d.send), 0, 1),
          dly: clamp(num(a.dly, d.dly), 0, 1),
          sound: typeof a.sound === "string" && a.sound.length < 64 ? a.sound : null
        };
      }),
      reverb: clamp(num(m.reverb, dm.reverb), 0, 1),
      delay: clamp(num(m.delay, dm.delay), 0, 1),
      punch: clamp(num(m.punch, dm.punch), 0, 1),
      tone: clamp(num(m.tone, dm.tone), 0, 1),
      master: clamp(num(m.master, dm.master), 0, 1)
    },
    patterns: Array.from({ length: PATTERN_COUNT }, (_, p) => TRACKS.map((t, ti) => {
      const row2 = Array.isArray(pats[p]) && Array.isArray(pats[p][ti]) ? pats[p][ti] : [];
      return Array.from({ length: STEP_COUNT }, (_2, s) => normStep(row2[s]));
    })),
    song: (Array.isArray(o.song) ? o.song : []).filter((i) => Number.isInteger(i) && i >= 0 && i < PATTERN_COUNT).slice(0, 32),
    songMode: !!o.songMode
  };
}
function parseProject(src) {
  let o = src;
  if (typeof src === "string") {
    try {
      o = JSON.parse(src);
    } catch {
      return null;
    }
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  if (!Array.isArray(o.patterns) && o.v !== 1) return null;
  return normalizeProject(o);
}
var cloneProject = (p) => JSON.parse(JSON.stringify(p));
var DRUM = { x: { v: 0.8 }, X: { v: 1 }, o: { v: 0.5 }, 2: { v: 0.7, r: 2 }, 3: { v: 0.7, r: 3 }, 4: { v: 0.68, r: 4 } };
var drums = (s) => [...s.padEnd(16, ".")].slice(0, 16).map((c) => DRUM[c] ? newStep(DRUM[c]) : null);
var mel = (s) => {
  const t = s.trim().split(/\s+/);
  return Array.from({ length: 16 }, (_, i) => {
    const k = t[i];
    if (!k || k === ".") return null;
    return newStep({ n: parseInt(k, 10) || 0, s: k.includes("~"), c: k.includes("^"), v: k.includes("!") ? 1 : 0.8 });
  });
};
var pat = (r) => [drums(r.kick || ""), drums(r.snare || ""), drums(r.clap || ""), drums(r.hat || ""), drums(r.ohat || ""), drums(r.perc || ""), mel(r.bass || ""), mel(r.keys || "")];
var demo = (meta, patterns, extra = {}) => {
  const p = newProject(meta);
  patterns.forEach((r, i) => {
    p.patterns[i] = pat(r);
  });
  Object.assign(p, extra);
  return p;
};
var DEMOS = [
  demo({ name: "Midnight Run", kit: "trap", bpm: 140, root: 5, scale: "minor" }, [
    {
      kick: "X......x..x.....",
      snare: "........X.......",
      clap: "........o.......",
      hat: "x.x.x.x.x.x2x.x3",
      perc: "...o.......o..o.",
      bass: "0! . . . . . . 0 . . 7~ . . . 5 .",
      keys: "4 . . 2 . . 0 . 4 . . 2 . . -1 ."
    },
    {
      kick: "X......x..x...x.",
      snare: "........X.......",
      clap: "........o......o",
      hat: "xxx.x3x.xx4.x2x.",
      ohat: "......x.........",
      perc: "...o...o...o..o.",
      bass: "0! . . . . . . 0 . . 7~ . . -2 . .",
      keys: "4 . . 2 . . 0 . 7 . . 5 . . 4 ."
    },
    { hat: "x...x...x...x...", perc: "...o.......o....", keys: "4 . . 2 . . 0 . 4 . . 2 . . -1 ." }
  ], { song: [2, 0, 0, 1, 1, 0, 1, 1] }),
  demo({ name: "Dusty Tapes", kit: "lofi", bpm: 82, swing: 0.28, root: 2, scale: "dorian" }, [
    {
      kick: "X......x..X.....",
      snare: "....X.......X...",
      hat: "x.o.x.o.x.o.x.ox",
      perc: "..........o.....",
      bass: "0 . . . . . . -3 . . 0 . . . . .",
      keys: "0^ . . . . . . . 3^ . . . . . 2^ ."
    },
    {
      kick: "X......x..X..x..",
      snare: "....X.......X..o",
      hat: "x.o.x.o.x.o.x.o.",
      perc: "..o.......o.....",
      bass: "0 . . . . . . -3 . . 1 . . . . .",
      keys: "-2^ . . . . . . . 1^ . . . . . 4^ ."
    }
  ]),
  demo({ name: "Block Party", kit: "boombap", bpm: 92, swing: 0.16, root: 7, scale: "minor" }, [
    {
      kick: "X.....x.X.x.....",
      snare: "....X.......X...",
      hat: "X.x.X.x.X.x.X...",
      ohat: "..............x.",
      perc: ".o.o.o.o.o.o.o.o",
      bass: "0 . . . . . 0 . 3 . 2 . . . . .",
      keys: ". . . . 4^ . . . . . . . 3^ . . ."
    },
    {
      kick: "X.....x.X.x...x.",
      snare: "....X.......X.o.",
      hat: "X.x.X.x.X.x.X.x.",
      perc: ".o.o.o.o.o.o.o.o",
      bass: "0 . . . . . 0 . 3 . 4 . . . 2 .",
      keys: ". . . . 4^ . . . . . . . 5^ . . ."
    }
  ]),
  demo({ name: "Afterhours", kit: "house", bpm: 124, root: 9, scale: "minor" }, [
    {
      kick: "X...X...X...X...",
      clap: "....X.......X...",
      hat: ".o.o.o.o.o.o.o.o",
      ohat: "..x...x...x...x.",
      perc: "...x..x....x.x..",
      bass: ". . 0 . . . 0 . . . 0 . . . 3 .",
      keys: ". . . 0^ . . . . . . 0^ . . . . ."
    }
  ])
];

// app/js/theory.js
var SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  minorPent: [0, 3, 5, 7, 10],
  majorPent: [0, 2, 4, 7, 9],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10]
};
var SCALE_LABELS = {
  minor: "Minor",
  major: "Major",
  minorPent: "Minor Pent",
  majorPent: "Major Pent",
  harmonicMinor: "Harmonic",
  dorian: "Dorian",
  phrygian: "Phrygian"
};
var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
var scaleOf = (name) => SCALES[name] || SCALES.minor;
function degreeToMidi(root, scale, degree, octave) {
  const s = scaleOf(scale);
  const n = s.length;
  const oct = Math.floor(degree / n);
  const idx = (degree % n + n) % n;
  return 12 * (octave + 1) + root + s[idx] + 12 * oct;
}
function chordForDegree(root, scale, degree, octave) {
  return [0, 2, 4].map((k) => degreeToMidi(root, scale, degree + k, octave));
}
function noteName(midi) {
  return NOTE_NAMES[(midi % 12 + 12) % 12] + (Math.floor(midi / 12) - 1);
}
function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function scaleSize(scale) {
  return scaleOf(scale).length;
}

// app/js/timing.js
var STEPS = 16;
function stepDuration(bpm) {
  return 60 / bpm / 4;
}
function stepOffset(stepIndex, bpm, swing) {
  return stepIndex % 2 === 1 ? swing * stepDuration(bpm) : 0;
}
function rollTimes(start, dur, r) {
  const out = [];
  for (let k = 0; k < r; k++) out.push(start + k * dur / r);
  return out;
}
function exportPlan(project, { length = "song", pattern = 0 } = {}) {
  let patterns;
  if (length === "song" && project.song && project.song.length) patterns = project.song.slice();
  else patterns = Array(length === "x8" ? 8 : 4).fill(pattern);
  return { patterns, seconds: patterns.length * STEPS * stepDuration(project.bpm) };
}

// app/js/wav.js
function encodeWav(channels, sampleRate) {
  const ch = channels.length;
  const len = channels[0].length;
  const buf = new ArrayBuffer(44 + len * ch * 2);
  const dv = new DataView(buf);
  const w = (o2, s) => {
    for (let i = 0; i < s.length; i++) dv.setUint8(o2 + i, s.charCodeAt(i));
  };
  w(0, "RIFF");
  dv.setUint32(4, 36 + len * ch * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, ch, true);
  dv.setUint32(24, sampleRate, true);
  dv.setUint32(28, sampleRate * ch * 2, true);
  dv.setUint16(32, ch * 2, true);
  dv.setUint16(34, 16, true);
  w(36, "data");
  dv.setUint32(40, len * ch * 2, true);
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i] || 0));
      dv.setInt16(o, s < 0 ? s * 32768 : s * 32767, true);
      o += 2;
    }
  }
  return buf;
}

// app/js/assets.js
var OC = () => window.OfflineAudioContext || window.webkitOfflineAudioContext;
var packP = null;
function pack() {
  if (!packP) {
    packP = fetch("sounds.bin").then((r) => {
      if (!r.ok) throw new Error("sounds.bin " + r.status);
      return r.arrayBuffer();
    }).then((buf) => {
      const n = new DataView(buf).getUint32(0, true);
      return { index: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), buf, base: 4 + n };
    }).catch(() => {
      packP = null;
      return { index: { drums: {}, keys: {} }, buf: null, base: 0 };
    });
  }
  return packP;
}
function manifest() {
  return pack().then((p) => p.index);
}
async function decode(arrayBuffer, sampleRate = 44100) {
  const ctx = new (OC())(2, 1, sampleRate);
  return new Promise((res, rej) => {
    const p = ctx.decodeAudioData(arrayBuffer, res, rej);
    if (p && p.then) p.then(res, rej);
  });
}
function tidy(buf, { thresh = 15e-4, tail = false, maxSec = 0, normalize = false } = {}) {
  const sr = buf.sampleRate, chs = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
  let peak = 0;
  for (const d of chs) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const th = Math.max(thresh, normalize ? peak * 0.02 : 0);
  let start = 0, end = buf.length;
  outer: for (let i = 0; i < buf.length; i++) for (const d of chs) if (Math.abs(d[i]) > th) {
    start = i;
    break outer;
  }
  start = Math.max(0, start - Math.floor(sr * 8e-4));
  if (tail) {
    outer2: for (let i = buf.length - 1; i > start; i--) for (const d of chs) if (Math.abs(d[i]) > th * 0.5) {
      end = i + 1;
      break outer2;
    }
    end = Math.min(buf.length, end + Math.floor(sr * 0.03));
  }
  if (maxSec) end = Math.min(end, start + Math.floor(maxSec * sr));
  const len = Math.max(1, end - start);
  const out = new AudioBuffer({ length: len, numberOfChannels: chs.length, sampleRate: sr });
  const k = normalize && peak > 0 ? 0.89 / peak : 1;
  const fade = Math.min(len, Math.floor(sr * 0.01));
  chs.forEach((d, c) => {
    const o = out.getChannelData(c);
    for (let i = 0; i < len; i++) o[i] = d[start + i] * k * (i > len - fade ? (len - i) / fade : 1);
  });
  return out;
}
async function loadSample(ref, sampleRate) {
  const p = await pack();
  if (!p.buf || !Array.isArray(ref)) throw new Error("missing sound");
  const start = p.base + ref[0];
  return tidy(await decode(p.buf.slice(start, start + ref[1]), sampleRate));
}
async function loadRecordedKit(kit, sampleRate) {
  const m = await manifest();
  const voices = m.drums[kit] || {};
  const ids = Object.keys(voices);
  const bufs = await Promise.all(ids.map((id) => loadSample(voices[id], sampleRate).catch(() => null)));
  return Object.fromEntries(ids.map((id, i) => [id, bufs[i]]));
}
var NOTE = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
var toMidi = (name) => {
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  return m ? NOTE[m[1]] + 12 * (+m[2] + 1) : 60;
};
var instCache = /* @__PURE__ */ new Map();
function loadInstrument(name, sampleRate) {
  const key = name + ":" + sampleRate;
  if (!instCache.has(key)) {
    instCache.set(key, manifest().then(async (m) => {
      const notes = m.keys[name] || {};
      const list = await Promise.all(Object.entries(notes).map(async ([n, path]) => {
        try {
          return { midi: toMidi(n), buf: await loadSample(path, sampleRate) };
        } catch {
          return null;
        }
      }));
      return list.filter(Boolean).sort((a, b) => a.midi - b.midi);
    }));
  }
  return instCache.get(key);
}
function nearestZone(zones, midi) {
  let best = zones[0];
  for (const z of zones) if (Math.abs(z.midi - midi) < Math.abs(best.midi - midi)) best = z;
  return best;
}
var dbP = null;
function db() {
  if (!dbP) dbP = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("no indexedDB"));
    const r = indexedDB.open("biggiebeats", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("sounds", { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbP;
}
var tx = async (mode, fn) => {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction("sounds", mode), s = t.objectStore("sounds");
    const out = fn(s);
    t.oncomplete = () => res(out && "result" in out ? out.result : out);
    t.onerror = () => rej(t.error);
  });
};
var sounds = {
  async list() {
    try {
      const all = await tx("readonly", (s) => s.getAll());
      return (all || []).map(({ id, name, seconds, created }) => ({ id, name, seconds, created })).sort((a, b) => b.created - a.created);
    } catch {
      return [];
    }
  },
  async get(id) {
    try {
      return await tx("readonly", (s) => s.get(id));
    } catch {
      return null;
    }
  },
  async put(rec) {
    return tx("readwrite", (s) => s.put(rec));
  },
  async remove(id) {
    return tx("readwrite", (s) => s.delete(id));
  },
  async rename(id, name) {
    const r = await sounds.get(id);
    if (r) {
      r.name = name;
      await sounds.put(r);
    }
  }
};
var bufCache = /* @__PURE__ */ new Map();
async function loadSound(id, sampleRate) {
  const key = id + ":" + sampleRate;
  if (!bufCache.has(key)) {
    bufCache.set(key, sounds.get(id).then((r) => r ? decode(r.data.slice(0), sampleRate) : null).catch(() => null));
  }
  return bufCache.get(key);
}
async function makeSound(arrayBuffer, name) {
  const raw = await decode(arrayBuffer, 44100);
  const buf = tidy(raw, { tail: true, maxSec: 8, normalize: true, thresh: 4e-3 });
  const chans = [];
  for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) chans.push(buf.getChannelData(c));
  const rec = {
    id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: (name || "My sound").replace(/\.[a-z0-9]+$/i, "").slice(0, 32),
    seconds: buf.duration,
    created: Date.now(),
    data: encodeWav(chans, 44100)
  };
  await sounds.put(rec);
  return rec;
}
var RULES = [
  [4, /open|\boh\b|o-?hat/],
  [3, /hat|\bhh\b|hihat|closed/],
  [0, /kick|\bbd\b|bassdrum|bass drum|\bkik/],
  [1, /snare|\bsd\b|\bsnr/],
  [2, /clap|\bcp\b|snap/],
  [6, /808|sub|bass/],
  [7, /key|piano|chord|synth|bell|lead|pad|pluck|melod/],
  [5, /perc|shak|tamb|conga|bongo|cowbell|rim|tom|click|wood|fx/]
];
function guessTrack(fileName) {
  const n = fileName.toLowerCase();
  for (const [ti, re] of RULES) if (re.test(n)) return ti;
  return -1;
}
function blobToB64(buf) {
  const u = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
  return btoa(s);
}
function b64ToBuf(b64) {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}

// app/js/kits.js
var KIT_PARAMS = {
  trap: {
    kick: { f0: 185, f1: 45, pd: 0.065, decay: 0.8, click: 0.45, drive: 3.2, lp: 9e3 },
    snare: { tone: 205, toneDecay: 0.09, noiseDecay: 0.17, hp: 1700, bp: 0, lp: 14e3, toneAmt: 0.45, noiseAmt: 1, drive: 1.6 },
    clap: { bursts: 4, spacing: 95e-4, bp: 1500, q: 1.1, decay: 0.24, lp: 12e3 },
    hat: { decay: 0.045, hp: 8e3, bp: 11e3, lp: 16e3, metal: 0.65, noise: 0.45 },
    ohat: { decay: 0.42, hp: 7500, bp: 10500, lp: 15e3, metal: 0.6, noise: 0.5 },
    perc: { kind: "rim", f: 1750, decay: 0.05 },
    bass: { wave: "sine", decay: 1.5, drive: 3.4, punch: 7, lp: 3200, q: 0.5, glide: 0.085 },
    keys: { kind: "bell", decay: 1.6, lp: 9e3 }
  },
  boombap: {
    kick: { f0: 135, f1: 52, pd: 0.05, decay: 0.42, click: 0.85, drive: 2.3, lp: 5200 },
    snare: { tone: 172, toneDecay: 0.14, noiseDecay: 0.28, hp: 850, bp: 2200, lp: 9e3, toneAmt: 0.75, noiseAmt: 0.85, drive: 2.6 },
    clap: { bursts: 3, spacing: 0.012, bp: 1100, q: 0.9, decay: 0.32, lp: 6500 },
    hat: { decay: 0.06, hp: 6e3, bp: 8500, lp: 11e3, metal: 0.55, noise: 0.6 },
    ohat: { decay: 0.32, hp: 5500, bp: 8e3, lp: 10500, metal: 0.5, noise: 0.6 },
    perc: { kind: "shaker", f: 6200, decay: 0.08 },
    bass: { wave: "sine", decay: 0.6, drive: 1.9, punch: 3, lp: 1300, q: 0.7, glide: 0.06 },
    keys: { kind: "soul", decay: 1.1, lp: 3200 }
  },
  lofi: {
    kick: { f0: 112, f1: 50, pd: 0.06, decay: 0.48, click: 0.18, drive: 1.4, lp: 2300 },
    snare: { tone: 182, toneDecay: 0.1, noiseDecay: 0.25, hp: 600, bp: 1700, lp: 4300, toneAmt: 0.45, noiseAmt: 0.7, drive: 1.3 },
    clap: { bursts: 2, spacing: 6e-3, bp: 2300, q: 2, decay: 0.08, lp: 5200 },
    hat: { decay: 0.05, hp: 5e3, bp: 7e3, lp: 7600, metal: 0.3, noise: 0.7 },
    ohat: { decay: 0.26, hp: 4800, bp: 6800, lp: 7200, metal: 0.3, noise: 0.7 },
    perc: { kind: "wood", f: 920, decay: 0.07 },
    bass: { wave: "sine", decay: 0.7, drive: 1.3, punch: 2, lp: 750, q: 0.6, glide: 0.07 },
    keys: { kind: "tape", decay: 1.3, lp: 1900 }
  },
  drill: {
    kick: { f0: 172, f1: 47, pd: 0.07, decay: 0.55, click: 0.55, drive: 2.7, lp: 8e3 },
    snare: { tone: 240, toneDecay: 0.06, noiseDecay: 0.14, hp: 2400, bp: 0, lp: 15e3, toneAmt: 0.35, noiseAmt: 1, drive: 1.8 },
    clap: { bursts: 3, spacing: 8e-3, bp: 1700, q: 1.2, decay: 0.18, lp: 13e3 },
    hat: { decay: 0.03, hp: 9e3, bp: 12500, lp: 17e3, metal: 0.7, noise: 0.4 },
    ohat: { decay: 0.26, hp: 8500, bp: 12e3, lp: 16e3, metal: 0.65, noise: 0.45 },
    perc: { kind: "rim", f: 2150, decay: 0.04 },
    bass: { wave: "sine", decay: 1.15, drive: 2.7, punch: 5, lp: 2600, q: 0.5, glide: 0.13 },
    keys: { kind: "pluck", decay: 0.9, lp: 3e3 }
  },
  phonk: {
    kick: { f0: 165, f1: 44, pd: 0.08, decay: 0.65, click: 0.3, drive: 4.6, lp: 6e3 },
    snare: { tone: 190, toneDecay: 0.08, noiseDecay: 0.2, hp: 1200, bp: 2400, lp: 9e3, toneAmt: 0.5, noiseAmt: 0.9, drive: 3 },
    clap: { bursts: 4, spacing: 0.011, bp: 1e3, q: 1, decay: 0.2, lp: 7e3 },
    hat: { decay: 0.04, hp: 6500, bp: 9e3, lp: 12e3, metal: 0.8, noise: 0.3 },
    ohat: { decay: 0.3, hp: 6e3, bp: 8500, lp: 11e3, metal: 0.75, noise: 0.35 },
    perc: { kind: "cowbell", f: 560, decay: 0.28 },
    bass: { wave: "sine", decay: 1.25, drive: 6, punch: 5, lp: 2400, q: 0.6, glide: 0.08 },
    keys: { kind: "cowbell", decay: 0.42, lp: 6e3 }
  },
  studio: {
    bass: { wave: "sine", decay: 0.75, drive: 1.8, punch: 3, lp: 1400, q: 0.6, glide: 0.07 },
    keys: { kind: "sample", inst: "grand", decay: 1.6, lp: 12e3 }
  },
  organic: {
    bass: { wave: "triangle", decay: 0.55, drive: 1.4, punch: 2, lp: 900, q: 0.6, glide: 0.06 },
    keys: { kind: "sample", inst: "kalimba", decay: 1.4, lp: 12e3 }
  },
  house: {
    kick: { f0: 205, f1: 50, pd: 0.045, decay: 0.42, click: 0.6, drive: 2.7, lp: 9e3 },
    snare: { tone: 225, toneDecay: 0.07, noiseDecay: 0.16, hp: 2e3, bp: 0, lp: 13e3, toneAmt: 0.35, noiseAmt: 1, drive: 1.4 },
    clap: { bursts: 4, spacing: 0.0105, bp: 1300, q: 1.3, decay: 0.3, lp: 11e3 },
    hat: { decay: 0.035, hp: 9e3, bp: 12e3, lp: 17e3, metal: 0.6, noise: 0.5 },
    ohat: { decay: 0.3, hp: 8500, bp: 11500, lp: 16e3, metal: 0.6, noise: 0.5 },
    perc: { kind: "conga", f: 340, decay: 0.26 },
    bass: { wave: "sawtooth", decay: 0.3, drive: 1.6, punch: 0, lp: 1100, q: 7, glide: 0.05, fenv: true },
    keys: { kind: "stab", decay: 0.32, lp: 4200 }
  }
};
var kitParams = (kit) => KIT_PARAMS[kit] || KIT_PARAMS.trap;
var noiseCache = /* @__PURE__ */ new Map();
function noise(ctx, dur) {
  const key = ctx.sampleRate + ":" + dur;
  let data = noiseCache.get(key);
  if (!data) {
    data = new Float32Array(Math.ceil(ctx.sampleRate * dur));
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseCache.set(key, data);
  }
  const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
  b.getChannelData(0).set(data);
  const s = ctx.createBufferSource();
  s.buffer = b;
  return s;
}
var curves = /* @__PURE__ */ new Map();
function driveCurve(k) {
  const key = Math.round(k * 100);
  if (!curves.has(key)) {
    const n = 1024, c = new Float32Array(n), norm = Math.tanh(k);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1) * 2 - 1;
      c[i] = Math.tanh(k * x) / norm;
    }
    curves.set(key, c);
  }
  return curves.get(key);
}
var filt = (ctx, type, f, q = 0.7) => {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  return b;
};
var chain = (...n) => {
  for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]);
  return n[n.length - 1];
};
function env(param, t, peak, attack, decay) {
  param.setValueAtTime(1e-4, t);
  param.linearRampToValueAtTime(peak, t + attack);
  param.exponentialRampToValueAtTime(1e-4, t + attack + decay);
}
var VOICES = {
  kick(ctx, out, p) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(p.f0, 0);
    o.frequency.exponentialRampToValueAtTime(p.f1, p.pd);
    o.frequency.exponentialRampToValueAtTime(p.f1 * 0.92, p.decay);
    const g = ctx.createGain();
    env(g.gain, 0, 1, 2e-3, p.decay);
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(p.drive);
    chain(o, g, sh, filt(ctx, "lowpass", p.lp), out);
    const n = noise(ctx, 0.02), ng = ctx.createGain();
    env(ng.gain, 0, p.click, 5e-4, 0.012);
    chain(n, filt(ctx, "highpass", 1800), ng, out);
    o.start(0);
    n.start(0);
    return p.decay + 0.05;
  },
  snare(ctx, out, p) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(p.tone * 1.25, 0);
    o.frequency.exponentialRampToValueAtTime(p.tone, 0.03);
    const og = ctx.createGain();
    env(og.gain, 0, p.toneAmt, 1e-3, p.toneDecay);
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(p.drive);
    chain(o, og, sh, out);
    const n = noise(ctx, 0.6), ng = ctx.createGain();
    env(ng.gain, 0, p.noiseAmt, 1e-3, p.noiseDecay);
    const nodes = [n, filt(ctx, "highpass", p.hp)];
    if (p.bp) {
      const pk = filt(ctx, "peaking", p.bp, 1.2);
      pk.gain.value = 5;
      nodes.push(pk);
    }
    chain(...nodes, filt(ctx, "lowpass", p.lp), ng, sh);
    o.start(0);
    n.start(0);
    return Math.max(p.toneDecay, p.noiseDecay) + 0.05;
  },
  clap(ctx, out, p) {
    const n = noise(ctx, 0.6), g = ctx.createGain();
    g.gain.setValueAtTime(0, 0);
    for (let i = 0; i < p.bursts; i++) {
      const t = i * p.spacing;
      g.gain.setValueAtTime(1, t);
      g.gain.exponentialRampToValueAtTime(i === p.bursts - 1 ? 1e-4 : 0.12, t + (i === p.bursts - 1 ? p.decay : p.spacing * 0.95));
    }
    chain(n, filt(ctx, "bandpass", p.bp, p.q), filt(ctx, "lowpass", p.lp), g, out);
    n.start(0);
    return p.bursts * p.spacing + p.decay + 0.05;
  },
  hat(ctx, out, p) {
    const sum = ctx.createGain();
    sum.gain.value = p.metal / 3;
    for (const r of [2, 3, 4.16, 5.43, 6.79, 8.21]) {
      const o = ctx.createOscillator();
      o.type = "square";
      o.frequency.value = 40 * r * 1.02;
      o.connect(sum);
      o.start(0);
    }
    const n = noise(ctx, 0.8), ng = ctx.createGain();
    ng.gain.value = p.noise;
    n.connect(ng);
    ng.connect(sum);
    n.start(0);
    const g = ctx.createGain();
    env(g.gain, 0, 1, 8e-4, p.decay);
    chain(sum, filt(ctx, "bandpass", p.bp, 0.8), filt(ctx, "highpass", p.hp), filt(ctx, "lowpass", p.lp), g, out);
    return p.decay + 0.04;
  },
  ohat(ctx, out, p) {
    return VOICES.hat(ctx, out, p);
  },
  perc(ctx, out, p) {
    const g = ctx.createGain();
    g.connect(out);
    if (p.kind === "shaker") {
      const n2 = noise(ctx, 0.3), e2 = ctx.createGain();
      e2.gain.setValueAtTime(1e-4, 0);
      e2.gain.linearRampToValueAtTime(0.9, 0.012);
      e2.gain.exponentialRampToValueAtTime(1e-4, 0.012 + p.decay);
      chain(n2, filt(ctx, "bandpass", p.f, 1.4), filt(ctx, "highpass", 3e3), e2, g);
      n2.start(0);
      return p.decay + 0.05;
    }
    if (p.kind === "cowbell") {
      const e2 = ctx.createGain();
      env(e2.gain, 0, 0.8, 8e-4, p.decay);
      const bp = filt(ctx, "bandpass", 2600, 0.9);
      for (const f of [p.f, p.f * 1.48]) {
        const o2 = ctx.createOscillator();
        o2.type = "square";
        o2.frequency.value = f;
        o2.connect(bp);
        o2.start(0);
      }
      chain(bp, filt(ctx, "highpass", 400), e2, g);
      return p.decay + 0.05;
    }
    const o = ctx.createOscillator();
    o.type = "sine";
    const e = ctx.createGain();
    if (p.kind === "conga") {
      o.frequency.setValueAtTime(p.f * 1.3, 0);
      o.frequency.exponentialRampToValueAtTime(p.f, 0.02);
      env(e.gain, 0, 1, 1e-3, p.decay);
    } else {
      o.frequency.value = p.f;
      env(e.gain, 0, 0.9, 5e-4, p.decay);
      const o2 = ctx.createOscillator();
      o2.type = "triangle";
      o2.frequency.value = p.f * 0.29;
      const e2 = ctx.createGain();
      env(e2.gain, 0, 0.6, 5e-4, p.decay * 0.8);
      chain(o2, e2, g);
      o2.start(0);
    }
    chain(o, e, filt(ctx, "lowpass", p.kind === "wood" ? 2600 : 12e3), g);
    o.start(0);
    const n = noise(ctx, 0.02), ng = ctx.createGain();
    env(ng.gain, 0, 0.35, 3e-4, 8e-3);
    chain(n, filt(ctx, "bandpass", p.f * 1.5, 1), ng, g);
    n.start(0);
    return p.decay + 0.05;
  }
};
var DRUM_IDS = ["kick", "snare", "clap", "hat", "ohat", "perc"];
async function renderVoice(id, p, sampleRate) {
  const len = Math.ceil(sampleRate * 1.2);
  const OC2 = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new OC2(1, len, sampleRate);
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const dur = VOICES[id](ctx, out, p);
  const buf = await ctx.startRendering();
  const n = Math.min(len, Math.ceil(dur * sampleRate));
  const src = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(src[i]));
  const k = peak > 0 ? 0.89 / peak : 1;
  const outBuf = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate });
  const dst = outBuf.getChannelData(0), fade = Math.min(n, Math.ceil(sampleRate * 8e-3));
  for (let i = 0; i < n; i++) dst[i] = src[i] * k * (i > n - fade ? (n - i) / fade : 1);
  return outBuf;
}
var kitCache = /* @__PURE__ */ new Map();
function renderKit(kit, sampleRate = 44100) {
  const key = kit + ":" + sampleRate;
  if (!kitCache.has(key)) {
    const p = kitParams(kit);
    if (!p.kick) {
      kitCache.set(key, loadRecordedKit(kit, sampleRate));
      return kitCache.get(key);
    }
    kitCache.set(key, Promise.all(DRUM_IDS.map((id) => renderVoice(id, p[id], sampleRate))).then((list) => Object.fromEntries(DRUM_IDS.map((id, i) => [id, list[i]]))));
  }
  return kitCache.get(key);
}
function bassVoice(ctx, dest, freq, t, vel, p, decayMul) {
  const o = ctx.createOscillator();
  o.type = p.wave;
  const startF = p.punch ? freq * Math.pow(2, p.punch / 12) : freq;
  o.frequency.setValueAtTime(startF, t);
  if (p.punch) o.frequency.exponentialRampToValueAtTime(freq, t + 0.035);
  const f = filt(ctx, "lowpass", p.lp, p.q);
  if (p.fenv) {
    f.frequency.setValueAtTime(p.lp * 3, t);
    f.frequency.exponentialRampToValueAtTime(p.lp * 0.4, t + 0.18);
  }
  const sh = ctx.createWaveShaper();
  sh.curve = driveCurve(p.drive);
  const g = ctx.createGain();
  const decay = p.decay * decayMul;
  g.gain.setValueAtTime(1e-4, t);
  g.gain.linearRampToValueAtTime(vel, t + 4e-3);
  g.gain.setTargetAtTime(1e-4, t + 0.05, decay / 3.2);
  chain(o, sh, f, g, dest);
  o.start(t);
  const end = t + decay + 0.4;
  o.stop(end);
  const v = {
    end,
    stop(at) {
      g.gain.cancelScheduledValues(at);
      g.gain.setTargetAtTime(1e-4, at, 8e-3);
      try {
        o.stop(at + 0.06);
      } catch {
      }
      v.end = at;
    },
    glide(nf, at) {
      o.frequency.cancelScheduledValues(at);
      o.frequency.setTargetAtTime(nf, at, p.glide / 3);
      g.gain.cancelScheduledValues(at);
      g.gain.setTargetAtTime(vel * 0.9, at, 0.01);
      g.gain.setTargetAtTime(1e-4, at + 0.05, decay / 3.2);
      try {
        o.stop(at + decay + 0.4);
      } catch {
      }
      v.end = at + decay + 0.4;
    }
  };
  return v;
}
function keysVoice(ctx, dest, freq, t, vel, p, decayMul) {
  const decay = p.decay * decayMul;
  const g = ctx.createGain();
  g.gain.setValueAtTime(1e-4, t);
  g.gain.linearRampToValueAtTime(vel, t + (p.kind === "tape" ? 0.012 : 3e-3));
  g.gain.setTargetAtTime(1e-4, t + 0.02, decay / 3.5);
  const lp = filt(ctx, "lowpass", p.lp, 0.6);
  const tg = ctx.createGain();
  chain(lp, tg, g, dest);
  const end = t + decay + 0.3;
  const osc = (type, f, amp, detune = 0) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.detune.value = detune;
    const a = ctx.createGain();
    a.gain.value = amp;
    o.connect(a);
    a.connect(lp);
    o.start(t);
    o.stop(end);
    return o;
  };
  if (p.kind === "bell") {
    const c = osc("sine", freq, 0.7);
    const m = ctx.createOscillator();
    m.frequency.value = freq * 3.5;
    const mi = ctx.createGain();
    mi.gain.setValueAtTime(freq * 2.2, t);
    mi.gain.exponentialRampToValueAtTime(freq * 0.05, t + 0.6);
    m.connect(mi);
    mi.connect(c.frequency);
    m.start(t);
    m.stop(end);
    osc("sine", freq * 2, 0.12);
  } else if (p.kind === "soul") {
    osc("sine", freq, 0.6);
    osc("sine", freq * 2, 0.22);
    osc("triangle", freq, 0.18, 6);
    const trem = ctx.createOscillator();
    trem.frequency.value = 4.6;
    const td = ctx.createGain();
    td.gain.value = 0.14;
    trem.connect(td);
    td.connect(tg.gain);
    trem.start(t);
    trem.stop(end);
  } else if (p.kind === "tape") {
    const a = osc("triangle", freq, 0.45), b = osc("sine", freq, 0.5, -7), c = osc("sine", freq * 2, 0.08, 4);
    const wow = ctx.createOscillator();
    wow.frequency.value = 0.6;
    const wd = ctx.createGain();
    wd.gain.value = 9;
    wow.connect(wd);
    for (const o of [a, b, c]) wd.connect(o.detune);
    wow.start(t);
    wow.stop(end);
  } else if (p.kind === "pluck") {
    osc("sawtooth", freq, 0.3, -6);
    osc("square", freq, 0.18, 5);
    osc("sine", freq / 2, 0.25);
    lp.Q.value = 2;
    lp.frequency.setValueAtTime(p.lp * 1.6, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + 0.35);
  } else if (p.kind === "cowbell") {
    const bp = filt(ctx, "bandpass", Math.min(8e3, freq * 3), 0.7);
    bp.connect(lp);
    for (const r of [1, 1.48]) {
      const o = ctx.createOscillator();
      o.type = "square";
      o.frequency.value = freq * r;
      const a = ctx.createGain();
      a.gain.value = 0.5;
      o.connect(a);
      a.connect(bp);
      o.start(t);
      o.stop(end);
    }
  } else {
    osc("sawtooth", freq, 0.32, -9);
    osc("sawtooth", freq, 0.32, 9);
    osc("square", freq / 2, 0.12);
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(p.lp, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.2);
  }
  return { end };
}
function sampleVoice(ctx, dest, buf, rate, t, vel, decay) {
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vel, t);
  const len = buf.duration / rate;
  const stop = Math.min(len, decay);
  if (stop < len) {
    g.gain.setValueAtTime(vel, t + stop * 0.75);
    g.gain.linearRampToValueAtTime(0, t + stop);
  }
  src.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(t + stop + 0.02);
  const v = { end: t + stop, stop(at) {
    g.gain.cancelScheduledValues(at);
    g.gain.setTargetAtTime(0, at, 0.01);
    v.end = at;
  }, glide() {
  } };
  return v;
}

// app/js/engine.js
var BASS = 6;
var KEYS = 7;
var HAT = 3;
var OHAT = 4;
var LOOKAHEAD = 0.12;
var irCache = /* @__PURE__ */ new Map();
function impulse(ctx) {
  const sr = ctx.sampleRate;
  if (!irCache.has(sr)) {
    const len = Math.floor(sr * 2.4), pre = Math.floor(sr * 0.012);
    irCache.set(sr, [0, 1].map(() => {
      const d = new Float32Array(len);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / (len - pre);
        lp += 0.55 * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.pow(1 - t, 3.2) * 0.6;
      }
      return d;
    }));
  }
  const b = ctx.createBuffer(2, irCache.get(sr)[0].length, sr);
  irCache.get(sr).forEach((d, c) => b.getChannelData(c).set(d));
  return b;
}
var velGain = (v) => Math.pow(v, 1.6);
var volGain = (v) => v * v * 1.3;
var cutoffHz = (c) => 180 * Math.pow(110, c);
var toneHz = (t) => 500 * Math.pow(40, t);
function buildBus(ctx, project) {
  const node = (type, props = {}) => {
    const n = ctx["create" + type]();
    for (const k in props) {
      if (n[k] instanceof AudioParam) n[k].value = props[k];
      else n[k] = props[k];
    }
    return n;
  };
  const input = node("Gain");
  const fxLP = node("BiquadFilter", { type: "lowpass", frequency: 2e4, Q: 0.7 });
  const fxHP = node("BiquadFilter", { type: "highpass", frequency: 10, Q: 0.7 });
  const tape = ctx.createDelay(4);
  const tone = node("BiquadFilter", { type: "lowpass", Q: 0.5 });
  const low = node("BiquadFilter", { type: "lowshelf", frequency: 90, gain: 2.5 });
  const high = node("BiquadFilter", { type: "highshelf", frequency: 9e3, gain: 2 });
  const drive = node("WaveShaper", { oversample: "2x" });
  const glue = node("DynamicsCompressor", { ratio: 3, attack: 8e-3, release: 0.14, knee: 6 });
  const makeup = node("Gain");
  const limiter = node("DynamicsCompressor", { threshold: -1.5, knee: 0, ratio: 20, attack: 2e-3, release: 0.06 });
  const out = node("Gain");
  const analyser = node("Analyser", { fftSize: 2048, smoothingTimeConstant: 0.75 });
  [input, fxLP, fxHP, tape, tone, low, high, drive, glue, makeup, limiter, out, analyser, ctx.destination].reduce((a, b) => (a.connect(b), b));
  const verbIn = node("Gain"), verb = ctx.createConvolver(), verbOut = node("Gain");
  verb.buffer = impulse(ctx);
  verbIn.connect(verb);
  verb.connect(verbOut);
  verbOut.connect(input);
  const dlyIn = node("Gain"), dl = ctx.createDelay(2), dr = ctx.createDelay(2);
  const dlp = node("BiquadFilter", { type: "lowpass", frequency: 3800 }), dhp = node("BiquadFilter", { type: "highpass", frequency: 250 });
  const fb = node("Gain", { gain: 0.38 }), merge = ctx.createChannelMerger(2), dlyOut = node("Gain");
  dlyIn.connect(dhp);
  dhp.connect(dl);
  dl.connect(dr);
  dr.connect(dlp);
  dlp.connect(fb);
  fb.connect(dl);
  dl.connect(merge, 0, 0);
  dr.connect(merge, 0, 1);
  merge.connect(dlyOut);
  dlyOut.connect(input);
  const tracks = TRACKS.map(() => {
    const tin = node("Gain"), f = node("BiquadFilter", { type: "lowpass", Q: 0.8 }), vol = node("Gain");
    const pan = ctx.createStereoPanner(), send = node("Gain"), dsend = node("Gain");
    const meter = node("Analyser", { fftSize: 256 });
    tin.connect(f);
    f.connect(vol);
    vol.connect(pan);
    pan.connect(input);
    vol.connect(send);
    send.connect(verbIn);
    vol.connect(dsend);
    dsend.connect(dlyIn);
    vol.connect(meter);
    return { in: tin, f, vol, pan, send, dsend, meter };
  });
  const bus = { input, fxLP, fxHP, tape, tone, drive, glue, makeup, out, analyser, verbOut, dl, dr, dlyOut, tracks };
  applyMix(bus, project, true);
  return bus;
}
function applyMix(bus, project, immediate) {
  const m = project.mix, ctx = bus.input.context, t = ctx.currentTime;
  const set2 = (param, v) => immediate ? param.value = v : param.setTargetAtTime(v, t, 0.015);
  const anySolo = m.tracks.some((x) => x.solo);
  m.tracks.forEach((x, i) => {
    const on = !x.mute && (!anySolo || x.solo);
    const tr = bus.tracks[i];
    set2(tr.vol.gain, on ? volGain(x.vol) : 0);
    set2(tr.pan.pan, x.pan);
    set2(tr.send.gain, x.send * 0.9);
    set2(tr.dsend.gain, x.dly * 0.8);
    set2(tr.f.frequency, cutoffHz(x.cutoff));
  });
  const dt = stepDuration(project.bpm) * 3;
  set2(bus.dl.delayTime, dt);
  set2(bus.dr.delayTime, dt);
  set2(bus.tone.frequency, toneHz(m.tone));
  set2(bus.verbOut.gain, m.reverb * 0.7);
  set2(bus.dlyOut.gain, m.delay * 0.8);
  bus.drive.curve = driveCurve(1 + m.punch * 2.2);
  set2(bus.glue.threshold, -8 - m.punch * 16);
  set2(bus.makeup.gain, 0.85 + m.punch * 0.75);
  set2(bus.out.gain, m.master * m.master * 1.1);
}
async function prepareAssets(project, sampleRate) {
  const kp = kitParams(project.kit);
  const instName = project.keysSound !== "kit" ? project.keysSound : kp.keys.kind === "sample" ? kp.keys.inst : null;
  const [drums2, inst, custom] = await Promise.all([
    renderKit(project.kit, sampleRate).catch(() => ({})),
    instName ? loadInstrument(instName, sampleRate) : null,
    Promise.all(project.mix.tracks.map((t) => t.sound ? loadSound(t.sound, sampleRate) : null))
  ]);
  return { drums: drums2, inst: inst && inst.length ? inst : null, custom };
}
function scheduleStep(ctx, bus, A, project, patIdx, step, time, vs, ratchet = 1) {
  const pat2 = project.patterns[patIdx];
  const sd = stepDuration(project.bpm);
  const kp = kitParams(project.kit);
  TRACKS.forEach((tr, ti) => {
    const s = pat2[ti][step];
    if (!s) return;
    const r = Math.max(s.r, ratchet);
    rollTimes(time, sd, r).forEach((t, k) => {
      const v = s.r > 1 ? s.v * (0.55 + 0.45 * (k / (r - 1))) : s.v;
      hit(ctx, bus, A, project, kp, ti, t, { ...s, v }, vs);
    });
  });
}
function hit(ctx, bus, A, project, kp, ti, t, s, vs) {
  if (!A) return;
  const mt = project.mix.tracks[ti];
  const dest = bus.tracks[ti].in;
  const custom = A.custom && A.custom[ti];
  if (ti === BASS || ti === KEYS) {
    const oct = ti === BASS ? 1 : 4;
    const notes = ti === KEYS && s.c ? chordForDegree(project.root, project.scale, s.n, oct) : [degreeToMidi(project.root, project.scale, s.n, oct)];
    if (custom) {
      const ref = degreeToMidi(project.root, project.scale, 0, oct);
      const g3 = velGain(s.v) * (notes.length > 1 ? 0.5 : 0.85);
      if (ti === BASS && vs.bass && vs.bass.end > t) vs.bass.stop(t);
      notes.forEach((n) => {
        const v = sampleVoice(ctx, dest, custom, Math.pow(2, (n + mt.tune - ref) / 12), t, g3, 8 * mt.decay);
        if (ti === BASS) vs.bass = v;
      });
      return;
    }
    if (ti === BASS) {
      const f = midiToHz(notes[0] + mt.tune);
      const prev = vs.bass;
      if (s.s && prev && prev.end > t && prev.glide.length) {
        prev.glide(f, t);
        return;
      }
      if (prev && prev.end > t) prev.stop(t);
      vs.bass = bassVoice(ctx, dest, f, t, velGain(s.v) * 0.9, kp.bass, mt.decay);
      return;
    }
    const g2 = velGain(s.v) * (s.c ? 0.42 : 0.62);
    if (A.inst) {
      notes.forEach((n) => {
        const m = n + mt.tune, z = nearestZone(A.inst, m);
        sampleVoice(ctx, dest, z.buf, Math.pow(2, (m - z.midi) / 12), t, g2 * 1.25, 3.5 * mt.decay);
      });
    } else if (kp.keys.kind !== "sample") {
      notes.forEach((n) => keysVoice(ctx, dest, midiToHz(n + mt.tune), t, g2, kp.keys, mt.decay));
    }
    return;
  }
  const buf = custom || A.drums && A.drums[TRACKS[ti].id];
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = Math.pow(2, mt.tune / 12);
  const g = ctx.createGain();
  const amp = velGain(s.v);
  g.gain.setValueAtTime(amp, t);
  const dur = buf.duration / src.playbackRate.value;
  const d = Math.min(1, mt.decay);
  if (d < 1) {
    g.gain.setValueAtTime(amp, t + dur * d * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur * d);
  }
  src.connect(g);
  g.connect(dest);
  src.start(t);
  if (ti === HAT && vs.ohat && vs.ohat.end > t) {
    vs.ohat.g.gain.cancelScheduledValues(t);
    vs.ohat.g.gain.setTargetAtTime(0, t, 0.012);
    vs.ohat.end = t;
  }
  if (ti === OHAT) vs.ohat = { g, end: t + dur };
}
function createEngine({ getProject, getPlayPattern, onBar }) {
  let ctx = null, bus = null, A = null, timer = null, prepToken = 0;
  let nextTime = 0, step = 0, count = 0, songPos = 0, curPat = 0;
  let roll = null;
  const vs = {};
  const events = [];
  const listeners = /* @__PURE__ */ new Set();
  const held = /* @__PURE__ */ new Map();
  let raf = 0, lastEmitted = null;
  const eng = {
    playing: false,
    onRepeatHit: null,
    get ctx() {
      return ctx;
    },
    get bus() {
      return bus;
    },
    get ready() {
      return !!A;
    },
    unlock() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC({ latencyHint: "interactive" });
        bus = buildBus(ctx, getProject());
        eng.prepare();
      }
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch {
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {
      });
      const b = ctx.createBuffer(1, 1, ctx.sampleRate), s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
      return ctx;
    },
    async prepare() {
      if (!ctx) return;
      const token = ++prepToken;
      const a = await prepareAssets(getProject(), ctx.sampleRate);
      if (token === prepToken) A = a;
    },
    applyMix() {
      if (bus) applyMix(bus, getProject(), false);
    },
    play() {
      eng.unlock();
      if (eng.playing) return;
      const p = getProject();
      eng.playing = true;
      step = 0;
      count = 0;
      songPos = 0;
      roll = null;
      curPat = p.songMode && p.song.length ? p.song[0] : getPlayPattern();
      nextTime = ctx.currentTime + 0.06;
      timer = setInterval(tick, 25);
      tick();
      loop();
    },
    stop() {
      eng.playing = false;
      clearInterval(timer);
      timer = null;
      events.length = 0;
      roll = null;
      held.clear();
      if (vs.bass && ctx) vs.bass.stop(ctx.currentTime);
      vs.bass = null;
      emit({ stopped: true });
    },
    trigger(ti, s) {
      eng.unlock();
      const p = getProject();
      hit(ctx, bus, A, p, kitParams(p.kit), ti, ctx.currentTime + 4e-3, { v: 0.9, r: 1, n: 0, s: false, c: false, ...s }, vs);
    },
    previewBuffer(buf) {
      eng.unlock();
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(bus.input);
      src.start();
      return () => {
        try {
          src.stop();
        } catch {
        }
      };
    },
    nearestStep() {
      if (!ctx || !eng.playing || !events.length) return null;
      const now = ctx.currentTime;
      let best = null;
      for (const e of events) if (!best || Math.abs(e.time - now) < Math.abs(best.time - now)) best = e;
      return best && Math.abs(best.time - now) < stepDuration(getProject().bpm) ? best : null;
    },
    hold(ti, s) {
      held.set(ti, s);
    },
    release(ti) {
      held.delete(ti);
    },
    // Performance FX (live only).
    fxFilter(x, y) {
      if (!bus) return;
      const t = ctx.currentTime, q = 0.7 + y * 13;
      if (x < 0.5) {
        bus.fxLP.frequency.setTargetAtTime(110 * Math.pow(2e4 / 110, x / 0.5), t, 0.02);
        bus.fxHP.frequency.setTargetAtTime(10, t, 0.02);
        bus.fxLP.Q.setTargetAtTime(q, t, 0.02);
        bus.fxHP.Q.setTargetAtTime(0.7, t, 0.02);
      } else {
        bus.fxHP.frequency.setTargetAtTime(10 * Math.pow(7e3 / 10, (x - 0.5) / 0.5), t, 0.02);
        bus.fxLP.frequency.setTargetAtTime(2e4, t, 0.02);
        bus.fxHP.Q.setTargetAtTime(q, t, 0.02);
        bus.fxLP.Q.setTargetAtTime(0.7, t, 0.02);
      }
    },
    fxFilterRelease() {
      if (!bus) return;
      const t = ctx.currentTime;
      bus.fxLP.frequency.setTargetAtTime(2e4, t, 0.12);
      bus.fxHP.frequency.setTargetAtTime(10, t, 0.12);
      bus.fxLP.Q.setTargetAtTime(0.7, t, 0.1);
      bus.fxHP.Q.setTargetAtTime(0.7, t, 0.1);
    },
    setRoll(len) {
      if (!len) {
        roll = null;
        return;
      }
      roll = { len, anchor: count, start: step, pat: curPat };
    },
    tapeStop() {
      if (!bus || !eng.playing) return;
      const t = ctx.currentTime, dur = 0.85, n = 48, curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = i / (n - 1) * dur;
        curve[i] = x * x / (2 * dur);
      }
      bus.tape.delayTime.cancelScheduledValues(t);
      bus.tape.delayTime.setValueCurveAtTime(curve, t, dur);
      const g = bus.out.gain, v = g.value;
      g.cancelScheduledValues(t);
      g.setValueAtTime(v, t + dur * 0.7);
      g.linearRampToValueAtTime(0, t + dur);
      setTimeout(() => {
        eng.stop();
        const t2 = ctx.currentTime;
        bus.tape.delayTime.cancelScheduledValues(t2);
        bus.tape.delayTime.setValueAtTime(0, t2);
        g.cancelScheduledValues(t2);
        g.setValueAtTime(0, t2);
        g.linearRampToValueAtTime(v, t2 + 0.25);
        eng.applyMix();
      }, dur * 1e3 + 40);
    },
    levels() {
      if (!bus) return null;
      const a = new Float32Array(256);
      const rms = (an) => {
        an.getFloatTimeDomainData(a);
        let s = 0;
        for (let i = 0; i < a.length; i++) s += a[i] * a[i];
        return Math.sqrt(s / a.length);
      };
      return { tracks: bus.tracks.map((t) => rms(t.meter)), master: rms(bus.analyser) };
    },
    onStep(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async exportWav(project, opts, onProgress) {
      const plan = exportPlan(project, opts);
      const sr = 44100, tail = 2.2;
      const OC2 = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const oc = new OC2(2, Math.ceil((plan.seconds + tail) * sr), sr);
      const assets = await prepareAssets(project, sr);
      onProgress && onProgress(0.15);
      const obus = buildBus(oc, project);
      const ovs = {};
      const sd = stepDuration(project.bpm), barLen = sd * STEP_COUNT;
      plan.patterns.forEach((pi, bar) => {
        for (let st = 0; st < STEP_COUNT; st++) {
          scheduleStep(oc, obus, assets, project, pi, st, 0.02 + bar * barLen + st * sd + stepOffset(st, project.bpm, project.swing), ovs);
        }
      });
      onProgress && onProgress(0.3);
      const rendered = await oc.startRendering();
      onProgress && onProgress(0.9);
      const L = rendered.getChannelData(0), R2 = rendered.getChannelData(1);
      let end = L.length;
      const minEnd = Math.ceil((plan.seconds + 0.05) * sr);
      while (end > minEnd && Math.abs(L[end - 1]) < 1e-4 && Math.abs(R2[end - 1]) < 1e-4) end--;
      end = Math.min(L.length, end + Math.floor(sr * 0.05));
      const wav = encodeWav([L.subarray(0, end), R2.subarray(0, end)], sr);
      return { blob: new Blob([wav], { type: "audio/wav" }), seconds: end / sr, peaks: peaks(L, R2, end, 180) };
    }
  };
  function tick() {
    const p = getProject();
    const sd = stepDuration(p.bpm);
    while (nextTime < ctx.currentTime + LOOKAHEAD) {
      const t = nextTime + stepOffset(step, p.bpm, p.swing);
      let pat2 = curPat, st = step, ratchet = 1;
      if (roll) {
        const len = Math.max(1, roll.len);
        pat2 = roll.pat;
        st = (roll.start + (count - roll.anchor) % len) % STEP_COUNT;
        if (roll.len < 1) ratchet = 2;
      }
      scheduleStep(ctx, bus, A, p, pat2, st, t, vs, ratchet);
      for (const [ti, s] of held) {
        hit(ctx, bus, A, p, kitParams(p.kit), ti, t, { v: 0.85, r: 1, n: 0, s: false, c: false, ...s }, vs);
        if (eng.onRepeatHit) eng.onRepeatHit(ti, curPat, step, s);
      }
      events.push({ time: t, step: st, pat: pat2, songPos });
      if (events.length > 24) events.shift();
      nextTime += sd;
      count++;
      step = (step + 1) % STEP_COUNT;
      if (step === 0) {
        if (p.songMode && p.song.length) {
          songPos = (songPos + 1) % p.song.length;
          curPat = p.song[songPos];
        } else curPat = getPlayPattern();
        onBar && onBar(curPat, songPos);
      }
    }
  }
  function emit(e) {
    for (const cb of listeners) cb(e);
  }
  function loop() {
    cancelAnimationFrame(raf);
    const frame = () => {
      if (!eng.playing) return;
      const now = ctx.currentTime - (ctx.outputLatency || 0) * 0.5;
      let due = null;
      for (const e of events) if (e.time <= now) due = e;
      if (due && due !== lastEmitted) {
        lastEmitted = due;
        emit(due);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  }
  return eng;
}
function peaks(L, R2, end, n) {
  const out = [], size = Math.max(1, Math.floor(end / n));
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = i * size; j < Math.min(end, (i + 1) * size); j += 4) m = Math.max(m, Math.abs(L[j]), Math.abs(R2[j]));
    out.push(m);
  }
  return out;
}

// app/js/history.js
function createHistory(limit = 100, now = () => Date.now()) {
  let undos = [], redos = [], lastKey = null, lastTime = -Infinity;
  return {
    push(snapshot, key) {
      const t = now();
      if (key && key === lastKey && t - lastTime < 600) {
        lastTime = t;
        return;
      }
      undos.push(snapshot);
      if (undos.length > limit) undos.shift();
      redos = [];
      lastKey = key || null;
      lastTime = t;
    },
    undo(current) {
      if (!undos.length) return null;
      redos.push(current);
      lastKey = null;
      return undos.pop();
    },
    redo(current) {
      if (!redos.length) return null;
      undos.push(current);
      lastKey = null;
      return redos.pop();
    },
    canUndo: () => undos.length > 0,
    canRedo: () => redos.length > 0,
    clear() {
      undos = [];
      redos = [];
      lastKey = null;
    }
  };
}

// app/js/storage.js
var K = "bb:";
var get = (k) => {
  try {
    return localStorage.getItem(K + k);
  } catch {
    return null;
  }
};
var set = (k, v) => {
  try {
    localStorage.setItem(K + k, v);
    return true;
  } catch {
    return false;
  }
};
var del = (k) => {
  try {
    localStorage.removeItem(K + k);
  } catch {
  }
};
var storage = {
  ok: (() => {
    try {
      localStorage.setItem("bb:t", "1");
      localStorage.removeItem("bb:t");
      return true;
    } catch {
      return false;
    }
  })(),
  index() {
    try {
      const a = JSON.parse(get("index") || "[]");
      return Array.isArray(a) ? a.filter((x) => x && x.id) : [];
    } catch {
      return [];
    }
  },
  load(id) {
    return parseProject(get("p:" + id));
  },
  save(p) {
    const ok = set("p:" + p.id, JSON.stringify(p));
    const idx = storage.index().filter((x) => x.id !== p.id);
    const hits = p.patterns[0].map((r) => r.map(Boolean));
    idx.unshift({ id: p.id, name: p.name, kit: p.kit, bpm: p.bpm, root: p.root, scale: p.scale, updated: p.updated, starter: !!p.starter, hits });
    return set("index", JSON.stringify(idx)) && ok;
  },
  remove(id) {
    del("p:" + id);
    set("index", JSON.stringify(storage.index().filter((x) => x.id !== id)));
  },
  current() {
    return get("current");
  },
  setCurrent(id) {
    set("current", id);
  },
  pref(k, d) {
    try {
      const v = JSON.parse(get("pref:" + k));
      return v ?? d;
    } catch {
      return d;
    }
  },
  setPref(k, v) {
    set("pref:" + k, JSON.stringify(v));
  },
  all() {
    return storage.index().map((x) => storage.load(x.id)).filter(Boolean);
  }
};

// app/js/ui/icons.js
var P = {
  play: ["fill", '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z"/>'],
  stop: ["fill", '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>'],
  rec: ["fill", '<circle cx="12" cy="12" r="6.5"/>'],
  undo: ["", '<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a5 5 0 0 1 0 10h-3"/>'],
  redo: ["", '<path d="m15 14 4.5-4.5L15 5"/><path d="M19.5 9.5H9a5 5 0 0 0 0 10h3"/>'],
  share: ["", '<path d="M12 3.5v11"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>'],
  down: ["", '<path d="m6 9.5 6 6 6-6"/>'],
  close: ["", '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'],
  beat: ["", '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>'],
  pads: ["", '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><circle cx="9" cy="9" r="1.6"/><circle cx="15" cy="9" r="1.6"/><circle cx="9" cy="15" r="1.6"/><circle cx="15" cy="15" r="1.6"/>'],
  mix: ["", '<path d="M6 4v16M12 4v16M18 4v16"/><rect x="3.8" y="12" width="4.4" height="3.2" rx="1"/><rect x="9.8" y="6.5" width="4.4" height="3.2" rx="1"/><rect x="15.8" y="14" width="4.4" height="3.2" rx="1"/>'],
  song: ["", '<rect x="3" y="7" width="5.5" height="10" rx="1.4"/><rect x="10" y="7" width="4" height="10" rx="1.4"/><rect x="16" y="7" width="5" height="10" rx="1.4"/>'],
  wand: ["", '<path d="m4 20 10.5-10.5"/><path d="m13 8 3-3 3 3-3 3z"/><path d="M19 2.5v2M20 3.5h-2M6 4v2.5M7.2 5.2H4.8M20 15v2.5M21.2 16.2h-2.4"/>'],
  sliders: ["", '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'],
  plus: ["", '<path d="M12 5v14M5 12h14"/>'],
  copy: ["", '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>'],
  paste: ["", '<rect x="5" y="4.5" width="14" height="16" rx="2"/><path d="M9 4.5V3.5h6v1"/><path d="M9 11h6M9 15h4"/>'],
  trash: ["", '<path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l1 12.5a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/>'],
  more: ["fill", '<circle cx="6" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18" cy="12" r="1.8"/>'],
  slide: ["", '<path d="M4 18c6.5 0 6-12 16-12"/><path d="M16.5 4.5 20 6l-1.5 3.5"/>'],
  chord: ["", '<path d="M5 7h14M5 12h14M5 17h14"/>'],
  left: ["", '<path d="M14.5 6 8.5 12l6 6"/>'],
  right: ["", '<path d="m9.5 6 6 6-6 6"/>'],
  fill: ["", '<path d="M4 6h16M4 10h16M4 14h10M4 18h6"/>'],
  save: ["", '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>'],
  upload: ["", '<path d="M12 15V4"/><path d="M7.5 8.5 12 4l4.5 4.5"/><path d="M5 19.5h14"/>'],
  mic: ["", '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>'],
  file: ["", '<path d="M14 3.5H7A1.5 1.5 0 0 0 5.5 5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3.5V8h4.5"/>'],
  tap: ["", '<path d="M9 11V5.5a1.8 1.8 0 0 1 3.6 0V11"/><path d="M12.6 10V9a1.8 1.8 0 0 1 3.6 0v1.5a1.8 1.8 0 0 1 3.3 1v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.7L5 14.6a1.7 1.7 0 0 1 2.7-2L9 14"/>'],
  check: ["", '<path d="m5 12.5 4.5 4.5L19 7.5"/>'],
  info: ["", '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.2"/>'],
  home: ["", '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'],
  speaker: ["", '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'],
  shuffle: ["", '<path d="M3.5 7h3.5c4.5 0 5.5 10 10 10H20"/><path d="M3.5 17h3.5c1.7 0 2.8-1.4 3.8-3.2M14.2 9.6C15 8 16 7 17.5 7H20"/><path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5l2.5 2.5-2.5 2.5"/>']
};
function icon(name, cls = "") {
  const [kind, body] = P[name] || P.info;
  return `<svg class="ico ${kind} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}
var MARK = `<svg class="mark" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="1" width="11" height="11" rx="3" fill="#ff5a3c"/><rect x="14" y="1" width="11" height="11" rx="3" fill="#ffad1f"/><rect x="1" y="14" width="11" height="11" rx="3" fill="#9a7bff"/><rect x="14" y="14" width="11" height="11" rx="3" fill="#2a2d34"/><rect x="14.5" y="14.5" width="10" height="10" rx="2.6" fill="none" stroke="#93e04e" stroke-width="1.4"/></svg>`;

// app/js/ui/dom.js
var $ = (s, r = document) => r.querySelector(s);
var $$ = (s, r = document) => [...r.querySelectorAll(s)];
var esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var clamp2 = (x, a, b) => Math.min(b, Math.max(a, x));
function buzz() {
  try {
    navigator.vibrate && navigator.vibrate(6);
  } catch {
  }
}
function drag(el2, { get: get2, set: set2, mode = "y", sens = 55e-4, reset, onEnd }) {
  let start = null, lastTap = 0;
  el2.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el2.setPointerCapture(e.pointerId);
    const now = performance.now();
    if (reset != null && now - lastTap < 300) {
      set2(reset);
      lastTap = 0;
      return;
    }
    lastTap = now;
    start = { x: e.clientX, y: e.clientY, v: get2() };
    if (mode === "x") abs(e);
  });
  const abs = (e) => {
    const r = el2.getBoundingClientRect();
    set2(clamp2((e.clientX - r.left) / r.width, 0, 1));
  };
  el2.addEventListener("pointermove", (e) => {
    if (!start) return;
    if (mode === "x") return abs(e);
    const r = el2.getBoundingClientRect();
    const d = mode === "fader" ? (start.y - e.clientY) / Math.max(40, r.height - 22) : (start.y - e.clientY) * sens * (e.shiftKey ? 0.25 : 1);
    set2(clamp2(start.v + d, 0, 1));
  });
  const end = () => {
    if (start) {
      start = null;
      onEnd && onEnd();
    }
  };
  el2.addEventListener("pointerup", end);
  el2.addEventListener("pointercancel", end);
}
var arc = (v, color) => {
  const a0 = -135, a1 = a0 + 270 * v, r = 20, c = 26;
  const pt = (a) => [c + r * Math.sin(a * Math.PI / 180), c - r * Math.cos(a * Math.PI / 180)];
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1), [xe, ye] = pt(135);
  const large = a1 - a0 > 180 ? 1 : 0;
  const [px, py] = pt(a1);
  return `<svg viewBox="0 0 52 52">
    <path d="M${x0} ${y0}A${r} ${r} 0 1 1 ${xe} ${ye}" fill="none" stroke="#08090b" stroke-width="5" stroke-linecap="round"/>
    ${v > 1e-3 ? `<path d="M${x0} ${y0}A${r} ${r} 0 ${large} 1 ${x1} ${y1}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" style="filter:drop-shadow(0 0 3px ${color})"/>` : ""}
    <circle cx="26" cy="26" r="14.5" fill="url(#kg)" stroke="rgba(255,255,255,.09)"/>
    <line x1="26" y1="26" x2="${26 + (px - 26) * 0.62}" y2="${26 + (py - 26) * 0.62}" stroke="#f1f2f4" stroke-width="2.4" stroke-linecap="round"/></svg>`;
};
function knob(el2, { label, get: get2, set: set2, fmt = (v) => Math.round(v * 100), color = "#eef0f4", reset = null, onEnd }) {
  el2.classList.add("knob");
  el2.innerHTML = `<span class="kl">${esc(label)}</span><div class="kk"></div><span class="kv"></span>`;
  const kk = el2.querySelector(".kk"), kv = el2.querySelector(".kv");
  const paint = () => {
    const v = get2();
    kk.innerHTML = arc(v, typeof color === "function" ? color() : color);
    kv.textContent = fmt(v);
  };
  el2.setAttribute("role", "slider");
  el2.setAttribute("aria-label", label);
  el2.tabIndex = 0;
  drag(el2, { get: get2, set: (v) => {
    set2(v);
    paint();
  }, reset, onEnd });
  el2.addEventListener("keydown", (e) => {
    const d = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02 }[e.key];
    if (d) {
      e.preventDefault();
      set2(clamp2(get2() + d, 0, 1));
      paint();
      onEnd && onEnd();
    }
  });
  paint();
  return { paint };
}
function slider(el2, { get: get2, set: set2, color, onEnd }) {
  el2.classList.add("slider");
  el2.innerHTML = '<div class="tr"></div><div class="fl2"></div><div class="th"></div>';
  if (color) el2.style.setProperty("--c", color);
  const fl = el2.querySelector(".fl2"), th = el2.querySelector(".th");
  const paint = () => {
    const v = get2();
    fl.style.width = v * 100 + "%";
    th.style.left = `calc(15px + (100% - 30px) * ${v})`;
  };
  el2.tabIndex = 0;
  el2.setAttribute("role", "slider");
  drag(el2, { get: get2, mode: "x", set: (v) => {
    set2(v);
    paint();
  }, onEnd });
  el2.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[e.key];
    if (d) {
      e.preventDefault();
      set2(clamp2(get2() + d, 0, 1));
      paint();
      onEnd && onEnd();
    }
  });
  paint();
  return { paint };
}
var toastT = 0;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("on"), 2200);
}
function flash(el2, ms = 320, peak = 1) {
  if (!el2 || !el2.animate) return;
  el2.animate([{ opacity: peak }, { opacity: 0 }], { duration: ms, easing: "cubic-bezier(.2,.7,.3,1)" });
}
function ago(ts) {
  const s = (Date.now() - ts) / 1e3;
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + " min ago";
  if (s < 86400) return Math.floor(s / 3600) + " hr ago";
  const d = Math.floor(s / 86400);
  return d === 1 ? "yesterday" : d + " days ago";
}

// app/js/generator.js
var VEL = { X: 1, x: 0.8, o: 0.5 };
var row = (s, scale = 1) => [...s.padEnd(16, ".")].slice(0, 16).map((c) => VEL[c] ? newStep({ v: +(VEL[c] * scale).toFixed(2) }) : null);
var empty = () => Array(16).fill(null);
var STYLES = {
  trap: {
    kick: ["X......x..x.....", "X.....x...x.....", "X..x......x.....", "X......x.x....x.", "X.......x.x....."],
    snare: ["........X......."],
    clap: ["........o.......", "................"],
    hats: "trap",
    bass: [0, 0, 0, -2, 3, 5, -4, 7],
    slide: 0.25,
    keys: "melody",
    ohat: 0.3,
    perc: "sprinkle"
  },
  drill: {
    kick: ["X.........x.....", "X.....x...x.....", "X.........x..x..", "X..x......x....."],
    snare: ["........X.....o.", "........X......."],
    clap: ["................"],
    hats: "drill",
    bass: [0, -2, 3, 5, 7, -4, 0],
    slide: 0.6,
    keys: "melody",
    ohat: 0.1,
    perc: "sprinkle"
  },
  phonk: {
    kick: ["X..x..x...x..x..", "X..X..x...x.....", "X.....x.X..x...."],
    snare: ["....X.......X..."],
    clap: ["....o.......o..."],
    hats: "sixteenths",
    bass: [0, 0, 3, -2, 5],
    slide: 0.2,
    keys: "cowbell",
    ohat: 0.2,
    perc: "sprinkle"
  },
  boombap: {
    kick: ["X.....x.X.x.....", "X......xX.......", "X.x.....X.x..x..", "X.....xxX......."],
    snare: ["....X.......X..."],
    clap: ["................", "....o.......o..."],
    hats: "swing8",
    bass: [0, 3, 2, -2, 5],
    slide: 0,
    keys: "stabs",
    ohat: 0.5,
    perc: "shaker"
  },
  lofi: {
    kick: ["X......x..X.....", "X.....x...X.....", "X......x..X..x.."],
    snare: ["....X.......X..."],
    clap: ["................", "..........o....."],
    hats: "swing8",
    bass: [0, -3, 1, 3],
    slide: 0,
    keys: "chords",
    ohat: 0.2,
    perc: "sprinkle",
    soft: 0.8
  },
  house: {
    kick: ["X...X...X...X..."],
    snare: ["................", "...............o"],
    clap: ["....X.......X..."],
    hats: "house",
    bass: [0, 0, 3, 5, -2],
    slide: 0,
    keys: "stabs",
    ohat: 1,
    perc: "conga"
  }
};
var R = (rng) => ({
  pick: (a) => a[Math.floor(rng() * a.length) % a.length],
  chance: (p) => rng() < p
});
function hats(kind, r, soft) {
  const out = empty();
  const set2 = (i, v, roll = 1) => {
    out[i] = newStep({ v: +(v * soft).toFixed(2), r: roll });
  };
  if (kind === "house") {
    for (let i = 1; i < 16; i += 2) set2(i, r.chance(0.3) ? 0.7 : 0.45);
    return out;
  }
  if (kind === "sixteenths") {
    for (let i = 0; i < 16; i++) if (!(i % 2) || r.chance(0.7)) set2(i, i % 2 ? 0.5 : 0.8);
    return out;
  }
  if (kind === "swing8") {
    for (let i = 0; i < 16; i += 2) set2(i, i % 4 ? 0.6 : 0.85);
    for (const i of [7, 15, 11]) if (r.chance(0.3)) set2(i, 0.4);
    return out;
  }
  if (kind === "drill") {
    for (const i of [0, 3, 6, 8, 11, 14]) set2(i, 0.8);
    for (const i of [5, 13, 15]) if (r.chance(0.5)) set2(i, 0.7, r.pick([2, 3, 3]));
    return out;
  }
  for (let i = 0; i < 16; i += 2) set2(i, 0.8);
  for (const i of [3, 7, 11, 13, 14, 15]) {
    if (r.chance(0.32)) set2(i, 0.7, r.pick([1, 2, 3, 3, 4]));
  }
  return out;
}
function bassFromKick(kick, palette, slide, r) {
  const out = empty();
  let first = true;
  kick.forEach((k, i) => {
    if (!k) return;
    const n = first ? 0 : r.pick(palette);
    out[i] = newStep({ n, v: first ? 1 : 0.85, s: !first && r.chance(slide) });
    first = false;
  });
  if (r.chance(0.5)) {
    const i = r.pick([7, 11, 14, 15].filter((j) => !out[j]));
    if (i !== void 0) out[i] = newStep({ n: r.pick(palette), s: r.chance(slide) });
  }
  return out;
}
function keys(kind, r, soft) {
  const out = empty();
  const put = (i, n, c = false, v = 0.8) => {
    out[i] = newStep({ n, c, v: +(v * soft).toFixed(2) });
  };
  if (kind === "chords") {
    const prog = r.pick([[0, 3], [-2, 1], [0, 4], [5, 3], [0, -3]]);
    put(0, prog[0], true);
    put(8, prog[1], true);
    if (r.chance(0.4)) put(14, prog[1] + 1, true, 0.6);
    return out;
  }
  if (kind === "stabs") {
    const deg = r.pick([0, 3, 5, 4, -2]);
    const spots = r.pick([[3, 10], [6, 14], [4, 12], [3, 6, 11]]);
    spots.forEach((i, k) => put(i, k === spots.length - 1 && r.chance(0.5) ? deg + 1 : deg, true));
    return out;
  }
  if (kind === "cowbell") {
    const motif2 = [0, r.pick([3, 4, 2]), r.pick([0, -1, 2]), r.pick([7, 5, 4])];
    [0, 3, 6, 8, 10, 12, 14].forEach((i, k) => {
      if (k < 4 || r.chance(0.7)) put(i, motif2[k % 4]);
    });
    return out;
  }
  const motif = Array.from({ length: 4 }, (_, k) => k === 0 ? r.pick([4, 2, 7]) : r.pick([0, 2, 4, 7, 5, -1, -3, 3]));
  const rhythm = r.pick([[0, 3, 6, 8, 11, 14], [0, 3, 6, 10, 12], [0, 2, 6, 8, 10, 14], [0, 6, 8, 14]]);
  rhythm.forEach((i, k) => put(i, motif[k % 4] + (k >= 4 && r.chance(0.4) ? -1 : 0)));
  return out;
}
function perc(kind, r, soft) {
  const out = empty();
  const set2 = (i, v) => {
    out[i] = newStep({ v: +(v * soft).toFixed(2) });
  };
  if (kind === "shaker") {
    for (let i = 1; i < 16; i += 2) set2(i, 0.45);
    return out;
  }
  if (kind === "conga") {
    for (const i of [3, 6, 11, 13]) if (r.chance(0.7)) set2(i, 0.65);
    return out;
  }
  const spots = [3, 7, 11, 14, 15];
  for (const i of spots) if (r.chance(0.35)) set2(i, 0.5);
  if (!out.some(Boolean)) set2(r.pick(spots), 0.5);
  return out;
}
function inspirePattern(kit, rng = Math.random) {
  const st = STYLES[kit] || STYLES.trap;
  const r = R(rng);
  const soft = st.soft || 1;
  const kick = row(r.pick(st.kick), soft);
  const h = hats(st.hats, r, soft);
  const oh = empty();
  if (r.chance(st.ohat)) {
    const spots = st.hats === "house" ? [2, 6, 10, 14] : [r.pick([6, 14])];
    for (const i of spots) {
      oh[i] = newStep({ v: +(0.7 * soft).toFixed(2) });
      if (st.hats !== "house") h[i] = null;
    }
  }
  return [
    kick,
    row(r.pick(st.snare), soft),
    row(r.pick(st.clap), soft),
    h,
    oh,
    perc(st.perc, r, soft),
    bassFromKick(kick, st.bass, st.slide, r),
    keys(st.keys, r, soft)
  ];
}
function inspireTrack(kit, ti, pattern, rng = Math.random) {
  if (ti === 6) {
    const st = STYLES[kit] || STYLES.trap;
    const kick = pattern[0].some(Boolean) ? pattern[0] : row(st.kick[0]);
    return bassFromKick(kick, st.bass, st.slide, R(rng));
  }
  return inspirePattern(kit, rng)[ti];
}

// app/js/ui/beat.js
function noteLabel(ti, n) {
  const p = app.p;
  return noteName(degreeToMidi(p.root, p.scale, n, ti === 6 ? 1 : 4) + p.mix.tracks[ti].tune);
}
function voiceName(ti) {
  const t = app.p.mix.tracks[ti];
  if (t.sound) return app.soundName(t.sound);
  if (ti === 7 && app.p.keysSound !== "kit") return { grand: "Concert Grand", epiano: "Electric Piano", vibes: "Vibraphone", marimba: "Marimba", kalimba: "Kalimba" }[app.p.keysSound];
  return KITS[app.p.kit].voices[ti];
}
function patsel(el2) {
  el2.innerHTML = ["A", "B", "C", "D"].map((n, i) => `<button data-p="${i}" aria-label="Pattern ${n}">${n}</button>`).join("");
  el2.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) app.selectPattern(+b.dataset.p);
  });
}
function paintPatsel(el2) {
  const u = app.ui, playing = app.engine && app.engine.playing;
  $$("button", el2).forEach((b, i) => {
    b.classList.toggle("on", u.pattern === i);
    b.classList.toggle("has", app.p.patterns[i].some((r) => r.some(Boolean)));
    b.classList.toggle("play", !!playing && u.playPat === i);
    b.classList.toggle("cued", !!playing && !app.p.songMode && u.pattern === i && u.playPat !== i);
  });
}
function cellHTML(cls, t, s, inner) {
  return `<button class="${cls}${s % 4 === 0 ? " beat" : ""}" data-t="${t}" data-s="${s}" aria-label="${TRACKS[t].name} step ${s + 1}">${inner}<span class="rolls"></span><span class="ph"></span><span class="flash"></span></button>`;
}
function mountBeat(el2) {
  el2.innerHTML = `
    <div class="trkgrid">${TRACKS.map((t, i) => `<button class="trk" data-t="${i}" style="--c:${t.color}"><div class="row"><i class="led"></i><span>${t.name}</span><em class="tag"></em></div><div class="mini">${"<i></i>".repeat(16)}</div></button>`).join("")}</div>
    <div class="beatbar"><div class="patsel"></div><div class="sp"></div><button class="key inspire">${icon("wand")}Inspire</button></div>
    <div class="padwrap"><div class="pads">${Array.from({ length: 16 }, (_, s) => cellHTML("step", 0, s, `<span class="n">${s + 1}</span><span class="lbl"></span><span class="badge"></span>`)).join("")}</div></div>
    <div class="matrix">${TRACKS.map((t, ti) => `<div class="mrow" data-t="${ti}" style="--c:${t.color}"><button class="rh" data-t="${ti}"><i class="led"></i><span>${t.name}</span></button>${Array.from({ length: 16 }, (_, s) => cellHTML("cell" + (s % 4 === 0 && s ? " gap" : ""), ti, s, '<span class="lbl"></span>')).join("")}</div>`).join("")}</div>
    <div class="trkbar"><div class="who"><i class="led on"></i><div><b></b><small></small></div></div>
      <button class="key sq m" data-act="mute" aria-label="Mute"><span class="mtxt">M</span></button>
      <button class="key sq s" data-act="solo" aria-label="Solo"><span class="mtxt">S</span></button>
      <button class="key sq" data-act="track" aria-label="Track sound">${icon("sliders")}</button></div>`;
  const ps = $(".patsel", el2);
  patsel(ps);
  const tiles = $$(".trk", el2), steps = $$(".step", el2), rows = $$(".mrow", el2);
  const cells = rows.map((r) => $$(".cell", r));
  const pickTrack = (ti) => {
    if (app.ui.track !== ti && !app.engine.playing) app.engine.trigger(ti, { n: app.ui.lastNote[ti] });
    app.ui.track = ti;
    app.render();
  };
  $(".trkgrid", el2).addEventListener("click", (e) => {
    const b = e.target.closest(".trk");
    if (b) pickTrack(+b.dataset.t);
  });
  $(".matrix", el2).addEventListener("click", (e) => {
    const b = e.target.closest(".rh");
    if (b) pickTrack(+b.dataset.t);
  });
  $(".inspire", el2).addEventListener("click", () => {
    const pat2 = app.ui.pattern;
    app.commit((p) => {
      p.patterns[pat2] = inspirePattern(p.kit);
    }, { label: "Inspire" });
    steps.forEach((s, i) => setTimeout(() => flash($(".flash", s), 380, 0.8), (i % 4 + Math.floor(i / 4)) * 45));
    rows.forEach((r, ti) => cells[ti].forEach((c, s) => c.classList.contains("on") && setTimeout(() => flash($(".flash", c), 380, 0.8), s * 22)));
    if (!app.engine.playing) app.togglePlay();
    toast("Fresh idea. Undo to go back.");
  });
  $(".trkbar", el2).addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const ti = app.ui.track, a = b.dataset.act;
    if (a === "track") return app.openSheet("track", { ti });
    app.commit((p) => {
      const t = p.mix.tracks[ti];
      t[a === "mute" ? "mute" : "solo"] = !t[a === "mute" ? "mute" : "solo"];
    }, { mix: true });
  });
  gestures($(".pads", el2), ".step", (c) => [app.ui.track, +c.dataset.s]);
  gestures($(".matrix", el2), ".cell", (c) => [+c.dataset.t, +c.dataset.s]);
  let lastCur = [];
  function update() {
    const p = app.p, pat2 = p.patterns[app.ui.pattern], ti = app.ui.track, mt = p.mix.tracks;
    const anySolo = mt.some((t) => t.solo);
    const silent = (i) => mt[i].mute || anySolo && !mt[i].solo;
    tiles.forEach((tile, i) => {
      tile.classList.toggle("sel", i === ti);
      tile.classList.toggle("muted", silent(i));
      $(".tag", tile).textContent = mt[i].solo ? "S" : mt[i].mute ? "M" : "";
      $$(".mini i", tile).forEach((m, s) => m.classList.toggle("on", !!pat2[i][s]));
    });
    const color = TRACKS[ti].color;
    steps.forEach((c, s) => paintCell(c, ti, pat2[ti][s], color, true));
    rows.forEach((r, i) => {
      r.classList.toggle("sel", i === ti);
      r.classList.toggle("muted", silent(i));
      cells[i].forEach((c, s) => paintCell(c, i, pat2[i][s], TRACKS[i].color, false));
    });
    const bar = $(".trkbar", el2);
    bar.style.setProperty("--c", color);
    $(".who b", bar).textContent = TRACKS[ti].name;
    $(".who small", bar).textContent = voiceName(ti);
    $(".who .led", bar).style.setProperty("--c", color);
    $("[data-act=mute]", bar).classList.toggle("on", mt[ti].mute);
    $("[data-act=solo]", bar).classList.toggle("on", mt[ti].solo);
    paintPatsel(ps);
  }
  function paintCell(c, ti, st, color, big) {
    c.style.setProperty("--c", color);
    c.classList.toggle("on", !!st);
    const lbl = $(".lbl", c), rolls = $(".rolls", c);
    if (!st) {
      lbl.textContent = "";
      rolls.innerHTML = "";
      if (big) $(".badge", c).innerHTML = "";
      return;
    }
    c.style.setProperty("--v", st.v);
    const melodic = TRACKS[ti].melodic;
    lbl.textContent = melodic ? noteLabel(ti, st.n) : "";
    rolls.innerHTML = st.r > 1 ? "<i></i>".repeat(st.r) : "";
    if (big) $(".badge", c).innerHTML = st.s ? icon("slide") : st.c ? icon("chord") : "";
  }
  function onStep(e) {
    lastCur.forEach((c) => c.classList.remove("cur"));
    lastCur = [];
    if (e.stopped) return;
    const p = app.p, pat2 = p.patterns[e.pat];
    TRACKS.forEach((t, i) => {
      if (pat2[i][e.step]) flash($(".led", tiles[i]), 260);
    });
    if (e.pat !== app.ui.pattern) return;
    const sc = steps[e.step];
    sc.classList.add("cur");
    lastCur.push(sc);
    if (pat2[app.ui.track][e.step]) flash($(".flash", sc), 300, 0.9);
    rows.forEach((r, i) => {
      const c = cells[i][e.step];
      c.classList.add("cur");
      lastCur.push(c);
      if (pat2[i][e.step]) flash($(".flash", c), 260, 0.9);
    });
  }
  return { update, onStep };
}
function gestures(root, sel, info) {
  const live = /* @__PURE__ */ new Map();
  const isOn = (t, s) => !!app.p.patterns[app.ui.pattern][t][s];
  const setStep = (t, s, on, key) => {
    if (isOn(t, s) === on) return;
    const pat2 = app.ui.pattern;
    app.commit((p) => {
      p.patterns[pat2][t][s] = on ? newStep(TRACKS[t].melodic ? { n: app.ui.lastNote[t] } : {}) : null;
    }, { key });
    if (on && !app.engine.playing) app.engine.trigger(t, { n: app.ui.lastNote[t] });
  };
  root.addEventListener("contextmenu", (e) => e.preventDefault());
  root.addEventListener("pointerdown", (e) => {
    const el2 = e.target.closest(sel);
    if (!el2) return;
    e.preventDefault();
    try {
      root.setPointerCapture(e.pointerId);
    } catch {
    }
    const [t, s] = info(el2);
    const g = { el: el2, t, s, paint: null, long: false, done: /* @__PURE__ */ new Set([s]) };
    g.timer = setTimeout(() => {
      g.long = true;
      el2.classList.remove("press");
      buzz();
      if (!isOn(t, s)) setStep(t, s, true, null);
      app.openSheet("step", { t, s });
    }, 380);
    el2.classList.add("press");
    live.set(e.pointerId, g);
  });
  root.addEventListener("pointermove", (e) => {
    const g = live.get(e.pointerId);
    if (!g || g.long) return;
    const hit2 = document.elementFromPoint(e.clientX, e.clientY);
    const el2 = hit2 && hit2.closest(sel);
    if (!el2 || !root.contains(el2)) return;
    const [t, s] = info(el2);
    if (t !== g.t || g.done.has(s)) return;
    if (!g.paint) {
      clearTimeout(g.timer);
      g.el.classList.remove("press");
      g.paint = isOn(g.t, g.s) ? "off" : "on";
      setStep(g.t, g.s, g.paint === "on", "paint");
    }
    g.done.add(s);
    setStep(t, s, g.paint === "on", "paint");
  });
  const end = (e) => {
    const g = live.get(e.pointerId);
    if (!g) return;
    clearTimeout(g.timer);
    g.el.classList.remove("press");
    if (!g.paint && !g.long && e.type === "pointerup") {
      setStep(g.t, g.s, !isOn(g.t, g.s), null);
      buzz();
    }
    live.delete(e.pointerId);
  };
  root.addEventListener("pointerup", end);
  root.addEventListener("pointercancel", end);
}

// app/js/ui/pads.js
var ORDER = [6, 7, 4, 5, 2, 3, 0, 1];
function mountPads(el2) {
  el2.innerHTML = `
    <div class="pvbar"><div class="seg">
      <button data-m="drums">Drums</button><button data-m="bass">808</button><button data-m="keys">Keys</button><button data-m="fx">FX</button></div>
      <button class="key rep" aria-pressed="false">Repeat</button></div>
    <div class="rechint"></div>
    <div class="padgrid">${ORDER.map((i) => `<button class="pad" data-i="${i}"><span class="glow"></span><i class="led on"></i><b></b><small></small></button>`).join("")}</div>
    <div class="fx hidden">
      <div class="xy"><canvas></canvas><span class="lab" style="left:14px;bottom:12px">Low-pass</span><span class="lab" style="right:14px;bottom:12px">High-pass</span><span class="lab" style="left:50%;top:12px;transform:translateX(-50%)">More resonance</span><div class="dot"></div></div>
      <div class="fxrow">
        <button class="key" data-roll="4"><b>1/4</b>Roll</button><button class="key" data-roll="2"><b>1/8</b>Roll</button>
        <button class="key" data-roll="1"><b>1/16</b>Roll</button><button class="key" data-roll="0.5"><b>1/32</b>Roll</button>
        <button class="key tape" data-tape><b>Stop</b>Tape stop</button></div>
    </div>`;
  const seg = $(".seg", el2), grid = $(".padgrid", el2), fx = $(".fx", el2), rep = $(".rep", el2), hint = $(".rechint", el2);
  const pads = $$(".pad", el2);
  seg.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) {
      app.ui.padMode = b.dataset.m;
      app.render();
    }
  });
  rep.addEventListener("click", () => {
    app.ui.repeat = !app.ui.repeat;
    app.render();
    if (app.ui.repeat) toast("Hold a pad to repeat it in time");
  });
  const padTarget = (i) => {
    const m = app.ui.padMode;
    if (m === "bass" || m === "keys") return { ti: m === "bass" ? 6 : 7, n: i };
    return { ti: i, n: app.ui.lastNote[i] };
  };
  const record = (ti, n) => {
    const e = app.engine.nearestStep();
    if (!e) return;
    app.commit((p) => {
      p.patterns[e.pat][ti][e.step] = newStep({ v: 0.9, n });
    }, { key: "rec", silent: false });
  };
  const downs = /* @__PURE__ */ new Map();
  grid.addEventListener("pointerdown", (e) => {
    const pad = e.target.closest(".pad");
    if (!pad) return;
    e.preventDefault();
    const { ti, n } = padTarget(+pad.dataset.i);
    pad.classList.add("down");
    flash($(".glow", pad), 420);
    downs.set(e.pointerId, { pad, ti });
    const eng = app.engine;
    if (app.ui.repeat && eng.playing) {
      eng.hold(ti, { n, v: 0.85 });
      return;
    }
    eng.trigger(ti, { n, v: 0.9 });
    if (TRACKS[ti].melodic) app.ui.lastNote[ti] = n;
    if (app.ui.rec && eng.playing) record(ti, n);
    buzz();
  });
  const up = (e) => {
    const d = downs.get(e.pointerId);
    if (!d) return;
    d.pad.classList.remove("down");
    app.engine.release(d.ti);
    downs.delete(e.pointerId);
  };
  grid.addEventListener("pointerup", up);
  grid.addEventListener("pointercancel", up);
  grid.addEventListener("contextmenu", (e) => e.preventDefault());
  const xy = $(".xy", fx), dot = $(".dot", xy), cv = $("canvas", xy), g2 = cv.getContext("2d");
  let active = false, trail = [], raf = 0;
  const pos = (e) => {
    const r = xy.getBoundingClientRect();
    return [clamp2((e.clientX - r.left) / r.width, 0, 1), clamp2((e.clientY - r.top) / r.height, 0, 1), r];
  };
  const move = (e) => {
    const [x, y, r] = pos(e);
    dot.style.left = x * r.width + "px";
    dot.style.top = y * r.height + "px";
    trail.push([x * r.width, y * r.height]);
    if (trail.length > 24) trail.shift();
    app.engine.fxFilter(x, 1 - y);
  };
  const draw = () => {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w * dpr) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    g2.setTransform(dpr, 0, 0, dpr, 0, 0);
    g2.globalCompositeOperation = "destination-out";
    g2.fillStyle = "rgba(0,0,0,.14)";
    g2.fillRect(0, 0, w, h);
    g2.globalCompositeOperation = "lighter";
    if (active && trail.length > 1) {
      g2.strokeStyle = "rgba(170,140,255,.55)";
      g2.lineWidth = 10;
      g2.lineCap = "round";
      g2.lineJoin = "round";
      g2.beginPath();
      trail.forEach(([a, b], i) => i ? g2.lineTo(a, b) : g2.moveTo(a, b));
      g2.stroke();
    }
    if (active || trail.length) raf = requestAnimationFrame(draw);
    if (!active) trail.shift();
  };
  xy.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    app.engine.unlock();
    xy.setPointerCapture(e.pointerId);
    active = true;
    trail = [];
    xy.classList.add("act");
    move(e);
    cancelAnimationFrame(raf);
    draw();
  });
  xy.addEventListener("pointermove", (e) => {
    if (active) move(e);
  });
  const xyUp = () => {
    if (!active) return;
    active = false;
    xy.classList.remove("act");
    app.engine.fxFilterRelease();
  };
  xy.addEventListener("pointerup", xyUp);
  xy.addEventListener("pointercancel", xyUp);
  const fxrow = $(".fxrow", fx);
  fxrow.addEventListener("pointerdown", (e) => {
    const b = e.target.closest("[data-roll]");
    if (!b) return;
    e.preventDefault();
    if (!app.engine.playing) {
      toast("Press play, then hold a roll");
      return;
    }
    b.setPointerCapture(e.pointerId);
    b.classList.add("down");
    app.engine.setRoll(+b.dataset.roll);
    buzz();
  });
  const rollUp = (e) => {
    const b = e.target.closest("[data-roll]");
    if (b && b.classList.contains("down")) {
      b.classList.remove("down");
      app.engine.setRoll(0);
    }
  };
  fxrow.addEventListener("pointerup", rollUp);
  fxrow.addEventListener("pointercancel", rollUp);
  $("[data-tape]", fx).addEventListener("click", () => {
    if (!app.engine.playing) return toast("Tape stop works while the beat is playing");
    app.engine.tapeStop();
  });
  function update() {
    const m = app.ui.padMode;
    $$("button", seg).forEach((b) => b.classList.toggle("on", b.dataset.m === m));
    const isFx = m === "fx";
    grid.classList.toggle("hidden", isFx);
    fx.classList.toggle("hidden", !isFx);
    rep.classList.toggle("hidden", isFx);
    rep.classList.toggle("on", app.ui.repeat);
    rep.setAttribute("aria-pressed", app.ui.repeat);
    pads.forEach((pad) => {
      const i = +pad.dataset.i, { ti, n } = padTarget(i), t = TRACKS[ti];
      pad.style.setProperty("--c", t.color);
      if (m === "drums") {
        $("b", pad).textContent = t.name;
        $("small", pad).textContent = voiceName(ti);
      } else {
        $("b", pad).textContent = noteLabel(ti, n);
        $("small", pad).textContent = n === 0 ? "Root" : n === 7 ? "Octave" : `Step ${n + 1}`;
      }
    });
    const playing = app.engine && app.engine.playing;
    hint.innerHTML = isFx ? "Drag across the pad to sweep the filter. Hold a roll for instant stutters." : app.ui.rec && playing ? `<b>Recording</b> into pattern ${PATTERN_NAMES[app.ui.playPat]}. Play the pads.` : app.ui.rec ? "<b>Record armed.</b> Press play to start recording." : playing ? "Jam along. Tap record to capture what you play." : "Tap a pad to play it.";
  }
  return { update };
}

// app/js/ui/mix.js
function mountMix(el2) {
  el2.innerHTML = `
    <div class="master">
      <div data-k="reverb"></div><div data-k="delay"></div><div data-k="punch"></div><div data-k="tone"></div><div data-k="master"></div>
      <div class="mmeter" aria-hidden="true"><i></i></div>
    </div>
    <div class="strips">${TRACKS.map((t, i) => `
      <div class="strip" style="--c:${t.color}">
        <button class="sh" data-t="${i}"><i class="led on"></i><span>${t.name}</span>${icon("sliders")}</button>
        <div class="kpan"></div>
        <div class="fader" data-t="${i}" role="slider" aria-label="${t.name} volume" tabindex="0"><div class="groove"><div class="fill"></div><div class="cap"></div></div><div class="tmeter"><i></i></div></div>
        <div class="ms"><button class="m" data-t="${i}">M</button><button class="s" data-t="${i}">S</button></div>
      </div>`).join("")}</div>`;
  const M = [
    ["reverb", "Reverb"],
    ["delay", "Delay"],
    ["punch", "Punch"],
    ["tone", "Tone"],
    ["master", "Volume"]
  ];
  const masterKnobs = M.map(([k, label]) => knob($(`[data-k=${k}]`, el2), {
    label,
    get: () => app.p.mix[k],
    reset: { reverb: 0.5, delay: 0.5, punch: 0.5, tone: 1, master: 0.85 }[k],
    set: (v) => app.commit((p) => {
      p.mix[k] = v;
    }, { key: "m" + k, mix: true, silent: true }),
    fmt: k === "tone" ? (v) => v > 0.98 ? "Open" : Math.round(v * 100) : void 0
  }));
  const strips = $$(".strip", el2);
  const panKnobs = strips.map((s, i) => knob($(".kpan", s), {
    label: "Pan",
    get: () => (app.p.mix.tracks[i].pan + 1) / 2,
    reset: 0.5,
    color: TRACKS[i].color,
    set: (v) => app.commit((p) => {
      p.mix.tracks[i].pan = Math.abs(v - 0.5) < 0.02 ? 0 : v * 2 - 1;
    }, { key: "pan" + i, mix: true, silent: true }),
    fmt: (v) => {
      const x = Math.round((v * 2 - 1) * 50);
      return x === 0 ? "C" : x < 0 ? "L" + -x : "R" + x;
    }
  }));
  $$(".kpan", el2).forEach((k) => k.classList.add("sm"));
  const faders = strips.map((s, i) => {
    const f = $(".fader", s);
    const paint = () => {
      const v = app.p.mix.tracks[i].vol;
      $(".fill", f).style.height = v * 100 + "%";
      $(".cap", f).style.bottom = v * 100 + "%";
      f.setAttribute("aria-valuenow", Math.round(v * 100));
    };
    drag(f, {
      mode: "fader",
      get: () => app.p.mix.tracks[i].vol,
      reset: [0.9, 0.78, 0.7, 0.58, 0.5, 0.55, 0.85, 0.62][i],
      set: (v) => {
        app.commit((p) => {
          p.mix.tracks[i].vol = v;
        }, { key: "vol" + i, mix: true, silent: true });
        paint();
      }
    });
    f.addEventListener("keydown", (e) => {
      const d = { ArrowUp: 0.03, ArrowDown: -0.03 }[e.key];
      if (d) {
        e.preventDefault();
        app.commit((p) => {
          p.mix.tracks[i].vol = Math.min(1, Math.max(0, p.mix.tracks[i].vol + d));
        }, { mix: true, silent: true });
        paint();
      }
    });
    return paint;
  });
  el2.addEventListener("click", (e) => {
    const sh = e.target.closest(".sh");
    if (sh) return app.openSheet("track", { ti: +sh.dataset.t });
    const b = e.target.closest(".ms button");
    if (!b) return;
    const i = +b.dataset.t, k = b.classList.contains("m") ? "mute" : "solo";
    app.commit((p) => {
      p.mix.tracks[i][k] = !p.mix.tracks[i][k];
    }, { mix: true });
  });
  const tm = strips.map((s) => $(".tmeter i", s)), mm = $(".mmeter i", el2);
  let raf = 0;
  const meters = () => {
    const lv = app.engine.levels();
    if (lv) {
      lv.tracks.forEach((v, i) => {
        tm[i].style.height = Math.min(100, Math.sqrt(v) * 160) + "%";
      });
      mm.style.height = Math.min(100, Math.sqrt(lv.master) * 140) + "%";
    }
    if (app.ui.tab === "mix") raf = requestAnimationFrame(meters);
  };
  function update() {
    masterKnobs.forEach((k) => k.paint());
    panKnobs.forEach((k) => k.paint());
    faders.forEach((f) => f());
    const mt = app.p.mix.tracks;
    strips.forEach((s, i) => {
      $(".m", s).classList.toggle("on", mt[i].mute);
      $(".s", s).classList.toggle("on", mt[i].solo);
    });
    cancelAnimationFrame(raf);
    if (app.ui.tab === "mix") raf = requestAnimationFrame(meters);
  }
  return { update };
}

// app/js/ui/song.js
var PCOL = ["#ff7a59", "#ffc44d", "#7fd36b", "#6cb8ff"];
function mountSong(el2) {
  el2.innerHTML = `
    <div class="scroll-y">
      <div class="sec-h" style="margin-top:4px"><h3>Playback</h3></div>
      <div class="seg mode"><button data-m="0">Loop one pattern</button><button data-m="1">Play the song</button></div>
      <div class="sec-h"><h3>Patterns</h3><span>Tap to edit</span></div>
      <div class="pcards">${PATTERN_NAMES.map((n, i) => `<button class="pcard" data-p="${i}"><div class="ph-row"><b>${n}</b><small></small></div><div class="thumb">${TRACKS.map((t) => `<i style="--c:${t.color}"></i>`.repeat(16)).join("")}</div></button>`).join("")}</div>
      <div class="pactions">
        <button class="key" data-a="edit">${icon("beat")}Edit</button><button class="key" data-a="copy">${icon("copy")}Copy</button>
        <button class="key" data-a="paste">${icon("paste")}Paste</button><button class="key danger" data-a="clear">${icon("trash")}Clear</button></div>
      <div class="sec-h"><h3>Song</h3><span class="slen"></span></div>
      <div class="arr"></div>
      <div class="adders">${PATTERN_NAMES.map((n, i) => `<button class="key" data-add="${i}">${icon("plus")}${n}</button>`).join("")}<button class="key danger" data-a="clearsong" aria-label="Clear song">${icon("trash")}</button></div>
      <p class="hint">Add patterns in the order you want them to play. Tap a block to remove it.</p>
      <div style="height:16px"></div>
      <button class="key primary wide" data-a="export">${icon("share")}Export beat</button>
    </div>`;
  const cards = $$(".pcard", el2), arr = $(".arr", el2), mode = $(".mode", el2);
  mode.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const on = b.dataset.m === "1";
    if (on && !app.p.song.length) return toast("Add a few patterns to the song first");
    app.commit((p) => {
      p.songMode = on;
    });
  });
  el2.addEventListener("click", (e) => {
    const card = e.target.closest(".pcard");
    if (card) return app.selectPattern(+card.dataset.p);
    const blk = e.target.closest(".blk");
    if (blk) {
      const i = +blk.dataset.i;
      app.commit((p) => {
        p.song.splice(i, 1);
        if (!p.song.length) p.songMode = false;
      });
      return;
    }
    const add = e.target.closest("[data-add]");
    if (add) {
      if (app.p.song.length >= 32) return toast("Songs can be up to 32 blocks");
      app.commit((p) => {
        p.song.push(+add.dataset.add);
      });
      return;
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    const pat2 = app.ui.pattern;
    switch (a.dataset.a) {
      case "edit":
        app.setTab("beat");
        break;
      case "copy":
        app.clip = cloneProject({ x: app.p.patterns[pat2] }).x;
        toast(`Copied pattern ${PATTERN_NAMES[pat2]}`);
        break;
      case "paste":
        if (!app.clip) return toast("Copy a pattern first");
        app.commit((p) => {
          p.patterns[pat2] = cloneProject({ x: app.clip }).x;
        });
        toast(`Pasted into ${PATTERN_NAMES[pat2]}`);
        break;
      case "clear":
        app.commit((p) => {
          p.patterns[pat2] = emptyPattern();
        });
        toast(`Cleared ${PATTERN_NAMES[pat2]}. Undo to bring it back.`);
        break;
      case "clearsong":
        app.commit((p) => {
          p.song = [];
          p.songMode = false;
        });
        break;
      case "export":
        app.openSheet("export");
        break;
    }
  });
  let lastBlk = null;
  function update() {
    const p = app.p;
    $$("button", mode).forEach((b) => b.classList.toggle("on", b.dataset.m === "1" === p.songMode));
    cards.forEach((c, i) => {
      c.classList.toggle("sel", i === app.ui.pattern);
      const cellsEl = $$(".thumb i", c), pat2 = p.patterns[i];
      let hits = 0;
      TRACKS.forEach((t, ti) => pat2[ti].forEach((s, si) => {
        cellsEl[ti * 16 + si].classList.toggle("on", !!s);
        if (s) hits++;
      }));
      $("small", c).textContent = hits ? `${hits} hits` : "Empty";
    });
    arr.innerHTML = p.song.length ? p.song.map((pi, i) => `<button class="blk" data-i="${i}" style="--bc:${PCOL[pi]}" aria-label="Block ${i + 1}, pattern ${PATTERN_NAMES[pi]}">${PATTERN_NAMES[pi]}</button>`).join("") : '<span class="empty">Your song is empty. Add patterns below.</span>';
    const secs = p.song.length * 16 * stepDuration(p.bpm);
    $(".slen", el2).textContent = p.song.length ? `${p.song.length} bars, ${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, "0")}` : "";
    lastBlk = null;
    markBlock();
  }
  function markBlock() {
    if (lastBlk) lastBlk.classList.remove("cur");
    lastBlk = null;
    if (!app.engine.playing || !app.p.songMode) return;
    const b = $$(".blk", arr)[app.ui.songPos];
    if (b) {
      b.classList.add("cur");
      lastBlk = b;
    }
  }
  return { update, onBar: markBlock };
}

// app/js/ui/sheets.js
var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
var standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
var led = (ti) => `<i class="led on" style="--c:${TRACKS[ti].color}"></i>`;
async function shareFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      return true;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return false;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4e3);
  return true;
}
var safeName = (s) => s.replace(/[\\/:*?"<>|]+/g, "").trim() || "Beat";
var ADJ = ["Midnight", "Neon", "Cold", "Golden", "Velvet", "Late", "Electric", "Hidden", "Silver", "Lunar", "Rapid", "Quiet", "Heavy", "Crystal", "Northern"];
var NOUN = ["Drift", "Run", "Summer", "Echo", "Signal", "Skyline", "Pulse", "Avenue", "Motion", "Tide", "Orbit", "Static", "Glow", "Circuit", "Season"];
var beatName = () => ADJ[Math.floor(Math.random() * ADJ.length)] + " " + NOUN[Math.floor(Math.random() * NOUN.length)];
var ROOTS = { trap: 5, drill: 1, phonk: 2, boombap: 7, lofi: 2, house: 9, studio: 0, organic: 7 };
function library(b) {
  let openId = null, mode = null, newMode = false, fresh = true;
  const draw = () => {
    const idx = storage.index();
    const tip = isIOS && !standalone() ? `<div class="callout">${icon("home")}<div><b>Install BiggieBeats.</b> Tap the Share button, then <b>Add to Home Screen</b>. It opens full screen and keeps your beats safe.</div></div>` : "";
    const android = app.installPrompt ? `<button class="key wide" data-a="install">${icon("home")}Install app</button>` : "";
    b.innerHTML = `${tip}${android}
      <div class="row2" style="margin-top:12px"><button class="key primary" data-a="new">${icon("plus")}New beat</button><button class="key" data-a="kit">${icon("file")}Import sounds</button></div>
      ${newMode ? `<div class="field"><div class="fl">Start with</div><div class="seg" data-fresh><button data-v="1" class="${fresh ? "on" : ""}">An idea</button><button data-v="0" class="${fresh ? "" : "on"}">Blank</button></div></div>
        <div class="field"><div class="fl">Pick a style</div><div class="kits">${kitCards(null)}</div></div>` : ""}
      <div class="blist">${idx.map((x) => item(x)).join("")}</div>
      <div class="divider"></div>
      <div class="row2"><button class="key" data-a="backup">${icon("save")}Back up</button><button class="key" data-a="restore">${icon("upload")}Restore</button></div>
      <p class="hint">Backups include every beat and your own sounds. Save one to Files now and then.</p>
      <p class="hint">Recorded sounds from the Versilian Community Sample Library, public domain (CC0).</p>`;
  };
  const item = (x) => {
    const cur = x.id === app.p.id;
    const thumb = [0, 1, 3, 6].map((ti) => Array.from({ length: 8 }, (_, s) => `<i class="${x.hits && x.hits[ti] && x.hits[ti][s * 2] ? "on" : ""}" style="--c:${TRACKS[ti].color}"></i>`).join("")).join("");
    let extra = "";
    if (openId === x.id && mode === "rename") extra = `<div class="field" style="margin:8px 0 2px"><input class="tinput" maxlength="40" value="${esc(x.name)}" aria-label="Beat name"><div class="row2" style="margin-top:8px"><button class="key primary" data-a="saveName" data-id="${x.id}">Save</button><button class="key" data-a="cancel">Cancel</button></div></div>`;
    else if (openId === x.id && mode === "delete") extra = `<p class="hint">Delete "${esc(x.name)}" for good?</p><div class="row2" style="margin-top:8px"><button class="key danger" data-a="del" data-id="${x.id}">${icon("trash")}Delete</button><button class="key" data-a="cancel">Keep it</button></div>`;
    else if (openId === x.id) extra = `<div class="bmore"><button class="key" data-a="rename" data-id="${x.id}">Rename</button><button class="key" data-a="dup" data-id="${x.id}">${icon("copy")}Copy</button><button class="key danger" data-a="askdel" data-id="${x.id}">${icon("trash")}</button></div>`;
    return `<div><div class="bitem${cur ? " cur" : ""}"><div class="mini8">${thumb}</div><button class="bt" data-a="open" data-id="${x.id}"><b>${esc(x.name)}${x.starter ? ' <span class="rectag starter">Starter</span>' : ""}</b><small>${KITS[x.kit] ? KITS[x.kit].name : ""}, ${x.bpm} BPM, ${NOTE_NAMES[x.root] || ""} ${SCALE_LABELS[x.scale] || ""}${x.starter ? "" : ", " + ago(x.updated)}</small></button><button class="tool" data-a="more" data-id="${x.id}" aria-label="More for ${esc(x.name)}">${icon("more")}</button></div>${extra}</div>`;
  };
  b.onclick = async (e) => {
    const f = e.target.closest("[data-fresh] button");
    if (f) {
      fresh = f.dataset.v === "1";
      return draw();
    }
    const kc = e.target.closest(".kitc");
    if (kc && newMode) {
      const kit = kc.dataset.kit;
      const p = newProject({ name: beatName(), kit, bpm: KITS[kit].bpm, root: ROOTS[kit], swing: kit === "lofi" ? 0.25 : kit === "boombap" ? 0.15 : 0 });
      if (fresh) p.patterns[0] = inspirePattern(kit);
      storage.save(p);
      app.loadProject(p);
      app.closeSheet();
      toast(fresh ? `New ${KITS[kit].name} beat with a starting idea` : `New ${KITS[kit].name} beat`);
      return;
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    const id = a.dataset.id;
    switch (a.dataset.a) {
      case "new":
        newMode = !newMode;
        draw();
        break;
      case "kit":
        pickFiles(true);
        break;
      case "install":
        app.installPrompt.prompt();
        app.installPrompt = null;
        draw();
        break;
      case "open": {
        if (id !== app.p.id) {
          const p = storage.load(id);
          if (p) app.loadProject(p);
        }
        app.closeSheet();
        break;
      }
      case "more":
        openId = openId === id ? null : id;
        mode = null;
        draw();
        break;
      case "rename":
        mode = "rename";
        draw();
        setTimeout(() => {
          const i = $(".tinput", b);
          i && (i.focus(), i.select());
        }, 50);
        break;
      case "saveName": {
        const name = ($(".tinput", b).value || "").trim().slice(0, 40) || "Untitled Beat";
        if (id === app.p.id) app.commit((p) => {
          p.name = name;
        });
        else {
          const p = storage.load(id);
          if (p) {
            p.name = name;
            delete p.starter;
            storage.save(p);
          }
        }
        openId = null;
        mode = null;
        draw();
        break;
      }
      case "dup": {
        const src = id === app.p.id ? app.p : storage.load(id);
        if (src) {
          const c = cloneProject(src);
          c.id = newProject().id;
          c.name = (src.name + " copy").slice(0, 40);
          c.updated = Date.now();
          delete c.starter;
          storage.save(c);
          toast("Made a copy");
        }
        openId = null;
        draw();
        break;
      }
      case "askdel":
        mode = "delete";
        draw();
        break;
      case "del": {
        storage.remove(id);
        if (id === app.p.id) {
          const next = storage.index()[0];
          app.loadProject(next ? storage.load(next.id) : newProject({ name: beatName() }));
        }
        openId = null;
        mode = null;
        draw();
        toast("Beat deleted");
        break;
      }
      case "cancel":
        openId = null;
        mode = null;
        draw();
        break;
      case "backup":
        backup();
        break;
      case "restore":
        restore(draw);
        break;
    }
  };
  draw();
  return { title: "Your beats" };
}
function kitCards(cur) {
  return Object.entries(KITS).map(([k, v]) => `<button class="kitc${k === cur ? " on" : ""}" data-kit="${k}"><b>${v.name}${v.recorded ? ' <span class="rectag">Recorded</span>' : ""}</b><small>${v.desc}</small></button>`).join("");
}
async function backup() {
  app.flushSave();
  const list = await sounds.list();
  const snd = [];
  for (const s of list) {
    const r = await sounds.get(s.id);
    if (r) snd.push({ id: r.id, name: r.name, seconds: r.seconds, created: r.created, b64: blobToB64(r.data) });
  }
  const data = JSON.stringify({ app: "BiggieBeats", v: 1, saved: Date.now(), projects: storage.all(), sounds: snd });
  const d = /* @__PURE__ */ new Date();
  const name = `BiggieBeats backup ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  if (await shareFile(new Blob([data], { type: "application/json" }), name)) storage.setPref("lastBackup", Date.now());
}
function restore(done) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = ".json,application/json";
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    try {
      const o = JSON.parse(await f.text());
      if (!o || !Array.isArray(o.projects)) throw new Error("bad");
      let n = 0;
      for (const raw of o.projects) {
        const p = parseProject(raw);
        if (p) {
          storage.save(p);
          n++;
        }
      }
      for (const s of o.sounds || []) {
        if (s && s.id && s.b64) await sounds.put({ id: s.id, name: s.name, seconds: s.seconds, created: s.created, data: b64ToBuf(s.b64) });
      }
      await app.refreshSounds();
      toast(`Restored ${n} beat${n === 1 ? "" : "s"}`);
      done && done();
    } catch {
      toast("That file isn't a BiggieBeats backup");
    }
  };
  inp.click();
}
function pickFiles(multi, ti) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac,.ogg";
  inp.multiple = !!multi;
  inp.onchange = async () => {
    const files = [...inp.files].slice(0, 8);
    if (!files.length) return;
    toast(files.length > 1 ? `Loading ${files.length} sounds...` : "Loading sound...");
    const placed = [];
    const used = /* @__PURE__ */ new Set();
    for (const f of files) {
      try {
        const rec = await makeSound(await f.arrayBuffer(), f.name);
        let t = multi ? guessTrack(f.name) : ti;
        if (multi && (t < 0 || used.has(t))) t = [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !used.has(i));
        if (t === void 0) continue;
        used.add(t);
        placed.push([t, rec]);
      } catch {
        toast(`Couldn't read ${f.name}`);
      }
    }
    if (!placed.length) return;
    await app.refreshSounds();
    app.commit((p) => {
      placed.forEach(([t, r]) => {
        p.mix.tracks[t].sound = r.id;
      });
    }, { assets: true });
    toast(placed.length === 1 ? `"${placed[0][1].name}" is on ${TRACKS[placed[0][0]].name}` : `Loaded ${placed.length} sounds onto your tracks`);
    if (app.sheetName === "track") app.openSheet("track", { ti: app.ui.track });
  };
  inp.click();
}
function groove(b) {
  b.innerHTML = `
    <div class="big-bpm"><button class="key sq" data-d="-1" aria-label="Slower">${icon("left")}</button><div><b class="bv"></b><small>BPM</small></div><button class="key sq" data-d="1" aria-label="Faster">${icon("right")}</button></div>
    <div class="slider bpms"></div>
    <button class="key wide" data-a="tap" style="margin-top:6px">${icon("tap")}Tap tempo</button>
    <div class="field"><div class="fl">Swing <output class="sw"></output></div><div class="slider sws"></div></div>
    <div class="field"><div class="fl">Key</div><div class="chips keyc">${NOTE_NAMES.map((n, i) => `<button data-r="${i}">${n}</button>`).join("")}</div></div>
    <div class="field"><div class="fl">Scale</div><div class="chips scc">${Object.entries(SCALE_LABELS).map(([k, v]) => `<button data-s="${k}">${v}</button>`).join("")}</div></div>
    <div class="field"><div class="fl">Kit</div><div class="kits kitg"></div></div>
    <div class="field"><div class="fl">Keys sound</div><div class="chips ksc">${Object.entries(KEY_SOUNDS).map(([k, v]) => `<button data-k="${k}">${v}</button>`).join("")}</div></div>`;
  const bv = $(".bv", b), sw = $(".sw", b);
  const setBpm = (v) => app.commit((p) => {
    p.bpm = clamp2(Math.round(v), 60, 200);
  }, { key: "bpm", mix: true });
  const bs = slider($(".bpms", b), { get: () => (app.p.bpm - 60) / 140, set: (v) => setBpm(60 + v * 140) });
  const ss = slider($(".sws", b), { get: () => app.p.swing * 2, set: (v) => app.commit((p) => {
    p.swing = Math.round(v * 50) / 100;
  }, { key: "swing" }) });
  const paint = () => {
    const p = app.p;
    bv.textContent = p.bpm;
    sw.textContent = Math.round(50 + p.swing * 50) + "%";
    bs.paint();
    ss.paint();
    $$(".keyc button", b).forEach((x) => x.classList.toggle("on", +x.dataset.r === p.root));
    $$(".scc button", b).forEach((x) => x.classList.toggle("on", x.dataset.s === p.scale));
    $$(".ksc button", b).forEach((x) => x.classList.toggle("on", x.dataset.k === p.keysSound));
    $(".kitg", b).innerHTML = kitCards(p.kit);
  };
  let taps = [], hold = 0;
  b.addEventListener("pointerdown", (e) => {
    const d = e.target.closest("[data-d]");
    if (!d) return;
    const step = +d.dataset.d;
    setBpm(app.p.bpm + step);
    paint();
    let rate = 380;
    const rep = () => {
      setBpm(app.p.bpm + step);
      paint();
      rate = Math.max(45, rate * 0.82);
      hold = setTimeout(rep, rate);
    };
    hold = setTimeout(rep, rate);
  });
  const stopHold = () => clearTimeout(hold);
  b.addEventListener("pointerup", stopHold);
  b.addEventListener("pointercancel", stopHold);
  b.addEventListener("pointerleave", stopHold);
  b.onclick = (e) => {
    const t = e.target;
    if (t.closest("[data-a=tap]")) {
      const now = performance.now();
      taps = taps.filter((x) => now - x < 2500);
      taps.push(now);
      if (taps.length >= 3) {
        const iv = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
        setBpm(6e4 / iv);
      }
      paint();
      return;
    }
    const r = t.closest("[data-r]");
    if (r) {
      app.commit((p) => {
        p.root = +r.dataset.r;
      });
      app.engine.trigger(7, { n: 0 });
      return paint();
    }
    const s = t.closest("[data-s]");
    if (s) {
      app.commit((p) => {
        p.scale = s.dataset.s;
      });
      return paint();
    }
    const k = t.closest("[data-kit]");
    if (k) {
      app.commit((p) => {
        p.kit = k.dataset.kit;
      }, { assets: true });
      paint();
      setTimeout(() => app.engine.trigger(0, {}), 250);
      return;
    }
    const ks = t.closest("[data-k]");
    if (ks) {
      app.commit((p) => {
        p.keysSound = ks.dataset.k;
      }, { assets: true });
      paint();
      setTimeout(() => app.engine.trigger(7, { n: 0, c: true }), 350);
    }
  };
  paint();
  return { title: "Tempo and key" };
}
function stepSheet(b, { t, s }) {
  const pat2 = app.ui.pattern, melodic = TRACKS[t].melodic;
  const st = () => app.p.patterns[pat2][t][s];
  const n = scaleSize(app.p.scale);
  const degs = [];
  for (let d = n; d >= -n; d--) degs.push(d);
  b.style.setProperty("--c", TRACKS[t].color);
  b.innerHTML = `
    <div class="field"><div class="fl">Velocity <output class="vo"></output></div><div class="slider vel"></div></div>
    <div class="field"><div class="fl">Roll</div><div class="seg rollseg">${[1, 2, 3, 4].map((r) => `<button data-r="${r}">${r === 1 ? "Off" : r + "x"}</button>`).join("")}</div></div>
    ${melodic ? `<div class="field"><div class="fl">Note <output class="no"></output></div><div class="notes">${degs.map((d) => `<button data-n="${d}" class="${d % n === 0 ? "root" : ""}">${noteLabel(t, d)}</button>`).join("")}</div></div>
      <div class="row2">${t === 6 ? `<button class="key" data-a="slide">${icon("slide")}Slide</button>` : `<button class="key" data-a="chord">${icon("chord")}Chord</button>`}<button class="key danger" data-a="rm">${icon("trash")}Remove</button></div>` : `<button class="key danger wide" data-a="rm">${icon("trash")}Remove step</button>`}`;
  const vs = slider($(".vel", b), { color: TRACKS[t].color, get: () => st() ? st().v : 0.8, set: (v) => {
    if (st()) app.commit((p) => {
      p.patterns[pat2][t][s].v = Math.max(0.05, Math.round(v * 100) / 100);
    }, { key: "vel" });
    paint();
  }, onEnd: () => app.engine.trigger(t, st() || {}) });
  const paint = () => {
    const x = st();
    if (!x) return app.closeSheet();
    $(".vo", b).textContent = Math.round(x.v * 100) + "%";
    vs.paint();
    $$(".rollseg button", b).forEach((e) => e.classList.toggle("on", +e.dataset.r === x.r));
    if (melodic) {
      $$(".notes button", b).forEach((e) => e.classList.toggle("on", +e.dataset.n === x.n));
      $(".no", b).textContent = noteLabel(t, x.n);
      const tg = $("[data-a=slide], [data-a=chord]", b);
      tg.classList.toggle("on", t === 6 ? x.s : x.c);
      tg.lastChild.textContent = t === 6 ? x.s ? "Slide on" : "Slide" : x.c ? "Chord on" : "Chord";
    }
  };
  b.onclick = (e) => {
    const r = e.target.closest("[data-r]");
    if (r) {
      app.commit((p) => {
        p.patterns[pat2][t][s].r = +r.dataset.r;
      });
      return paint();
    }
    const nb = e.target.closest("[data-n]");
    if (nb) {
      const v = +nb.dataset.n;
      app.commit((p) => {
        p.patterns[pat2][t][s].n = v;
      });
      app.ui.lastNote[t] = v;
      app.engine.trigger(t, { ...st() });
      return paint();
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    if (a.dataset.a === "rm") {
      app.commit((p) => {
        p.patterns[pat2][t][s] = null;
      });
      return app.closeSheet();
    }
    if (a.dataset.a === "slide") app.commit((p) => {
      p.patterns[pat2][t][s].s = !p.patterns[pat2][t][s].s;
    });
    if (a.dataset.a === "chord") {
      app.commit((p) => {
        p.patterns[pat2][t][s].c = !p.patterns[pat2][t][s].c;
      });
      app.engine.trigger(t, { ...st() });
    }
    paint();
  };
  paint();
  return { title: `${led(t)}${TRACKS[t].name}, step ${s + 1}` };
}
function track(b, { ti }) {
  let view = "main", recCtl = null;
  const mt = () => app.p.mix.tracks[ti];
  const color = TRACKS[ti].color;
  b.style.setProperty("--c", color);
  const draw = async () => {
    if (view === "rec") {
      recCtl = recorder(b, ti, () => {
        view = "main";
        recCtl = null;
        draw();
      });
      return;
    }
    const list = view === "mine" ? await sounds.list() : [];
    b.onclick = onTrackClick;
    b.innerHTML = `
      <div class="srow on"><span class="bt">${esc(voiceName(ti))}</span><small>${mt().sound ? "Your sound" : "Kit sound"}</small></div>
      <div class="row3" style="margin-top:8px"><button class="key" data-a="rec">${icon("mic")}Record</button><button class="key" data-a="import">${icon("file")}Import</button><button class="key${view === "mine" ? " on" : ""}" data-a="mine">My sounds</button></div>
      ${view === "mine" ? `<div class="blist">${list.length ? list.map((s) => `<div class="srow${mt().sound === s.id ? " on" : ""}"><button class="bt" data-use="${s.id}">${esc(s.name)}</button><small>${s.seconds.toFixed(1)} s</small><button class="tool" data-delsnd="${s.id}" aria-label="Delete ${esc(s.name)}">${icon("trash")}</button></div>`).join("") : '<p class="hint">No sounds yet. Record one or import from Files.</p>'}</div>` : ""}
      ${mt().sound ? `<button class="key wide" data-a="kitsound" style="margin-top:8px">Go back to the kit sound</button>` : ""}
      <div class="divider"></div>
      <div class="knobs4"><div data-k="tune"></div><div data-k="decay"></div><div data-k="cutoff"></div><div data-k="send"></div></div>
      <div class="knobs4"><div data-k="dly"></div><div data-k="pan"></div><div data-k="vol"></div><div></div></div>
      <div class="divider"></div>
      <div class="fl" style="font-size:14px;font-weight:600;color:var(--ink2);margin-bottom:8px">Pattern ${PATTERN_NAMES[app.ui.pattern]} tools</div>
      <div class="row3"><button class="key" data-fill="4">Every beat</button><button class="key" data-fill="2">Eighths</button><button class="key" data-fill="1">Sixteenths</button></div>
      <div class="row3" style="margin-top:8px"><button class="key" data-a="nl">${icon("left")}Nudge</button><button class="key" data-a="nr">Nudge${icon("right")}</button><button class="key" data-a="insp">${icon("wand")}Idea</button></div>
      <button class="key danger wide" data-a="clear" style="margin-top:8px">${icon("trash")}Clear this track</button>`;
    const K2 = {
      tune: ["Tune", (v) => mt().tune = Math.round(v * 24 - 12), () => (mt().tune + 12) / 24, (v) => {
        const x = Math.round(v * 24 - 12);
        return (x > 0 ? "+" : "") + x;
      }, 0.5],
      decay: ["Length", (v) => mt().decay = 0.2 + v * 1.8, () => (mt().decay - 0.2) / 1.8, (v) => Math.round((0.2 + v * 1.8) * 100) + "%", 0.4444],
      cutoff: ["Filter", (v) => mt().cutoff = v, () => mt().cutoff, (v) => v > 0.98 ? "Open" : Math.round(v * 100), 1],
      send: ["Reverb", (v) => mt().send = v, () => mt().send, void 0, null],
      dly: ["Delay", (v) => mt().dly = v, () => mt().dly, void 0, null],
      pan: ["Pan", (v) => mt().pan = Math.abs(v - 0.5) < 0.02 ? 0 : v * 2 - 1, () => (mt().pan + 1) / 2, (v) => {
        const x = Math.round((v * 2 - 1) * 50);
        return x === 0 ? "C" : x < 0 ? "L" + -x : "R" + x;
      }, 0.5],
      vol: ["Volume", (v) => mt().vol = v, () => mt().vol, void 0, null]
    };
    Object.entries(K2).forEach(([k, [label, setter, get2, fmt, reset]]) => knob($(`[data-k=${k}]`, b), {
      label,
      get: get2,
      fmt,
      reset,
      color,
      set: (v) => app.commit(() => setter(v), { key: "tk" + k + ti, mix: true, silent: true }),
      onEnd: () => {
        if (k === "tune" || k === "decay") {
          app.render();
          if (!app.engine.playing) app.engine.trigger(ti, { n: app.ui.lastNote[ti] });
        }
      }
    }));
  };
  const onTrackClick = async (e) => {
    const use = e.target.closest("[data-use]");
    if (use) {
      app.commit((p) => {
        p.mix.tracks[ti].sound = use.dataset.use;
      }, { assets: true });
      setTimeout(() => app.engine.trigger(ti, { n: 0 }), 200);
      return draw();
    }
    const ds = e.target.closest("[data-delsnd]");
    if (ds) {
      if (ds.dataset.confirm) {
        await sounds.remove(ds.dataset.delsnd);
        await app.refreshSounds();
        if (mt().sound === ds.dataset.delsnd) app.commit((p) => {
          p.mix.tracks[ti].sound = null;
        }, { assets: true });
        toast("Sound deleted");
        return draw();
      }
      ds.dataset.confirm = "1";
      ds.style.color = "#ff8a80";
      toast("Tap the trash again to delete");
      return;
    }
    const fill = e.target.closest("[data-fill]");
    const pat2 = app.ui.pattern;
    if (fill) {
      const k = +fill.dataset.fill;
      app.commit((p) => {
        p.patterns[pat2][ti] = p.patterns[pat2][ti].map((x, i) => i % k === 0 ? x || newStep({ n: app.ui.lastNote[ti] }) : null);
      });
      return toast("Filled");
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    switch (a.dataset.a) {
      case "rec":
        view = "rec";
        draw();
        break;
      case "import":
        pickFiles(false, ti);
        break;
      case "mine":
        view = view === "mine" ? "main" : "mine";
        draw();
        break;
      case "kitsound":
        app.commit((p) => {
          p.mix.tracks[ti].sound = null;
        }, { assets: true });
        draw();
        break;
      case "nl":
        app.commit((p) => {
          const r = p.patterns[pat2][ti];
          r.push(r.shift());
        });
        break;
      case "nr":
        app.commit((p) => {
          const r = p.patterns[pat2][ti];
          r.unshift(r.pop());
        });
        break;
      case "insp":
        app.commit((p) => {
          p.patterns[pat2][ti] = inspireTrack(p.kit, ti, p.patterns[pat2]);
        });
        toast(`New ${TRACKS[ti].name} idea`);
        break;
      case "clear":
        app.commit((p) => {
          p.patterns[pat2][ti] = Array(16).fill(null);
        });
        toast("Cleared. Undo to bring it back.");
        break;
    }
  };
  draw();
  return { title: `${led(ti)}${TRACKS[ti].name} sound`, onClose: () => recCtl && recCtl.cleanup() };
}
function recorder(b, ti, back) {
  b.innerHTML = `
    <div class="callout">${icon("mic")}<div>Record anything: a beatbox kick, a clap, a word, your voice. Up to 6 seconds. Silence at the start and end is trimmed for you.</div></div>
    <button class="recbtn" aria-label="Start recording"><i></i></button>
    <p class="hint rt" style="text-align:center">Tap to record</p>
    <div class="reclvl"><i></i></div>
    <div class="after hidden"><div class="field"><input class="tinput" maxlength="32" value="My ${TRACKS[ti].name.toLowerCase()}" aria-label="Sound name"></div>
      <div class="row2"><button class="key primary" data-a="keep">${icon("check")}Use it</button><button class="key" data-a="again">Try again</button></div></div>
    <button class="key wide" data-a="back" style="margin-top:12px">${icon("left")}Back</button>`;
  const btn = $(".recbtn", b), rt = $(".rt", b), lvl = $(".reclvl i", b), after = $(".after", b);
  let mr = null, stream = null, chunks = [], timer = 0, raf = 0, blob = null, t0 = 0;
  const cleanup = () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  };
  const stop = () => {
    if (mr && mr.state === "recording") mr.stop();
    btn.classList.remove("on");
  };
  btn.onclick = async () => {
    if (mr && mr.state === "recording") return stop();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      rt.textContent = "Microphone access is blocked. You can allow it in your phone's Settings.";
      return;
    }
    app.engine.unlock();
    const ctx = app.engine.ctx, src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    const buf = new Float32Array(512);
    const meter = () => {
      an.getFloatTimeDomainData(buf);
      let m = 0;
      for (const v of buf) m = Math.max(m, Math.abs(v));
      lvl.style.width = Math.min(100, m * 140) + "%";
      rt.textContent = `Recording ${((performance.now() - t0) / 1e3).toFixed(1)} s. Tap to stop.`;
      raf = requestAnimationFrame(meter);
    };
    chunks = [];
    mr = new MediaRecorder(stream);
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      cleanup();
      blob = new Blob(chunks, { type: mr.mimeType || "audio/mp4" });
      rt.textContent = "Got it. Tap play on the pad to hear it.";
      lvl.style.width = "0";
      after.classList.remove("hidden");
      preview();
    };
    mr.start();
    t0 = performance.now();
    btn.classList.add("on");
    after.classList.add("hidden");
    meter();
    timer = setTimeout(stop, 6e3);
  };
  const preview = async () => {
    try {
      app.engine.previewBuffer(await decode(await blob.arrayBuffer(), app.engine.ctx.sampleRate));
    } catch {
    }
  };
  b.onclick = async (e) => {
    const a = e.target.closest("[data-a]");
    if (!a) return;
    if (a.dataset.a === "back") {
      cleanup();
      return back();
    }
    if (a.dataset.a === "again") {
      after.classList.add("hidden");
      rt.textContent = "Tap to record";
      return;
    }
    if (a.dataset.a === "keep" && blob) {
      try {
        const rec = await makeSound(await blob.arrayBuffer(), $(".tinput", b).value.trim() || "My sound");
        await app.refreshSounds();
        app.commit((p) => {
          p.mix.tracks[ti].sound = rec.id;
        }, { assets: true });
        toast(`"${rec.name}" is on ${TRACKS[ti].name}`);
        back();
      } catch {
        toast("Couldn't use that recording. Try again.");
      }
    }
  };
  return { cleanup };
}
function exportSheet(b) {
  const p = app.p;
  let len = p.song.length ? "song" : "x4", result = null, audio = null;
  const draw = () => {
    const plan = exportPlan(app.p, { length: len, pattern: app.ui.pattern });
    const secs = plan.seconds;
    b.innerHTML = `
      <div class="field"><div class="fl">Length</div><div class="seg lens"><button data-l="x4">4 bars</button><button data-l="x8">8 bars</button><button data-l="song" ${p.song.length ? "" : 'disabled style="opacity:.35"'}>Full song</button></div></div>
      <p class="hint">${len === "song" ? `The whole song, ${p.song.length} bars` : `Pattern ${PATTERN_NAMES[app.ui.pattern]} looped`}. About ${Math.ceil(secs)} seconds, studio-quality WAV.</p>
      ${result ? `<div class="wave"><canvas></canvas></div>
        <div class="row2" style="margin-top:12px"><button class="key" data-a="prev">${icon("play")}<span>Preview</span></button><button class="key primary" data-a="save">${icon("share")}Save to phone</button></div>
        <p class="hint">${isIOS ? "On iPhone, choose <b>Save to Files</b> to keep it, or AirDrop it to a computer." : "Your beat downloads as a WAV file."}</p>` : `<div class="prog"><i></i></div><button class="key primary wide" data-a="render">${icon("save")}Bounce beat</button>`}`;
    $$(".lens button", b).forEach((x) => x.classList.toggle("on", x.dataset.l === len));
    if (result) drawWave($(".wave canvas", b), result.peaks);
  };
  b.onclick = async (e) => {
    const l = e.target.closest("[data-l]");
    if (l && !l.disabled) {
      len = l.dataset.l;
      result = null;
      stopAudio();
      return draw();
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    if (a.dataset.a === "render") {
      a.disabled = true;
      a.lastChild.textContent = "Bouncing...";
      const bar = $(".prog i", b);
      bar.parentNode.classList.add("on");
      try {
        result = await app.engine.exportWav(cloneProject(app.p), { length: len, pattern: app.ui.pattern }, (f) => {
          bar.style.width = f * 100 + "%";
        });
        bar.style.width = "100%";
        setTimeout(draw, 200);
      } catch {
        toast("Something went wrong bouncing the beat. Try again.");
        a.disabled = false;
        a.lastChild.textContent = "Bounce beat";
        bar.parentNode.classList.remove("on");
        bar.style.width = "0";
      }
    }
    if (a.dataset.a === "prev") {
      if (audio && !audio.paused) {
        stopAudio();
        a.querySelector("span").textContent = "Preview";
        return;
      }
      if (app.engine.playing) app.togglePlay();
      audio = new Audio(URL.createObjectURL(result.blob));
      audio.play();
      a.querySelector("span").textContent = "Stop";
      audio.onended = () => {
        a.querySelector("span").textContent = "Preview";
      };
    }
    if (a.dataset.a === "save") shareFile(result.blob, `${safeName(app.p.name)} (${app.p.bpm} BPM).wav`);
  };
  const stopAudio = () => {
    if (audio) {
      audio.pause();
      URL.revokeObjectURL(audio.src);
      audio = null;
    }
  };
  draw();
  return { title: "Export beat", onClose: stopAudio };
}
function drawWave(cv, peaks2) {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr;
  cv.height = h * dpr;
  const g = cv.getContext("2d");
  g.scale(dpr, dpr);
  const grad = g.createLinearGradient(0, 0, w, 0);
  ["#ff5a3c", "#ffad1f", "#93e04e", "#2fd6b5", "#45b8ff", "#9a7bff", "#ff62b6"].forEach((c, i, a) => grad.addColorStop(i / (a.length - 1), c));
  g.fillStyle = grad;
  const bw = w / peaks2.length;
  peaks2.forEach((pk, i) => {
    const bh = Math.max(2, pk * (h - 16));
    g.fillRect(i * bw + 0.5, (h - bh) / 2, Math.max(1, bw - 1.5), bh);
  });
}
function welcome(b) {
  b.innerHTML = `
    <div class="blist" style="margin-top:4px">
      <div class="srow" style="padding:14px">${icon("beat")}<span class="bt" style="white-space:normal">Tap a pad to add a hit. Drag across pads to paint. Hold a pad for rolls, notes and slides.</span></div>
      <div class="srow" style="padding:14px">${icon("wand")}<span class="bt" style="white-space:normal">Stuck? Tap <b>Inspire</b> for a fresh beat in your style. Undo brings the old one back.</span></div>
      <div class="srow tip-rotate" style="padding:14px">${icon("pads")}<span class="bt" style="white-space:normal">Turn your phone sideways to see every track at once.</span></div>
      <div class="srow" style="padding:14px">${icon("share")}<span class="bt" style="white-space:normal">When it slaps, tap <b>Export</b> to save it to your phone.</span></div>
    </div>
    ${isIOS && !standalone() ? `<div class="callout" style="margin-top:12px">${icon("home")}<div><b>Install it.</b> Tap Share, then <b>Add to Home Screen</b> so it opens full screen and your beats stay safe.</div></div>` : ""}
    <button class="key primary wide sticky" data-a="go" style="margin-top:16px">Let's make something</button>`;
  b.onclick = (e) => {
    if (e.target.closest("[data-a=go]")) app.closeSheet();
  };
  return { title: "Welcome to the studio" };
}
var SHEETS = { library, groove, step: stepSheet, track, export: exportSheet, welcome };

// app/js/app.js
var history = createHistory(120);
var saveT = 0;
var warnedFull = false;
var soundNames = /* @__PURE__ */ new Map();
function firstRun() {
  const ids = DEMOS.map((d) => {
    const p = cloneProject(d);
    p.id = "demo-" + d.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    p.starter = true;
    p.updated = Date.now() - Math.floor(Math.random() * 1e3);
    storage.save(p);
    return p;
  });
  return ids[0];
}
function initialProject() {
  const cur = storage.current();
  if (cur) {
    const p = storage.load(cur);
    if (p) return p;
  }
  const idx = storage.index();
  if (idx.length) {
    const p = storage.load(idx[0].id);
    if (p) return p;
  }
  return firstRun();
}
app.p = initialProject();
app.ui.tab = storage.pref("tab", "beat");
app.soundName = (id) => soundNames.get(id) || "Your sound";
app.refreshSounds = async () => {
  (await sounds.list()).forEach((s) => soundNames.set(s.id, s.name));
};
app.engine = createEngine({ getProject: () => app.p, getPlayPattern: () => app.ui.pattern });
app.engine.onRepeatHit = (ti, pat2, step, s) => {
  if (app.ui.rec) app.commit((p) => {
    p.patterns[pat2][ti][step] = { v: 0.85, r: 1, n: s.n || 0, s: false, c: false };
  }, { key: "rec" });
};
function scheduleSave() {
  clearTimeout(saveT);
  saveT = setTimeout(flushSave, 400);
}
function flushSave() {
  clearTimeout(saveT);
  if (!storage.save(app.p) && !warnedFull) {
    warnedFull = true;
    toast("Couldn't save. Your phone's browser storage may be full.");
  }
}
app.flushSave = flushSave;
app.commit = (fn, o = {}) => {
  history.push(JSON.stringify(app.p), o.key);
  fn(app.p);
  delete app.p.starter;
  app.p.updated = Date.now();
  if (o.mix) app.engine.applyMix();
  if (o.assets) app.engine.prepare();
  scheduleSave();
  if (o.silent) paintHeader();
  else app.render();
};
function restoreSnap(snap) {
  if (!snap) return;
  const p = parseProject(snap);
  if (!p) return;
  app.p = p;
  app.engine.applyMix();
  app.engine.prepare();
  scheduleSave();
  app.render();
  if (app.sheetName && app.sheetName !== "library") closeSheet();
}
var undo = () => {
  if (history.canUndo()) {
    restoreSnap(history.undo(JSON.stringify(app.p)));
    toast("Undone");
  }
};
var redo = () => {
  if (history.canRedo()) {
    restoreSnap(history.redo(JSON.stringify(app.p)));
    toast("Redone");
  }
};
app.loadProject = (p) => {
  flushSave();
  if (app.engine.playing) app.engine.stop();
  app.p = p;
  history.clear();
  storage.setCurrent(p.id);
  app.ui.pattern = 0;
  app.ui.playPat = 0;
  app.ui.track = 0;
  app.engine.applyMix();
  app.engine.prepare();
  storage.save(p);
  app.render();
};
app.togglePlay = () => {
  if (app.engine.playing) app.engine.stop();
  else {
    app.ui.playPat = app.p.songMode && app.p.song.length ? app.p.song[0] : app.ui.pattern;
    app.ui.songPos = 0;
    app.engine.play();
  }
  app.render();
};
app.toggleRec = () => {
  app.ui.rec = !app.ui.rec;
  if (app.ui.rec) {
    if (app.ui.tab !== "pads") {
      if (app.ui.padMode === "fx") app.ui.padMode = "drums";
      app.setTab("pads");
    }
    if (!app.engine.playing) app.togglePlay();
    toast("Recording. Play the pads in time.");
  }
  app.render();
};
app.selectPattern = (i) => {
  app.ui.pattern = i;
  if (!app.engine.playing) app.ui.playPat = i;
  app.render();
};
app.engine.onStep((e) => {
  if (e.stopped) {
    app.render();
    return;
  }
  if (e.step === 0 || e.pat !== app.ui.playPat) {
    const changed = e.pat !== app.ui.playPat || e.songPos !== app.ui.songPos;
    app.ui.playPat = e.pat;
    app.ui.songPos = e.songPos;
    if (changed) {
      paintHeader();
      views.beat.update();
      views.song.onBar();
    }
  }
  if (app.ui.tab === "beat") views.beat.onStep(e);
});
var el = {
  name: $("#beatName span"),
  undo: $("#undo"),
  redo: $("#redo"),
  play: $("#play"),
  rec: $("#rec"),
  bpm: $("#bpmv"),
  meta1: $("#meta1"),
  meta2: $("#meta2")
};
function paintHeader() {
  const p = app.p;
  el.name.textContent = p.name;
  el.undo.disabled = !history.canUndo();
  el.redo.disabled = !history.canRedo();
  const playing = app.engine.playing;
  el.play.classList.toggle("on", playing);
  el.play.innerHTML = icon(playing ? "stop" : "play");
  el.play.setAttribute("aria-label", playing ? "Stop" : "Play");
  el.rec.classList.toggle("on", app.ui.rec);
  el.bpm.textContent = p.bpm;
  el.meta1.textContent = KITS[p.kit].name + (p.songMode ? ", song" : "");
  el.meta2.textContent = `${NOTE_NAMES[p.root]} ${SCALE_LABELS[p.scale] || ""}` + (p.swing > 0.01 ? `, swing ${Math.round(50 + p.swing * 50)}%` : "");
}
var views = {
  beat: mountBeat($("#v-beat")),
  pads: mountPads($("#v-pads")),
  mix: mountMix($("#v-mix")),
  song: mountSong($("#v-song"))
};
app.views = views;
globalThis.BiggieBeats = app;
app.render = () => {
  paintHeader();
  $$(".tab").forEach((t) => t.classList.toggle("on", t.dataset.tab === app.ui.tab));
  $$(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + app.ui.tab));
  views[app.ui.tab].update();
};
app.setTab = (t) => {
  app.ui.tab = t;
  storage.setPref("tab", t);
  app.render();
};
var sheet = $("#sheet");
var scrim = $("#scrim");
var sbody = $("#sheetBody");
var stitle = $("#sheetTitle");
var sheetCtl = null;
app.openSheet = (name, arg) => {
  if (sheetCtl && sheetCtl.onClose) sheetCtl.onClose();
  sbody.innerHTML = "";
  sbody.onclick = null;
  sbody.removeAttribute("style");
  sbody.scrollTop = 0;
  app.sheetName = name;
  sheetCtl = SHEETS[name](sbody, arg) || {};
  stitle.innerHTML = sheetCtl.title || "";
  sheet.classList.add("on");
  scrim.classList.add("on");
};
function closeSheet() {
  if (sheetCtl && sheetCtl.onClose) sheetCtl.onClose();
  sheetCtl = null;
  app.sheetName = null;
  sheet.classList.remove("on");
  scrim.classList.remove("on");
  app.render();
}
app.closeSheet = closeSheet;
scrim.addEventListener("click", closeSheet);
$("#sheetClose").addEventListener("click", closeSheet);
(() => {
  let y0 = null;
  const h = $(".sheet-h"), grab = $(".grab");
  [h, grab].forEach((n) => n.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    y0 = e.clientY;
    n.setPointerCapture(e.pointerId);
  }));
  [h, grab].forEach((n) => n.addEventListener("pointermove", (e) => {
    if (y0 == null) return;
    const d = Math.max(0, e.clientY - y0);
    sheet.style.transition = "none";
    sheet.style.transform = `translateY(${d}px)`;
  }));
  const end = (e) => {
    if (y0 == null) return;
    const d = e.clientY - y0;
    y0 = null;
    sheet.style.transition = "";
    sheet.style.transform = "";
    if (d > 90) closeSheet();
  };
  [h, grab].forEach((n) => {
    n.addEventListener("pointerup", end);
    n.addEventListener("pointercancel", end);
  });
})();
$(".mark-slot").outerHTML = MARK;
$("#beatName").addEventListener("click", () => app.openSheet("library"));
$("#tempo").addEventListener("click", () => app.openSheet("groove"));
$("#exportBtn").addEventListener("click", () => app.openSheet("export"));
el.undo.addEventListener("click", undo);
el.redo.addEventListener("click", redo);
el.play.addEventListener("click", () => app.togglePlay());
el.rec.addEventListener("click", () => app.toggleRec());
$$(".tab").forEach((t) => t.addEventListener("click", () => app.setTab(t.dataset.tab)));
document.addEventListener("pointerdown", () => {
  if (app.engine.ctx && app.engine.ctx.state !== "running") app.engine.unlock();
}, { capture: true });
document.addEventListener("keydown", (e) => {
  if (e.target.closest && e.target.closest("input, textarea")) return;
  const mod = e.metaKey || e.ctrlKey;
  if (e.code === "Space") {
    e.preventDefault();
    app.togglePlay();
  } else if (mod && e.key.toLowerCase() === "z") {
    e.preventDefault();
    e.shiftKey ? redo() : undo();
  } else if (e.key === "Escape" && app.sheetName) closeSheet();
  else if (!mod && /^[1-8]$/.test(e.key)) {
    app.ui.track = +e.key - 1;
    app.render();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    flushSave();
    if (app.engine.playing) app.togglePlay();
  }
});
window.addEventListener("pagehide", flushSave);
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  app.installPrompt = e;
});
(() => {
  const cv = $("#viz"), g = cv.getContext("2d");
  const data = new Uint8Array(1024);
  const cols = TRACKS.map((t) => t.color);
  const frame = () => {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const bus = app.engine.bus;
    if (bus && app.engine.playing) {
      bus.analyser.getByteFrequencyData(data);
      const n = 40, bw = w / n;
      for (let i = 0; i < n; i++) {
        const lo = Math.floor(Math.pow(i / n, 2) * 400) + 1, hi = Math.floor(Math.pow((i + 1) / n, 2) * 400) + 2;
        let m = 0;
        for (let k = lo; k < hi; k++) m = Math.max(m, data[k]);
        const bh = Math.pow(m / 255, 1.6) * h * 0.85;
        g.fillStyle = cols[Math.floor(i / n * cols.length)];
        g.fillRect(i * bw + 1, h - bh, bw - 2, bh);
      }
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
app.refreshSounds().then(() => app.render());
app.render();
$("#enter").addEventListener("click", () => {
  app.engine.unlock();
  $("#splash").classList.add("off");
  $("#app").classList.add("on");
  if (!storage.pref("welcomed", false)) {
    storage.setPref("welcomed", true);
    setTimeout(() => app.openSheet("welcome"), 450);
  }
});
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {
});
