// BiggieBeats, bundled from the app/js source modules by tools/package.py.
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// app/js/theory.js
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
var SCALES, SCALE_LABELS, NOTE_NAMES, scaleOf;
var init_theory = __esm({
  "app/js/theory.js"() {
    SCALES = {
      minor: [0, 2, 3, 5, 7, 8, 10],
      major: [0, 2, 4, 5, 7, 9, 11],
      minorPent: [0, 3, 5, 7, 10],
      majorPent: [0, 2, 4, 7, 9],
      harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
      dorian: [0, 2, 3, 5, 7, 9, 10],
      phrygian: [0, 1, 3, 5, 7, 8, 10]
    };
    SCALE_LABELS = {
      minor: "Minor",
      major: "Major",
      minorPent: "Minor Pent",
      majorPent: "Major Pent",
      harmonicMinor: "Harmonic",
      dorian: "Dorian",
      phrygian: "Phrygian"
    };
    NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    scaleOf = (name) => SCALES[name] || SCALES.minor;
  }
});

// app/js/audio/pitch.js
function mono(channels) {
  if (channels.length === 1) return channels[0];
  const n = channels[0].length, out = new Float32Array(n);
  for (const c of channels) for (let i = 0; i < n; i++) out[i] += c[i] / channels.length;
  return out;
}
function decimate(x, f) {
  const n = Math.floor(x.length / f), out = new Float32Array(n);
  let a = 0, b = 0;
  const k = Math.exp(-2 * Math.PI * (0.45 / f));
  for (let i = 0, j = 0; i < x.length && j < n; i++) {
    a = a * k + x[i] * (1 - k);
    b = b * k + a * (1 - k);
    if (i % f === f - 1) out[j++] = b;
  }
  return out;
}
async function yinTrack(x, sr, { hopSec = 0.01, fmin = 70, fmax = 1e3, thresh = 0.15, gate = 8e-3, onProgress } = {}) {
  const f = sr >= 32e3 ? Math.round(sr / 16e3) : 1;
  const y = f > 1 ? decimate(x, f) : x, r = sr / f;
  const H = Math.max(1, Math.round(hopSec * r)), tauMin = Math.floor(r / fmax), tauMax = Math.ceil(r / fmin);
  const W = Math.round(0.02 * r) + tauMax > y.length ? Math.max(32, y.length - tauMax - 1) : Math.round(0.02 * r);
  const frames = Math.max(0, Math.floor((y.length - W - tauMax) / H));
  const f0 = new Float32Array(frames), conf = new Float32Array(frames), rms = new Float32Array(frames);
  const d = new Float32Array(tauMax + 1);
  let t0 = performance.now();
  for (let k = 0; k < frames; k++) {
    const o = k * H;
    let e = 0;
    for (let j = 0; j < W; j++) e += y[o + j] * y[o + j];
    rms[k] = Math.sqrt(e / W);
    if (rms[k] < gate) continue;
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let j = 0; j < W; j++) {
        const v = y[o + j] - y[o + j + tau];
        s += v * v;
      }
      d[tau] = s;
    }
    let run2 = 0, best = -1, bestV = 1;
    d[0] = 1;
    for (let tau = 1; tau <= tauMax; tau++) {
      run2 += d[tau];
      d[tau] = run2 ? d[tau] * tau / run2 : 1;
    }
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (d[tau] < thresh) {
        while (tau + 1 <= tauMax && d[tau + 1] < d[tau]) tau++;
        best = tau;
        bestV = d[tau];
        break;
      }
      if (d[tau] < bestV) {
        bestV = d[tau];
        best = tau;
      }
    }
    if (best < 0 || bestV > 0.35) continue;
    let tb = best;
    if (best > 1 && best < tauMax) {
      const a = d[best - 1], b = d[best], c = d[best + 1], den = a - 2 * b + c;
      if (den) tb = best + (a - c) / (2 * den);
    }
    f0[k] = r / tb;
    conf[k] = 1 - bestV;
    if (onProgress && performance.now() - t0 > 30) {
      onProgress(k / frames);
      await new Promise((res) => setTimeout(res, 0));
      t0 = performance.now();
    }
  }
  return { hop: H / r, f0, conf, rms };
}
var hzToMidi;
var init_pitch = __esm({
  "app/js/audio/pitch.js"() {
    hzToMidi = (f) => 69 + 12 * Math.log2(f / 440);
  }
});

// app/js/audio/dsp.js
var dsp_exports = {};
__export(dsp_exports, {
  denoise: () => denoise,
  fft: () => fft,
  nearestNote: () => nearestNote,
  normalize: () => normalize,
  onCleanup: () => onCleanup,
  processVocal: () => processVocal,
  scaleNotes: () => scaleNotes,
  stretch: () => stretch,
  tune: () => tune
});
function pacer(onProgress, from = 0, span = 1, slice = 24) {
  let t = now();
  return async (frac) => {
    if (now() - t < slice) return;
    if (onProgress) onProgress(from + span * Math.min(1, frac));
    await yieldNow();
    t = now();
  };
}
function fftTable(n) {
  if (tables.has(n)) return tables.get(n);
  const bits = Math.round(Math.log2(n)), rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= (i >> b & 1) << bits - 1 - b;
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos(2 * Math.PI * i / n);
    sin[i] = Math.sin(2 * Math.PI * i / n);
  }
  const t = { rev, cos, sin };
  tables.set(n, t);
  return t;
}
function fft(re, im, inverse = false) {
  const n = re.length, { rev, cos, sin } = fftTable(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  const sg = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0, k = 0; j < half; j++, k += step) {
        const wr = cos[k], wi = sg * sin[k];
        const a = i + j, b = a + half;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) {
    re[i] /= n;
    im[i] /= n;
  }
}
async function denoise(channels, sr, amount, { onProgress } = {}) {
  if (!(amount > 1e-3) || !channels.length || channels[0].length < 4096) return channels;
  const N = sr > 32e3 ? 2048 : 1024, H = N / 4, bins = N / 2 + 1;
  const len = channels[0].length, frames = Math.ceil((len + N) / H);
  const win = hann(N), x = mono(channels);
  const pace = pacer(onProgress, 0, 1);
  const re = new Float64Array(N), im = new Float64Array(N);
  const frameAt = (src, f) => {
    const o = f * H - N;
    for (let i = 0; i < N; i++) {
      const k = o + i;
      re[i] = k >= 0 && k < len ? src[k] * win[i] : 0;
      im[i] = 0;
    }
    fft(re, im);
  };
  const energy = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    const o = f * H - N;
    let e = 0;
    for (let i = 0; i < N; i += 2) {
      const k = o + i;
      if (k >= 0 && k < len) e += x[k] * x[k] * win[i];
    }
    energy[f] = e;
  }
  const order = [...energy.keys()].filter((f) => energy[f] > 1e-9).sort((a, b) => energy[a] - energy[b]);
  if (order.length < 4) return channels;
  const pick = order.slice(0, Math.max(4, Math.floor(order.length * 0.1)));
  const noise2 = new Float64Array(bins);
  for (let i = 0; i < pick.length; i++) {
    frameAt(x, pick[i]);
    for (let k = 0; k < bins; k++) noise2[k] += re[k] * re[k] + im[k] * im[k];
    await pace(i / pick.length * 0.15);
  }
  for (let k = 0; k < bins; k++) noise2[k] /= pick.length;
  const alpha = 1.5 + 3 * amount, floor = Math.pow(10, -(6 + 24 * amount) / 20);
  const out = channels.map(() => new Float32Array(len));
  const g = new Float64Array(bins), gs = new Float64Array(bins).fill(1), gf = new Float64Array(bins);
  const cr = channels.map(() => new Float64Array(N)), ci = channels.map(() => new Float64Array(N));
  const norm = 1.5;
  for (let f = 0; f < frames; f++) {
    frameAt(x, f);
    for (let k = 0; k < bins; k++) {
      const p = re[k] * re[k] + im[k] * im[k];
      g[k] = Math.max(floor, Math.sqrt(Math.max(0, p - alpha * noise2[k]) / (p + 1e-20)));
    }
    for (let k = 0; k < bins; k++) {
      let s = 0, c = 0;
      for (let d = -2; d <= 2; d++) {
        const j = k + d;
        if (j >= 0 && j < bins) {
          s += g[j];
          c++;
        }
      }
      gf[k] = s / c;
    }
    for (let k = 0; k < bins; k++) gs[k] = gf[k] > gs[k] ? gs[k] + (gf[k] - gs[k]) * 0.7 : gs[k] + (gf[k] - gs[k]) * 0.35;
    channels.forEach((src, c) => {
      let R2, I;
      if (channels.length === 1) {
        R2 = re;
        I = im;
      } else {
        R2 = cr[c];
        I = ci[c];
        const o2 = f * H - N;
        for (let i = 0; i < N; i++) {
          const k = o2 + i;
          R2[i] = k >= 0 && k < len ? src[k] * win[i] : 0;
          I[i] = 0;
        }
        fft(R2, I);
      }
      for (let k = 0; k < bins; k++) {
        R2[k] *= gs[k];
        I[k] *= gs[k];
        if (k > 0 && k < N / 2) {
          R2[N - k] = R2[k];
          I[N - k] = -I[k];
        }
      }
      fft(R2, I, true);
      const o = f * H - N, dst = out[c];
      for (let i = 0; i < N; i++) {
        const k = o + i;
        if (k >= 0 && k < len) dst[k] += R2[i] * win[i] / norm;
      }
    });
    await pace(0.15 + f / frames * 0.85);
  }
  return out;
}
function scaleNotes(root, scale) {
  const s = SCALES[scale] || SCALES.minor;
  return new Set(s.map((x) => (x + root) % 12));
}
function nearestNote(m, allowed) {
  let best = Math.round(m), bd = 99;
  for (let n = Math.floor(m) - 2; n <= Math.ceil(m) + 2; n++) {
    if (!allowed.has((n % 12 + 12) % 12)) continue;
    const d = Math.abs(n - m);
    if (d < bd) {
      bd = d;
      best = n;
    }
  }
  return best;
}
async function tune(channels, sr, { strength = 1, root = 0, scale = "major", onProgress } = {}) {
  if (!(strength > 1e-3) || !channels.length || channels[0].length < 2048) return channels;
  const len = channels[0].length;
  const tr = await yinTrack(mono(channels), sr, { hopSec: 0.01, onProgress: (p) => onProgress && onProgress(p * 0.45) });
  const F = tr.f0.length, hop = tr.hop, centre = 0.01;
  const f0 = new Float32Array(F);
  for (let k2 = 0; k2 < F; k2++) {
    const a2 = tr.f0[Math.max(0, k2 - 1)], b = tr.f0[k2], c = tr.f0[Math.min(F - 1, k2 + 1)];
    f0[k2] = b > 0 && tr.conf[k2] > 0.55 ? a2 > 0 && c > 0 ? [a2, b, c].sort((x, y2) => x - y2)[1] : b : 0;
  }
  const allowed = scaleNotes(root, scale), shift = new Float32Array(F);
  let target = null;
  for (let k2 = 0; k2 < F; k2++) {
    if (!f0[k2]) {
      target = null;
      continue;
    }
    const m = hzToMidi(f0[k2]);
    if (target === null || Math.abs(m - target) > 0.62) target = nearestNote(m, allowed);
    shift[k2] = (target - m) * strength;
  }
  const tau = 6e-3 + 0.12 * (1 - strength), a = 1 - Math.exp(-hop / tau);
  let y = 0;
  for (let k2 = 0; k2 < F; k2++) {
    if (f0[k2]) {
      y += (shift[k2] - y) * a;
      shift[k2] = y;
    } else {
      y *= 0.6;
      shift[k2] = 0;
    }
  }
  const frameOf = (s2) => Math.min(F - 1, Math.max(0, Math.round((s2 / sr - centre) / hop)));
  const unvoicedP = Math.round(sr * 6e-3);
  const periodAt = (s2) => {
    const k2 = frameOf(s2);
    return f0[k2] ? sr / f0[k2] : unvoicedP;
  };
  const ratioAt = (s2) => {
    const k2 = frameOf(s2);
    return f0[k2] ? Math.pow(2, shift[k2] / 12) : 1;
  };
  const marks = [];
  for (let s2 = 0; s2 < len; s2 += Math.max(16, periodAt(s2))) marks.push(s2);
  const out = channels.map(() => new Float32Array(len)), wsum = new Float32Array(len);
  const pace = pacer(onProgress, 0.45, 0.55);
  let k = 0, s = 0, count = 0;
  while (s < len) {
    while (k + 1 < marks.length && Math.abs(marks[k + 1] - s) <= Math.abs(marks[k] - s)) k++;
    const am = marks[k], Pf = periodAt(am), P2 = Math.max(8, Math.round(Pf)), r = ratioAt(am);
    const ai = Math.round(am), si = Math.round(s);
    for (let j = -P2; j < P2; j++) {
      const src = ai + j, dst = si + j;
      if (src < 0 || src >= len || dst < 0 || dst >= len) continue;
      const w = 0.5 - 0.5 * Math.cos(Math.PI * (j + P2) / P2);
      for (let c = 0; c < channels.length; c++) out[c][dst] += channels[c][src] * w;
      wsum[dst] += w;
    }
    s += Math.max(8, Pf / r);
    if (++count % 64 === 0) await pace(s / len);
  }
  for (let i = 0; i < len; i++) {
    const w = wsum[i];
    if (w > 0.05) for (let c = 0; c < channels.length; c++) out[c][i] /= w;
    else for (let c = 0; c < channels.length; c++) out[c][i] = channels[c][i];
  }
  return out;
}
function stretch(channels, sr, ratio) {
  ratio = Math.min(4, Math.max(0.25, +ratio || 1));
  if (!channels.length) return [];
  if (Math.abs(ratio - 1) < 1e-4) return channels.map((c) => c.slice());
  const n = channels[0].length, outLen = Math.max(1, Math.round(n * ratio));
  const N = 2 * Math.round(0.023 * sr), Hs = N / 2, Ha = Hs / ratio, tol = Math.round(0.011 * sr);
  if (n < N * 2) {
    return channels.map((c) => {
      const o = new Float32Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const p = i / outLen * (n - 1), a = Math.floor(p), f = p - a;
        o[i] = c[a] * (1 - f) + (c[Math.min(n - 1, a + 1)] || 0) * f;
      }
      return o;
    });
  }
  const x = mono(channels), win = hann(N);
  const out = channels.map(() => new Float32Array(outLen + N)), wsum = new Float32Array(outLen + N);
  const maxSrc = n - N;
  const corr = (a, b, L) => {
    let s = 0;
    for (let i = 0; i < L; i += 4) s += x[a + i] * x[b + i];
    return s;
  };
  let prev = 0;
  for (let k = 0; k * Hs < outLen; k++) {
    const outPos = k * Hs, nominal = Math.min(maxSrc, Math.round(k * Ha));
    let best = nominal;
    if (k > 0) {
      const nat = prev + Hs;
      if (nat <= maxSrc) {
        const lo = Math.max(0, nominal - tol), hi = Math.min(maxSrc, nominal + tol);
        let bv = -Infinity;
        for (let c = lo; c <= hi; c += 3) {
          const v = corr(nat, c, Hs);
          if (v > bv) {
            bv = v;
            best = c;
          }
        }
        const c0 = best;
        for (let c = Math.max(lo, c0 - 2); c <= Math.min(hi, c0 + 2); c++) {
          const v = corr(nat, c, Hs);
          if (v > bv) {
            bv = v;
            best = c;
          }
        }
      }
    }
    for (let i = 0; i < N; i++) {
      const w = win[i], si = best + i;
      if (si >= n) break;
      for (let c = 0; c < channels.length; c++) out[c][outPos + i] += channels[c][si] * w;
      wsum[outPos + i] += w;
    }
    prev = best;
  }
  return out.map((o) => {
    const r = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) r[i] = wsum[i] > 1e-3 ? o[i] / Math.max(wsum[i], 0.5) : 0;
    return r;
  });
}
function normalize(channels, peakDb = -1) {
  let peak = 0;
  for (const c of channels) for (let i = 0; i < c.length; i++) {
    const v = Math.abs(c[i]);
    if (v > peak) peak = v;
  }
  if (peak < 1e-6) return channels.map((c) => c.slice());
  const g = Math.pow(10, peakDb / 20) / peak;
  return channels.map((c) => {
    const o = new Float32Array(c.length);
    for (let i = 0; i < c.length; i++) o[i] = c[i] * g;
    return o;
  });
}
function onCleanup(cb) {
  listeners.add(cb);
  cb({ ...status });
  return () => listeners.delete(cb);
}
function queue(job) {
  status.total++;
  status.busy = true;
  emit();
  const p = chain2.then(async () => {
    status.progress = 0;
    emit();
    try {
      return await job((f) => {
        status.progress = f;
        emit();
      });
    } finally {
      status.done++;
      if (status.done >= status.total) {
        status.busy = false;
        status.done = 0;
        status.total = 0;
        status.progress = 0;
      }
      emit();
    }
  });
  chain2 = p.catch(() => {
  });
  return p;
}
function processVocal(buffer, fx, project) {
  return queue(async (progress) => {
    const sr = buffer.sampleRate, both = fx.gate > 1e-3 && fx.pitch > 1e-3;
    let ch = [];
    for (let c = 0; c < buffer.numberOfChannels; c++) ch.push(buffer.getChannelData(c).slice());
    if (fx.gate > 1e-3) ch = await denoise(ch, sr, fx.gate, { onProgress: (f) => progress(both ? f * 0.5 : f) });
    if (fx.pitch > 1e-3) ch = await tune(ch, sr, { strength: fx.pitch, root: project.root, scale: project.scale, onProgress: (f) => progress(both ? 0.5 + f * 0.5 : f) });
    const out = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: sr });
    ch.forEach((d, i) => out.copyToChannel(d, i));
    return out;
  });
}
var now, yieldNow, tables, hann, listeners, status, chain2, emit;
var init_dsp = __esm({
  "app/js/audio/dsp.js"() {
    init_pitch();
    init_theory();
    now = () => typeof performance !== "undefined" ? performance.now() : Date.now();
    yieldNow = () => new Promise((r) => setTimeout(r, 0));
    tables = /* @__PURE__ */ new Map();
    hann = (n) => {
      const w = new Float64Array(n);
      for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n);
      return w;
    };
    listeners = /* @__PURE__ */ new Set();
    status = { busy: false, done: 0, total: 0, progress: 0 };
    chain2 = Promise.resolve();
    emit = () => listeners.forEach((cb) => {
      try {
        cb({ ...status });
      } catch {
      }
    });
  }
});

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
var INSTRUMENTS = {
  piano: { name: "Acoustic Piano", cat: "Piano", sample: "grand" },
  epiano: { name: "Electric Piano", cat: "Piano", sample: "epiano" },
  aguitar: { name: "Acoustic Guitar", cat: "Guitar" },
  eguitar: { name: "Electric Guitar", cat: "Guitar" },
  bass: { name: "Bass", cat: "Bass" },
  sub: { name: "808 Bass", cat: "Bass" },
  synth: { name: "Synth Lead", cat: "Synth" },
  pluck: { name: "Synth Pluck", cat: "Synth" },
  strings: { name: "Strings", cat: "Strings" },
  organ: { name: "Organ", cat: "Keys" },
  bells: { name: "Bells", cat: "Bells" },
  pad: { name: "Warm Pad", cat: "Pads" },
  vibes: { name: "Vibraphone", cat: "Bells", sample: "vibes" },
  marimba: { name: "Marimba", cat: "Bells", sample: "marimba" },
  kalimba: { name: "Kalimba", cat: "Bells", sample: "kalimba" }
};
var INST_COLORS = ["#45b8ff", "#9a7bff", "#ff62b6", "#2fd6b5", "#ffad1f", "#93e04e", "#ff5a3c", "#ffe04a"];
var VOCAL_COLORS = ["#ff62b6", "#9a7bff", "#45b8ff", "#2fd6b5", "#ffe04a", "#ff5a3c"];
var LYRIC_TYPES = { intro: "Intro", verse: "Verse", pre: "Pre-chorus", chorus: "Chorus", bridge: "Bridge", hook: "Hook", outro: "Outro", note: "Notes" };
var MAX_NOTES = 4e3;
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
  const now2 = Date.now();
  return normalizeProject({
    v: 2,
    id: uid(),
    name: opts.name || "Untitled Beat",
    created: now2,
    updated: now2,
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
    v: 2,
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
    song: (Array.isArray(o.song) ? o.song : []).filter((i) => Number.isInteger(i) && i >= 0 && i < PATTERN_COUNT).slice(0, 160),
    songMode: !!o.songMode,
    ...normV2(o)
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
  if (!Array.isArray(o.patterns) && o.v !== 1 && o.v !== 2) return null;
  return normalizeProject(o);
}
var cloneProject = (p) => JSON.parse(JSON.stringify(p));
var str = (x, d, max = 60) => typeof x === "string" ? x.slice(0, max) : d;
var id = (x) => typeof x === "string" && x && x.length < 40 ? x : uid();
var newId = uid;
function defaultFx() {
  return { gate: 0, pitch: 0, low: 0, mid: 0, high: 0, comp: 0.4, double: 0 };
}
function newInstTrack(inst = "piano", opts = {}) {
  return normInst({ inst, name: INSTRUMENTS[inst] ? INSTRUMENTS[inst].name : "Instrument", ...opts });
}
function newAudioTrack(opts = {}) {
  return normAudio({ name: "Vocals", kind: "lead", ...opts });
}
function normInst(o) {
  o = o && typeof o === "object" ? o : {};
  const inst = INSTRUMENTS[o.inst] ? o.inst : "piano";
  return {
    id: id(o.id),
    name: str(o.name, INSTRUMENTS[inst].name, 32) || INSTRUMENTS[inst].name,
    inst,
    vol: clamp(num(o.vol, 0.72), 0, 1),
    pan: clamp(num(o.pan, 0), -1, 1),
    mute: !!o.mute,
    solo: !!o.solo,
    send: clamp(num(o.send, 0.18), 0, 1),
    dly: clamp(num(o.dly, 0), 0, 1),
    loop: o.loop !== false,
    bars: [1, 2, 4, 8, 16].includes(o.bars) ? o.bars : 4,
    gen: !!o.gen,
    notes: (Array.isArray(o.notes) ? o.notes : []).slice(0, MAX_NOTES).map((n) => n && typeof n === "object" ? {
      s: Math.max(0, Math.round(num(n.s, 0))),
      l: Math.round(clamp(num(n.l, 1), 1, 256)),
      m: Math.round(clamp(num(n.m, 60), 12, 108)),
      v: clamp(num(n.v, 0.8), 0.05, 1)
    } : null).filter(Boolean)
  };
}
function normClip(c) {
  if (!c || typeof c !== "object" || typeof c.take !== "string") return null;
  const takes2 = (Array.isArray(c.takes) ? c.takes : [c.take]).filter((x) => typeof x === "string").slice(0, 24);
  if (!takes2.includes(c.take)) takes2.push(c.take);
  return {
    id: id(c.id),
    take: c.take,
    takes: takes2,
    start: Math.max(0, num(c.start, 0)),
    offset: Math.max(0, num(c.offset, 0)),
    dur: Math.max(0.02, num(c.dur, 1)),
    gain: clamp(num(c.gain, 1), 0, 2)
  };
}
function normAudio(o) {
  o = o && typeof o === "object" ? o : {};
  const f = o.fx && typeof o.fx === "object" ? o.fx : {}, d = defaultFx();
  return {
    id: id(o.id),
    name: str(o.name, "Vocals", 32) || "Vocals",
    kind: ["lead", "double", "harmony", "bgv", "import", "other"].includes(o.kind) ? o.kind : "lead",
    vol: clamp(num(o.vol, 0.8), 0, 1),
    pan: clamp(num(o.pan, 0), -1, 1),
    mute: !!o.mute,
    solo: !!o.solo,
    send: clamp(num(o.send, 0.22), 0, 1),
    dly: clamp(num(o.dly, 0.08), 0, 1),
    fx: {
      gate: clamp(num(f.gate, d.gate), 0, 1),
      pitch: clamp(num(f.pitch, d.pitch), 0, 1),
      low: clamp(num(f.low, 0), -12, 12),
      mid: clamp(num(f.mid, 0), -12, 12),
      high: clamp(num(f.high, 0), -12, 12),
      comp: clamp(num(f.comp, d.comp), 0, 1),
      double: clamp(num(f.double, 0), 0, 1)
    },
    clips: (Array.isArray(o.clips) ? o.clips : []).map(normClip).filter(Boolean).slice(0, 200)
  };
}
function normLyrics(o) {
  o = o && typeof o === "object" ? o : {};
  return {
    sections: (Array.isArray(o.sections) ? o.sections : []).slice(0, 60).map((x) => x && typeof x === "object" ? {
      id: id(x.id),
      type: LYRIC_TYPES[x.type] ? x.type : "verse",
      text: str(x.text, "", 4e3)
    } : null).filter(Boolean),
    notes: str(o.notes, "", 8e3)
  };
}
function normArt(o) {
  if (!o || typeof o !== "object") return null;
  return { design: o.design && typeof o.design === "object" ? o.design : null, thumb: typeof o.thumb === "string" && o.thumb.length < 2e5 ? o.thumb : null };
}
function normV2(o) {
  const g = o.groups && typeof o.groups === "object" ? o.groups : {};
  return {
    status: o.status === "finished" ? "finished" : "draft",
    fav: !!o.fav,
    inst: (Array.isArray(o.inst) ? o.inst : []).slice(0, 16).map(normInst),
    audio: (Array.isArray(o.audio) ? o.audio : []).slice(0, 16).map(normAudio),
    groups: { music: clamp(num(g.music, 1), 0, 1.2), vocals: clamp(num(g.vocals, 1), 0, 1.2) },
    lyrics: normLyrics(o.lyrics),
    artwork: normArt(o.artwork),
    memos: (Array.isArray(o.memos) ? o.memos : []).slice(0, 100).filter((x) => x && typeof x.take === "string").map((x) => ({ id: id(x.id), take: x.take, name: str(x.name, "Voice memo", 40), created: num(x.created, Date.now()), dur: Math.max(0, num(x.dur, 0)) })),
    metronome: !!o.metronome,
    s2b: o.s2b && typeof o.s2b === "object" ? o.s2b : null
  };
}
function projectTakes(p) {
  const out = /* @__PURE__ */ new Set();
  (p.audio || []).forEach((t) => t.clips.forEach((c) => c.takes.forEach((k) => out.add(k))));
  (p.memos || []).forEach((m) => out.add(m.take));
  if (p.s2b && typeof p.s2b.take === "string") out.add(p.s2b.take);
  return [...out];
}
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
var demo = (meta2, patterns, extra = {}) => {
  const p = newProject(meta2);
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

// app/js/audio/session.js
var mics = 0;
var set = (t) => {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t;
  } catch {
  }
};
var audioSession = {
  playback() {
    if (!mics) set("playback");
  },
  micOpening() {
    mics++;
    set("play-and-record");
  },
  micClosed() {
    if (mics > 0) mics--;
    if (!mics) set("playback");
  }
};
async function openMicStream(constraints) {
  audioSession.micOpening();
  let s;
  try {
    s = await navigator.mediaDevices.getUserMedia(constraints);
  } catch (e) {
    audioSession.micClosed();
    throw e;
  }
  let live = true;
  const release = () => {
    if (live) {
      live = false;
      audioSession.micClosed();
    }
  };
  s.getTracks().forEach((t) => {
    const stop = t.stop.bind(t);
    t.stop = () => {
      stop();
      release();
    };
    t.addEventListener("ended", release);
  });
  return s;
}

// app/js/engine.js
init_theory();

// app/js/timing.js
var STEPS = 16;
function stepDuration(bpm) {
  return 60 / bpm / 4;
}
function barSeconds(bpm) {
  return stepDuration(bpm) * STEPS;
}
function stepOffset(stepIndex, bpm, swing) {
  return stepIndex % 2 === 1 ? swing * stepDuration(bpm) : 0;
}
function rollTimes(start, dur, r) {
  const out = [];
  for (let k = 0; k < r; k++) out.push(start + k * dur / r);
  return out;
}
function contentSeconds(project) {
  let end = 0;
  for (const t of project.audio || []) for (const c of t.clips) end = Math.max(end, c.start + c.dur);
  const sd = stepDuration(project.bpm);
  for (const t of project.inst || []) if (!t.loop) for (const n of t.notes) end = Math.max(end, (n.s + n.l) * sd);
  return end;
}
function songBars(project) {
  const arr = (project.song || []).length;
  const content2 = Math.ceil(contentSeconds(project) / barSeconds(project.bpm) - 1e-6);
  return Math.max(arr, content2, 0);
}
function patternAt(project, bar2, fallback = 0) {
  const s = project.song || [];
  return s.length ? s[bar2 % s.length] : fallback;
}
function exportPlan(project, { length = "song", pattern = 0 } = {}) {
  let patterns;
  const total = songBars(project);
  if (length === "song" && total > 0) patterns = Array.from({ length: total }, (_, i) => patternAt(project, i, pattern));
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
function tidy(buf, { thresh = 15e-4, tail = false, maxSec = 0, normalize: normalize2 = false } = {}) {
  const sr = buf.sampleRate, chs = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
  let peak = 0;
  for (const d of chs) for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  const th = Math.max(thresh, normalize2 ? peak * 0.02 : 0);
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
  const k = normalize2 && peak > 0 ? 0.89 / peak : 1;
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
  const bufs = await Promise.all(ids.map((id2) => loadSample(voices[id2], sampleRate).catch(() => null)));
  return Object.fromEntries(ids.map((id2, i) => [id2, bufs[i]]));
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
      const list = await Promise.all(Object.entries(notes).map(async ([n, path2]) => {
        try {
          return { midi: toMidi(n), buf: await loadSample(path2, sampleRate) };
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
      return (all || []).map(({ id: id2, name, seconds, created }) => ({ id: id2, name, seconds, created })).sort((a, b) => b.created - a.created);
    } catch {
      return [];
    }
  },
  async get(id2) {
    try {
      return await tx("readonly", (s) => s.get(id2));
    } catch {
      return null;
    }
  },
  async put(rec) {
    return tx("readwrite", (s) => s.put(rec));
  },
  async remove(id2) {
    return tx("readwrite", (s) => s.delete(id2));
  },
  async rename(id2, name) {
    const r = await sounds.get(id2);
    if (r) {
      r.name = name;
      await sounds.put(r);
    }
  }
};
var bufCache = /* @__PURE__ */ new Map();
async function loadSound(id2, sampleRate) {
  const key = id2 + ":" + sampleRate;
  if (!bufCache.has(key)) {
    bufCache.set(key, sounds.get(id2).then((r) => r ? decode(r.data.slice(0), sampleRate) : null).catch(() => null));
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
async function renderVoice(id2, p, sampleRate) {
  const len = Math.ceil(sampleRate * 1.2);
  const OC2 = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new OC2(1, len, sampleRate);
  const out = ctx.createGain();
  out.connect(ctx.destination);
  const dur = VOICES[id2](ctx, out, p);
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
    kitCache.set(key, Promise.all(DRUM_IDS.map((id2) => renderVoice(id2, p[id2], sampleRate))).then((list) => Object.fromEntries(DRUM_IDS.map((id2, i) => [id2, list[i]]))));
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
  const fb = node("Gain", { gain: 0.38 }), merge2 = ctx.createChannelMerger(2), dlyOut = node("Gain");
  dlyIn.connect(dhp);
  dhp.connect(dl);
  dl.connect(dr);
  dr.connect(dlp);
  dlp.connect(fb);
  fb.connect(dl);
  dl.connect(merge2, 0, 0);
  dr.connect(merge2, 0, 1);
  merge2.connect(dlyOut);
  dlyOut.connect(input);
  const groups = { music: node("Gain"), vocals: node("Gain") };
  groups.music.connect(input);
  groups.vocals.connect(input);
  const tracks = TRACKS.map(() => {
    const tin = node("Gain"), f = node("BiquadFilter", { type: "lowpass", Q: 0.8 }), vol = node("Gain");
    const pan = ctx.createStereoPanner(), send = node("Gain"), dsend = node("Gain");
    const meter = node("Analyser", { fftSize: 256 });
    tin.connect(f);
    f.connect(vol);
    vol.connect(pan);
    pan.connect(groups.music);
    vol.connect(send);
    send.connect(verbIn);
    vol.connect(dsend);
    dsend.connect(dlyIn);
    vol.connect(meter);
    return { in: tin, f, vol, pan, send, dsend, meter };
  });
  const chans = /* @__PURE__ */ new Map();
  const chan = (id2, group = "music") => {
    if (chans.has(id2)) return chans.get(id2);
    const tin = node("Gain"), vol = node("Gain"), pan = ctx.createStereoPanner(), send = node("Gain"), dsend = node("Gain");
    const meter = node("Analyser", { fftSize: 256 });
    tin.connect(vol);
    vol.connect(pan);
    pan.connect(groups[group] || groups.music);
    vol.connect(send);
    send.connect(verbIn);
    vol.connect(dsend);
    dsend.connect(dlyIn);
    vol.connect(meter);
    const c = { id: id2, in: tin, vol, pan, send, dsend, meter, group };
    chans.set(id2, c);
    return c;
  };
  const click2 = node("Gain", { gain: 0.5 });
  click2.connect(ctx.destination);
  const bus = { input, fxLP, fxHP, tape, tone, drive, glue, makeup, out, analyser, verbOut, dl, dr, dlyOut, tracks, groups, chans, chan, click: click2, verbIn, dlyIn };
  applyMix(bus, project, true);
  return bus;
}
function anySolo(project) {
  return project.mix.tracks.some((x) => x.solo) || (project.inst || []).some((x) => x.solo) || (project.audio || []).some((x) => x.solo);
}
function applyMix(bus, project, immediate) {
  const m = project.mix, ctx = bus.input.context, t = ctx.currentTime;
  const set3 = (param, v) => immediate ? param.value = v : param.setTargetAtTime(v, t, 0.015);
  const solo = anySolo(project);
  const strip = (c, x) => {
    const on = !x.mute && (!solo || x.solo);
    set3(c.vol.gain, on ? volGain(x.vol) : 0);
    set3(c.pan.pan, x.pan);
    set3(c.send.gain, x.send * 0.9);
    set3(c.dsend.gain, x.dly * 0.8);
  };
  (project.inst || []).forEach((x) => strip(bus.chan(x.id, "music"), x));
  (project.audio || []).forEach((x) => strip(bus.chan(x.id, "vocals"), x));
  const g = project.groups || { music: 1, vocals: 1 };
  set3(bus.groups.music.gain, g.music);
  set3(bus.groups.vocals.gain, g.vocals);
  const anySoloBeat = solo;
  m.tracks.forEach((x, i) => {
    const on = !x.mute && (!anySoloBeat || x.solo);
    const tr = bus.tracks[i];
    set3(tr.vol.gain, on ? volGain(x.vol) : 0);
    set3(tr.pan.pan, x.pan);
    set3(tr.send.gain, x.send * 0.9);
    set3(tr.dsend.gain, x.dly * 0.8);
    set3(tr.f.frequency, cutoffHz(x.cutoff));
  });
  const dt = stepDuration(project.bpm) * 3;
  set3(bus.dl.delayTime, dt);
  set3(bus.dr.delayTime, dt);
  set3(bus.tone.frequency, toneHz(m.tone));
  set3(bus.verbOut.gain, m.reverb * 0.7);
  set3(bus.dlyOut.gain, m.delay * 0.8);
  bus.drive.curve = driveCurve(1 + m.punch * 2.2);
  set3(bus.glue.threshold, -8 - m.punch * 16);
  set3(bus.makeup.gain, 0.85 + m.punch * 0.75);
  set3(bus.out.gain, m.master * m.master * 1.1);
}
async function prepareAssets(project, sampleRate) {
  const kp = kitParams(project.kit);
  const instName2 = project.keysSound !== "kit" ? project.keysSound : kp.keys.kind === "sample" ? kp.keys.inst : null;
  const [drums2, inst, custom] = await Promise.all([
    renderKit(project.kit, sampleRate).catch(() => ({})),
    instName2 ? loadInstrument(instName2, sampleRate) : null,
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
function createEngine({ getProject, getPlayPattern, onBar, getContextOptions }) {
  let ctx = null, bus = null, A = null, timer = null, prepToken = 0;
  let nextTime = 0, step = 0, count = 0, songPos = 0, curPat = 0;
  let roll = null;
  const vs = {};
  const events = [];
  const listeners2 = /* @__PURE__ */ new Set();
  const held = /* @__PURE__ */ new Map();
  let raf2 = 0, lastEmitted = null;
  let baseStep = 0, pos = { t0: 0, step0: 0 };
  const layers = [];
  const songOn2 = (p) => p.songMode && p.song.length > 0;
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
        const o = getContextOptions ? getContextOptions() : {};
        try {
          ctx = new AC({ latencyHint: o.latencyHint || "interactive", ...o.sampleRate ? { sampleRate: o.sampleRate } : {} });
        } catch {
          ctx = new AC({ latencyHint: "interactive" });
        }
        bus = buildBus(ctx, getProject());
        eng.prepare();
      }
      audioSession.playback();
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
      const token = ++prepToken, p = getProject();
      const [a] = await Promise.all([prepareAssets(p, ctx.sampleRate), ...layers.map((l) => l.prepare ? Promise.resolve(l.prepare(ctx, p)).catch(() => {
      }) : null)]);
      if (token === prepToken) A = a;
    },
    addLayer(l) {
      layers.push(l);
      if (ctx && l.prepare) Promise.resolve(l.prepare(ctx, getProject())).catch(() => {
      });
      return l;
    },
    get layers() {
      return layers;
    },
    // Seconds from the start of the song (or of the loop timeline) that are playing right now.
    position() {
      if (!ctx || !eng.playing) return null;
      const p = getProject(), now2 = ctx.currentTime - (ctx.outputLatency || 0) * 0.5;
      return Math.max(0, pos.step0 * stepDuration(p.bpm) + (now2 - pos.t0));
    },
    applyMix() {
      if (!bus) return;
      const p = getProject();
      applyMix(bus, p, false);
      layers.forEach((l) => {
        try {
          l.applyMix && l.applyMix(bus, p);
        } catch {
        }
      });
    },
    // opts.fromBar starts part-way through the song (or the loop timeline).
    play(opts = {}) {
      eng.unlock();
      if (eng.playing) return;
      const p = getProject();
      eng.playing = true;
      const fromBar = Math.max(0, Math.floor(opts.fromBar || 0));
      step = 0;
      count = 0;
      roll = null;
      if (songOn2(p)) {
        songPos = fromBar % (songBars(p) || 1);
        curPat = patternAt(p, songPos);
        baseStep = 0;
      } else {
        songPos = 0;
        curPat = getPlayPattern();
        baseStep = fromBar * STEP_COUNT;
      }
      nextTime = ctx.currentTime + 0.06;
      pos = { t0: nextTime, step0: songOn2(p) ? songPos * STEP_COUNT : baseStep };
      layers.forEach((l) => {
        try {
          l.start && l.start(ctx, bus, nextTime, p, pos.step0);
        } catch (e) {
          console.warn(e);
        }
      });
      timer = setInterval(tick2, 25);
      tick2();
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
      layers.forEach((l) => {
        try {
          l.stop && l.stop();
        } catch {
        }
      });
      emit2({ stopped: true });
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
      const now2 = ctx.currentTime;
      let best = null;
      for (const e of events) if (!best || Math.abs(e.time - now2) < Math.abs(best.time - now2)) best = e;
      return best && Math.abs(best.time - now2) < stepDuration(getProject().bpm) ? best : null;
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
      listeners2.add(cb);
      return () => listeners2.delete(cb);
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
      const parts = opts && opts.parts || {};
      if (parts.beat !== false) plan.patterns.forEach((pi, bar2) => {
        for (let st = 0; st < STEP_COUNT; st++) {
          scheduleStep(oc, obus, assets, project, pi, st, 0.02 + bar2 * barLen + st * sd + stepOffset(st, project.bpm, project.swing), ovs);
        }
      });
      for (const l of layers) {
        if (!l.render || parts[l.kind] === false) continue;
        if (l.prepare) await l.prepare(oc, project);
        await l.render(oc, obus, project, { t0: 0.02, sd, bars: plan.patterns.length, seconds: plan.seconds, parts });
      }
      onProgress && onProgress(0.3);
      const rendered = await oc.startRendering();
      onProgress && onProgress(0.9);
      const L = rendered.getChannelData(0), R2 = rendered.getChannelData(1);
      let end = L.length;
      const minEnd = Math.ceil((plan.seconds + 0.05) * sr);
      while (end > minEnd && Math.abs(L[end - 1]) < 1e-4 && Math.abs(R2[end - 1]) < 1e-4) end--;
      end = Math.min(L.length, end + Math.floor(sr * 0.05));
      const wav = encodeWav([L.subarray(0, end), R2.subarray(0, end)], sr);
      return { blob: new Blob([wav], { type: "audio/wav" }), seconds: end / sr, peaks: peaks(L, R2, end, 180), pcm: [L.subarray(0, end), R2.subarray(0, end)], sr };
    }
  };
  function tick2() {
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
      const abs = songOn2(p) ? songPos * STEP_COUNT + step : baseStep + count;
      for (const l of layers) {
        try {
          l.step && l.step(ctx, bus, abs, t, p);
        } catch (e) {
          console.warn(e);
        }
      }
      if (p.metronome && step % 4 === 0) clickAt(ctx, bus, t, step === 0);
      for (const [ti, s] of held) {
        hit(ctx, bus, A, p, kitParams(p.kit), ti, t, { v: 0.85, r: 1, n: 0, s: false, c: false, ...s }, vs);
        if (eng.onRepeatHit) eng.onRepeatHit(ti, curPat, step, s);
      }
      events.push({ time: t, step: st, pat: pat2, songPos, abs });
      if (events.length > 24) events.shift();
      nextTime += sd;
      count++;
      step = (step + 1) % STEP_COUNT;
      if (step === 0) {
        if (songOn2(p)) {
          songPos = (songPos + 1) % (songBars(p) || 1);
          curPat = patternAt(p, songPos);
          if (songPos === 0) {
            pos = { t0: nextTime, step0: 0 };
            layers.forEach((l) => {
              try {
                l.start && l.start(ctx, bus, nextTime, p, 0);
              } catch (e) {
                console.warn(e);
              }
            });
          }
        } else curPat = getPlayPattern();
        onBar && onBar(curPat, songPos);
      }
    }
  }
  function emit2(e) {
    for (const cb of listeners2) cb(e);
  }
  function loop() {
    cancelAnimationFrame(raf2);
    const frame = () => {
      if (!eng.playing) return;
      const now2 = ctx.currentTime - (ctx.outputLatency || 0) * 0.5;
      let due = null;
      for (const e of events) if (e.time <= now2) due = e;
      if (due && due !== lastEmitted) {
        lastEmitted = due;
        emit2(due);
      }
      raf2 = requestAnimationFrame(frame);
    };
    raf2 = requestAnimationFrame(frame);
  }
  return eng;
}
function clickAt(ctx, bus, t, accent) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(accent ? 0.9 : 0.55, t + 2e-3);
  g.gain.exponentialRampToValueAtTime(1e-3, t + 0.05);
  o.connect(g);
  g.connect(bus.click);
  o.start(t);
  o.stop(t + 0.06);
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

// app/js/db.js
var dbP2 = null;
function open() {
  if (!dbP2) dbP2 = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("This browser cannot store recordings (no IndexedDB)."));
    const r = indexedDB.open("biggiebeats-data", 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      const t = d.createObjectStore("takes", { keyPath: "id" });
      t.createIndex("project", "project");
      d.createObjectStore("blobs", { keyPath: "id" });
      const v = d.createObjectStore("versions", { keyPath: "id" });
      v.createIndex("project", "project");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbP2;
}
async function run(store, mode, fn) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode), s = t.objectStore(store);
    const req = fn(s);
    t.oncomplete = () => res(req && "result" in req ? req.result : void 0);
    t.onerror = () => rej(t.error || new Error("Storage error"));
    t.onabort = () => rej(t.error || new Error("Storage is full"));
  });
}
var db2 = {
  get: (store, id2) => run(store, "readonly", (s) => s.get(id2)),
  put: (store, rec) => run(store, "readwrite", (s) => s.put(rec)),
  del: (store, id2) => run(store, "readwrite", (s) => s.delete(id2)),
  all: (store) => run(store, "readonly", (s) => s.getAll()),
  byProject: (store, pid) => run(store, "readonly", (s) => s.index("project").getAll(pid)),
  keys: (store) => run(store, "readonly", (s) => s.getAllKeys())
};
function peaksOf(ch, n = 2e3) {
  const out = new Float32Array(n), size = Math.max(1, Math.floor(ch.length / n));
  for (let i = 0; i < n; i++) {
    let m = 0;
    const a = i * size, b = Math.min(ch.length, a + size);
    for (let j = a; j < b; j += 2) {
      const v = Math.abs(ch[j]);
      if (v > m) m = v;
    }
    out[i] = m;
  }
  return out;
}
var toI16 = (f) => {
  const o = new Int16Array(f.length);
  for (let i = 0; i < f.length; i++) {
    const v = Math.max(-1, Math.min(1, f[i]));
    o[i] = v < 0 ? v * 32768 : v * 32767;
  }
  return o;
};
var toF32 = (i16) => {
  const o = new Float32Array(i16.length);
  for (let i = 0; i < i16.length; i++) o[i] = i16[i] / 32768;
  return o;
};
var bufCache2 = /* @__PURE__ */ new Map();
var BUF_CACHE_MAX = 24;
var takes = {
  // channels: Float32Array[] (1 or 2), sr: sample rate. Returns the stored record (without pcm).
  async save({ channels, sr, name = "Take", project = null, kind = "vocal", id: id2 = null }) {
    const rec = {
      id: id2 || "t" + newId(),
      project,
      name: String(name).slice(0, 40),
      kind,
      sr,
      created: Date.now(),
      dur: channels[0].length / sr,
      ch: channels.length,
      pcm: channels.map(toI16),
      peaks: peaksOf(channels[0])
    };
    await db2.put("takes", rec);
    [...bufCache2.keys()].filter((k) => k.startsWith(rec.id + ":")).forEach((k) => bufCache2.delete(k));
    const { pcm, ...meta2 } = rec;
    return meta2;
  },
  async meta(id2) {
    const r = await db2.get("takes", id2);
    if (!r) return null;
    const { pcm, ...m } = r;
    return m;
  },
  async channels(id2) {
    const r = await db2.get("takes", id2);
    return r ? { sr: r.sr, channels: r.pcm.map(toF32) } : null;
  },
  // AudioBuffer for a given context (resampled by the browser if rates differ).
  buffer(id2, ctx) {
    const key = id2 + ":" + ctx.sampleRate;
    if (bufCache2.has(key)) {
      const v = bufCache2.get(key);
      bufCache2.delete(key);
      bufCache2.set(key, v);
      return v;
    }
    if (bufCache2.size >= BUF_CACHE_MAX) bufCache2.delete(bufCache2.keys().next().value);
    bufCache2.set(key, (async () => {
      const r = await takes.channels(id2);
      if (!r) return null;
      const src = new AudioBuffer({ length: r.channels[0].length, numberOfChannels: r.channels.length, sampleRate: r.sr });
      r.channels.forEach((c, i) => src.copyToChannel(c, i));
      if (r.sr === ctx.sampleRate) return src;
      const OC2 = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const oc = new OC2(r.channels.length, Math.ceil(src.duration * ctx.sampleRate), ctx.sampleRate);
      const s = oc.createBufferSource();
      s.buffer = src;
      s.connect(oc.destination);
      s.start();
      return oc.startRendering();
    })().catch(() => null));
    return bufCache2.get(key);
  },
  forget(id2) {
    [...bufCache2.keys()].filter((k) => k.startsWith(id2 + ":")).forEach((k) => bufCache2.delete(k));
  },
  async list(project) {
    const all = project ? await db2.byProject("takes", project) : await db2.all("takes");
    return all.map(({ pcm, ...m }) => m).sort((a, b) => b.created - a.created);
  },
  async remove(id2) {
    takes.forget(id2);
    await db2.del("takes", id2);
  },
  async rename(id2, name) {
    const r = await db2.get("takes", id2);
    if (r) {
      r.name = String(name).slice(0, 40);
      await db2.put("takes", r);
    }
  }
};
var blobs = {
  async put(data, type, id2 = null) {
    const rec = { id: id2 || "b" + newId(), type, data, created: Date.now() };
    await db2.put("blobs", rec);
    return rec.id;
  },
  get: (id2) => db2.get("blobs", id2),
  remove: (id2) => db2.del("blobs", id2)
};
var versions = {
  async save(p, label = "") {
    const rec = { id: "v" + newId(), project: p.id, created: Date.now(), label: String(label).slice(0, 60), name: p.name, json: JSON.stringify(p) };
    await db2.put("versions", rec);
    const all = (await db2.byProject("versions", p.id)).sort((a, b) => b.created - a.created);
    for (const old of all.slice(30)) await db2.del("versions", old.id);
    return rec;
  },
  async list(pid) {
    return (await db2.byProject("versions", pid)).map(({ json, ...m }) => m).sort((a, b) => b.created - a.created);
  },
  async get(id2) {
    return db2.get("versions", id2);
  },
  remove: (id2) => db2.del("versions", id2)
};
async function storageEstimate() {
  try {
    const e = await navigator.storage.estimate();
    return { used: e.usage || 0, quota: e.quota || 0 };
  } catch {
    return null;
  }
}
async function requestPersist() {
  try {
    return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false;
  } catch {
    return false;
  }
}

// app/js/audio/audiotracks.js
var processor = null;
function setProcessor(fn) {
  processor = fn;
  procCache.clear();
}
var procCache = /* @__PURE__ */ new Map();
var PROC_MAX = 8;
var fxKey = (fx, p) => fx.gate > 1e-3 || fx.pitch > 1e-3 ? `${fx.gate.toFixed(2)}|${fx.pitch.toFixed(2)}` + (fx.pitch > 1e-3 ? `|${p.root}|${p.scale}` : "") : "raw";
function clipBuffer(take, track2, project, ctx) {
  const k = fxKey(track2.fx, project);
  const raw = takes.buffer(take, ctx);
  if (k === "raw" || !processor) return raw;
  const key = `${take}:${ctx.sampleRate}:${k}`;
  if (procCache.has(key)) {
    const v = procCache.get(key);
    procCache.delete(key);
    procCache.set(key, v);
    return v;
  }
  const job = raw.then((b) => b ? processor(b, track2.fx, project, ctx) : null).catch(() => raw);
  procCache.set(key, job);
  while (procCache.size > PROC_MAX) procCache.delete(procCache.keys().next().value);
  return job;
}
var chains = /* @__PURE__ */ new WeakMap();
function chainFor(bus, track2) {
  if (!chains.has(bus)) chains.set(bus, /* @__PURE__ */ new Map());
  const m = chains.get(bus);
  if (m.has(track2.id)) return m.get(track2.id);
  const ctx = bus.input.context, ch = bus.chan(track2.id, "vocals");
  const input = ctx.createGain();
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 75;
  hp.Q.value = 0.7;
  const low = ctx.createBiquadFilter();
  low.type = "lowshelf";
  low.frequency.value = 220;
  const mid = ctx.createBiquadFilter();
  mid.type = "peaking";
  mid.frequency.value = 2500;
  mid.Q.value = 0.9;
  const high = ctx.createBiquadFilter();
  high.type = "highshelf";
  high.frequency.value = 9e3;
  const comp = ctx.createDynamicsCompressor();
  comp.knee.value = 8;
  comp.attack.value = 5e-3;
  comp.release.value = 0.12;
  const makeup = ctx.createGain();
  [input, hp, low, mid, high, comp, makeup, ch.in].reduce((a, b) => (a.connect(b), b));
  const c = { input, hp, low, mid, high, comp, makeup };
  m.set(track2.id, c);
  return c;
}
function applyTrackFx(bus, track2) {
  const c = chainFor(bus, track2), t = bus.input.context.currentTime, fx = track2.fx;
  const set3 = (p, v) => p.setTargetAtTime(v, t, 0.02);
  set3(c.hp.frequency, track2.kind === "import" ? 20 : 75);
  set3(c.low.gain, fx.low);
  set3(c.mid.gain, fx.mid);
  set3(c.high.gain, fx.high);
  set3(c.comp.threshold, -6 - fx.comp * 26);
  set3(c.comp.ratio, 1 + fx.comp * 5);
  set3(c.makeup.gain, 1 + fx.comp * 0.9);
}
function playClip(ctx, chain3, buf, clip, fx, time, from, out) {
  const end = clip.start + clip.dur;
  if (end <= from || !buf) return;
  const skip = Math.max(0, from - clip.start);
  const when = time + Math.max(0, clip.start - from);
  const dur = Math.min(clip.dur - skip, buf.duration - clip.offset - skip);
  if (dur <= 0) return;
  const voice2 = (rate, pan, gain, delay) => {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    const a = when + delay, f = Math.min(0.012, dur / 4);
    g.gain.setValueAtTime(0, a);
    g.gain.linearRampToValueAtTime(gain, a + f);
    g.gain.setValueAtTime(gain, a + dur / rate - f);
    g.gain.linearRampToValueAtTime(0, a + dur / rate);
    let last = g;
    if (pan) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      last = p;
    }
    s.connect(g);
    last.connect(chain3.input);
    s.start(a, clip.offset + skip, dur);
    out.push(s);
  };
  voice2(1, 0, clip.gain, 0);
  if (fx.double > 0.01) {
    voice2(1.0035, -0.7, clip.gain * fx.double * 0.55, 0.019);
    voice2(0.9965, 0.7, clip.gain * fx.double * 0.55, 0.027);
  }
}
function createAudioLayer() {
  let live = [];
  const bufs = /* @__PURE__ */ new Map();
  async function load2(ctx, p) {
    const jobs = [];
    for (const t of p.audio || []) for (const c of t.clips) {
      const k = fxKey(t.fx, p), sr = ctx.sampleRate, rk = `${c.take}:raw:${sr}`, pk = `${c.take}:${k}:${sr}`;
      if (!bufs.get(rk)) jobs.push(takes.buffer(c.take, ctx).then((b) => {
        bufs.set(rk, b);
      }));
      if (k !== "raw" && processor && !bufs.get(pk)) jobs.push(clipBuffer(c.take, t, p, ctx).then((b) => {
        bufs.set(pk, b);
      }));
    }
    await Promise.all(jobs);
    const keep = /* @__PURE__ */ new Set();
    for (const t of p.audio || []) for (const c of t.clips) {
      keep.add(`${c.take}:raw:${ctx.sampleRate}`);
      keep.add(`${c.take}:${fxKey(t.fx, p)}:${ctx.sampleRate}`);
    }
    for (const key of bufs.keys()) if (key.endsWith(":" + ctx.sampleRate) && !keep.has(key)) bufs.delete(key);
  }
  const get2 = (c, t, p, ctx) => bufs.get(`${c.take}:${fxKey(t.fx, p)}:${ctx.sampleRate}`) || bufs.get(`${c.take}:raw:${ctx.sampleRate}`);
  function schedule(ctx, bus, time, p, fromSec, out) {
    for (const t of p.audio || []) {
      if (!t.clips.length) continue;
      const chain3 = chainFor(bus, t);
      applyTrackFx(bus, t);
      for (const c of t.clips) playClip(ctx, chain3, get2(c, t, p, ctx), c, t.fx, time, fromSec, out);
    }
  }
  return {
    kind: "audio",
    prepare: load2,
    // Re-read buffers after a recording or a clean-up change (call, then the next start uses them).
    refresh: load2,
    applyMix(bus, p) {
      (p.audio || []).forEach((t) => applyTrackFx(bus, t));
    },
    start(ctx, bus, time, p, fromStep) {
      this.stop();
      schedule(ctx, bus, time, p, fromStep * stepDuration(p.bpm), live);
      const sr = ctx.sampleRate;
      if (processor && (p.audio || []).some((t) => fxKey(t.fx, p) !== "raw" && t.clips.some((c) => !bufs.get(`${c.take}:${fxKey(t.fx, p)}:${sr}`)))) load2(ctx, p).catch(() => {
      });
    },
    step() {
    },
    stop() {
      live.forEach((s) => {
        try {
          s.stop();
        } catch {
        }
      });
      live = [];
    },
    async render(oc, obus, p, { t0 }) {
      await load2(oc, p);
      schedule(oc, obus, t0, p, 0, []);
    }
  };
}

// app/js/history.js
function createHistory(limit = 100, now2 = () => Date.now()) {
  let undos = [], redos = [], lastKey = null, lastTime = -Infinity;
  return {
    push(snapshot, key) {
      const t = now2();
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
var set2 = (k, v) => {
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
  load(id2) {
    return parseProject(get("p:" + id2));
  },
  save(p) {
    const ok = set2("p:" + p.id, JSON.stringify(p));
    const idx = storage.index().filter((x) => x.id !== p.id);
    const hits2 = p.patterns[0].map((r) => r.map(Boolean));
    const clips = (p.audio || []).reduce((n, t) => n + t.clips.length, 0);
    idx.unshift({
      id: p.id,
      name: p.name,
      kit: p.kit,
      bpm: p.bpm,
      root: p.root,
      scale: p.scale,
      updated: p.updated,
      created: p.created,
      starter: !!p.starter,
      hits: hits2,
      status: p.status || "draft",
      fav: !!p.fav,
      clips,
      inst: (p.inst || []).length,
      s2b: !!p.s2b
    });
    return set2("index", JSON.stringify(idx)) && ok;
  },
  remove(id2) {
    del("p:" + id2);
    set2("index", JSON.stringify(storage.index().filter((x) => x.id !== id2)));
  },
  current() {
    return get("current");
  },
  setCurrent(id2) {
    set2("current", id2);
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
    set2("pref:" + k, JSON.stringify(v));
  },
  all() {
    return storage.index().map((x) => storage.load(x.id)).filter(Boolean);
  },
  // Albums, EPs and singles: { id, title, type, desc, release, status, songs: [projectId], artwork, created, updated }
  albums() {
    try {
      const a = JSON.parse(get("albums") || "[]");
      return Array.isArray(a) ? a.filter((x) => x && x.id) : [];
    } catch {
      return [];
    }
  },
  saveAlbums(list) {
    return set2("albums", JSON.stringify(list));
  },
  // Song ideas: quick notes not tied to a song. { id, text, created }
  ideas() {
    try {
      const a = JSON.parse(get("ideas") || "[]");
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  },
  saveIdeas(list) {
    return set2("ideas", JSON.stringify(list));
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
  shuffle: ["", '<path d="M3.5 7h3.5c4.5 0 5.5 10 10 10H20"/><path d="M3.5 17h3.5c1.7 0 2.8-1.4 3.8-3.2M14.2 9.6C15 8 16 7 17.5 7H20"/><path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5l2.5 2.5-2.5 2.5"/>'],
  house: ["", '<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/>'],
  music: ["", '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'],
  album: ["", '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"/>'],
  folder: ["", '<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4.5l2 2.5H19A1.5 1.5 0 0 1 20.5 9.5V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/>'],
  pen: ["", '<path d="M4.5 19.5 5.5 15 15.8 4.7a2 2 0 0 1 2.9 0l.6.6a2 2 0 0 1 0 2.9L9 18.5z"/><path d="m14 6.5 3.5 3.5"/>'],
  help: ["", '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6"/><circle cx="12" cy="16.9" r=".6" fill="currentColor"/>'],
  gear: ["", '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6"/>'],
  wave: ["", '<path d="M3.5 12h1.5M7 8v8M10.5 5v14M14 9v6M17.5 7v10M20.5 12h-1"/>'],
  grid: ["", '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'],
  heart: ["", '<path d="M12 19.5s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z"/>'],
  heartfill: ["fill", '<path d="M12 20s-8-4.6-8-10.6A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8 2.8C20 15.4 12 20 12 20z"/>'],
  search: ["", '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'],
  sparkle: ["", '<path d="M12 3.5c.6 4.4 2.1 5.9 6.5 6.5-4.4.6-5.9 2.1-6.5 6.5-.6-4.4-2.1-5.9-6.5-6.5 4.4-.6 5.9-2.1 6.5-6.5z"/><path d="M18.5 15.5c.3 1.9.9 2.5 2.8 2.8-1.9.3-2.5.9-2.8 2.8-.3-1.9-.9-2.5-2.8-2.8 1.9-.3 2.5-.9 2.8-2.8z"/>'],
  pause: ["fill", '<rect x="6.5" y="5.5" width="4" height="13" rx="1.2"/><rect x="13.5" y="5.5" width="4" height="13" rx="1.2"/>'],
  headphones: ["", '<path d="M4.5 16v-3.5a7.5 7.5 0 0 1 15 0V16"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>'],
  scissors: ["", '<circle cx="6.5" cy="7" r="2.5"/><circle cx="6.5" cy="17" r="2.5"/><path d="M8.6 8.4 20 17M8.6 15.6 20 7"/>'],
  piano: ["", '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M8 5v14M12 5v14M16 5v14"/><path d="M6.5 5v8M10 5v8M14.5 5v8" stroke-width="3"/>'],
  layers: ["", '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>'],
  image: ["", '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 3-3 4.5 4.5"/>'],
  text: ["", '<path d="M5 6.5V5h14v1.5M12 5v14M9 19h6"/>'],
  shape: ["", '<circle cx="8" cy="8" r="4.5"/><rect x="11.5" y="11.5" width="9" height="9" rx="1.5"/>'],
  metro: ["", '<path d="M9 3.5h6l3.5 17h-13z"/><path d="m12 15 5-8"/><path d="M7 15.5h10"/>'],
  star: ["", '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>'],
  back: ["", '<path d="M14.5 5.5 8 12l6.5 6.5"/>'],
  clock: ["", '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'],
  cloud: ["", '<path d="M7 18.5a4 4 0 0 1-.6-8 5.5 5.5 0 0 1 10.7-1.4A4.5 4.5 0 0 1 17.5 18.5z"/>'],
  up: ["", '<path d="m6 14.5 6-6 6 6"/>'],
  disk: ["", '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v5h8V4M8 20v-6h8v6"/>']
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
function drag(el2, { get: get2, set: set3, mode = "y", sens = 55e-4, reset, onEnd }) {
  let start = null, lastTap = 0;
  el2.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    el2.setPointerCapture(e.pointerId);
    const now2 = performance.now();
    if (reset != null && now2 - lastTap < 300) {
      set3(reset);
      lastTap = 0;
      return;
    }
    lastTap = now2;
    start = { x: e.clientX, y: e.clientY, v: get2() };
    if (mode === "x") abs(e);
  });
  const abs = (e) => {
    const r = el2.getBoundingClientRect();
    set3(clamp2((e.clientX - r.left) / r.width, 0, 1));
  };
  el2.addEventListener("pointermove", (e) => {
    if (!start) return;
    if (mode === "x") return abs(e);
    const r = el2.getBoundingClientRect();
    const d = mode === "fader" ? (start.y - e.clientY) / Math.max(40, r.height - 22) : (start.y - e.clientY) * sens * (e.shiftKey ? 0.25 : 1);
    set3(clamp2(start.v + d, 0, 1));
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
function knob(el2, { label, get: get2, set: set3, fmt: fmt2 = (v) => Math.round(v * 100), color = "#eef0f4", reset = null, onEnd }) {
  el2.classList.add("knob");
  el2.innerHTML = `<span class="kl">${esc(label)}</span><div class="kk"></div><span class="kv"></span>`;
  const kk = el2.querySelector(".kk"), kv = el2.querySelector(".kv");
  const paint = () => {
    const v = get2();
    kk.innerHTML = arc(v, typeof color === "function" ? color() : color);
    kv.textContent = fmt2(v);
  };
  el2.setAttribute("role", "slider");
  el2.setAttribute("aria-label", label);
  el2.tabIndex = 0;
  drag(el2, { get: get2, set: (v) => {
    set3(v);
    paint();
  }, reset, onEnd });
  el2.addEventListener("keydown", (e) => {
    const d = { ArrowUp: 0.02, ArrowRight: 0.02, ArrowDown: -0.02, ArrowLeft: -0.02 }[e.key];
    if (d) {
      e.preventDefault();
      set3(clamp2(get2() + d, 0, 1));
      paint();
      onEnd && onEnd();
    }
  });
  paint();
  return { paint };
}
function slider(el2, { get: get2, set: set3, color, onEnd }) {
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
    set3(v);
    paint();
  }, onEnd });
  el2.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[e.key];
    if (d) {
      e.preventDefault();
      set3(clamp2(get2() + d, 0, 1));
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

// app/js/ui/beat.js
init_theory();

// app/js/generator.js
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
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
var R = (rng2) => ({
  pick: (a) => a[Math.floor(rng2() * a.length) % a.length],
  chance: (p) => rng2() < p
});
function hats(kind, r, soft) {
  const out = empty();
  const set3 = (i, v, roll = 1) => {
    out[i] = newStep({ v: +(v * soft).toFixed(2), r: roll });
  };
  if (kind === "house") {
    for (let i = 1; i < 16; i += 2) set3(i, r.chance(0.3) ? 0.7 : 0.45);
    return out;
  }
  if (kind === "sixteenths") {
    for (let i = 0; i < 16; i++) if (!(i % 2) || r.chance(0.7)) set3(i, i % 2 ? 0.5 : 0.8);
    return out;
  }
  if (kind === "swing8") {
    for (let i = 0; i < 16; i += 2) set3(i, i % 4 ? 0.6 : 0.85);
    for (const i of [7, 15, 11]) if (r.chance(0.3)) set3(i, 0.4);
    return out;
  }
  if (kind === "drill") {
    for (const i of [0, 3, 6, 8, 11, 14]) set3(i, 0.8);
    for (const i of [5, 13, 15]) if (r.chance(0.5)) set3(i, 0.7, r.pick([2, 3, 3]));
    return out;
  }
  for (let i = 0; i < 16; i += 2) set3(i, 0.8);
  for (const i of [3, 7, 11, 13, 14, 15]) {
    if (r.chance(0.32)) set3(i, 0.7, r.pick([1, 2, 3, 3, 4]));
  }
  return out;
}
function bassFromKick(kick2, palette, slide, r) {
  const out = empty();
  let first = true;
  kick2.forEach((k, i) => {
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
  const set3 = (i, v) => {
    out[i] = newStep({ v: +(v * soft).toFixed(2) });
  };
  if (kind === "shaker") {
    for (let i = 1; i < 16; i += 2) set3(i, 0.45);
    return out;
  }
  if (kind === "conga") {
    for (const i of [3, 6, 11, 13]) if (r.chance(0.7)) set3(i, 0.65);
    return out;
  }
  const spots = [3, 7, 11, 14, 15];
  for (const i of spots) if (r.chance(0.35)) set3(i, 0.5);
  if (!out.some(Boolean)) set3(r.pick(spots), 0.5);
  return out;
}
function inspirePattern(kit, rng2 = Math.random) {
  const st = STYLES[kit] || STYLES.trap;
  const r = R(rng2);
  const soft = st.soft || 1;
  const kick2 = row(r.pick(st.kick), soft);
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
    kick2,
    row(r.pick(st.snare), soft),
    row(r.pick(st.clap), soft),
    h,
    oh,
    perc(st.perc, r, soft),
    bassFromKick(kick2, st.bass, st.slide, r),
    keys(st.keys, r, soft)
  ];
}
function inspireTrack(kit, ti, pattern, rng2 = Math.random) {
  if (ti === 6) {
    const st = STYLES[kit] || STYLES.trap;
    const kick2 = pattern[0].some(Boolean) ? pattern[0] : row(st.kick[0]);
    return bassFromKick(kick2, st.bass, st.slide, R(rng2));
  }
  return inspirePattern(kit, rng2)[ti];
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
    if (!app.engine.playing && lastCur.length) {
      lastCur.forEach((c) => c.classList.remove("cur"));
      lastCur = [];
    }
    const p = app.p, pat2 = p.patterns[app.ui.pattern], ti = app.ui.track, mt = p.mix.tracks;
    const anySolo2 = mt.some((t) => t.solo);
    const silent = (i) => mt[i].mute || anySolo2 && !mt[i].solo;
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
    const bar2 = $(".trkbar", el2);
    bar2.style.setProperty("--c", color);
    $(".who b", bar2).textContent = TRACKS[ti].name;
    $(".who small", bar2).textContent = voiceName(ti);
    $(".who .led", bar2).style.setProperty("--c", color);
    $("[data-act=mute]", bar2).classList.toggle("on", mt[ti].mute);
    $("[data-act=solo]", bar2).classList.toggle("on", mt[ti].solo);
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
  let active2 = false, trail = [], raf2 = 0;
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
    if (active2 && trail.length > 1) {
      g2.strokeStyle = "rgba(170,140,255,.55)";
      g2.lineWidth = 10;
      g2.lineCap = "round";
      g2.lineJoin = "round";
      g2.beginPath();
      trail.forEach(([a, b], i) => i ? g2.lineTo(a, b) : g2.moveTo(a, b));
      g2.stroke();
    }
    if (active2 || trail.length) raf2 = requestAnimationFrame(draw);
    if (!active2) trail.shift();
  };
  xy.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    app.engine.unlock();
    xy.setPointerCapture(e.pointerId);
    active2 = true;
    trail = [];
    xy.classList.add("act");
    move(e);
    cancelAnimationFrame(raf2);
    draw();
  });
  xy.addEventListener("pointermove", (e) => {
    if (active2) move(e);
  });
  const xyUp = () => {
    if (!active2) return;
    active2 = false;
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
var KIND = { lead: "Lead vocal", double: "Double", harmony: "Harmony", bgv: "Backing vocal", import: "Imported", other: "Audio" };
function mountMix(el2) {
  el2.innerHTML = `
    <div class="master">
      <div data-k="reverb"></div><div data-k="delay"></div><div data-k="punch"></div><div data-k="tone"></div><div data-k="master"></div>
      <div class="mmeter" aria-hidden="true"><i></i></div>
    </div>
    <div class="mgroups">
      <div class="mg"><span><b>Music</b><small>Beat and instruments</small></span><div class="gsl" data-g="music"></div><em class="num"></em></div>
      <div class="mg"><span><b>Vocals</b><small>Vocals and audio clips</small></span><div class="gsl" data-g="vocals"></div><em class="num"></em></div>
    </div>
    <div class="strips">${TRACKS.map((t, i) => `
      <div class="strip" style="--c:${t.color}">
        <button class="sh" data-t="${i}"><i class="led on"></i><span>${t.name}</span>${icon("sliders")}</button>
        <div class="kpan"></div>
        <div class="fader" data-t="${i}" role="slider" aria-label="${t.name} volume" tabindex="0"><div class="groove"><div class="fill"></div><div class="cap"></div></div><div class="tmeter"><i></i></div></div>
        <div class="ms"><button class="m" data-t="${i}">M</button><button class="s" data-t="${i}">S</button></div>
      </div>`).join("")}<div class="xstrips"></div></div>`;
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
  const groupSliders = ["music", "vocals"].map((g) => {
    const box = $(`[data-g=${g}]`, el2), out = box.nextElementSibling;
    const paintOut = () => {
      out.textContent = Math.round(app.p.groups[g] * 100) + "%";
    };
    const s = slider(box, {
      color: g === "music" ? "#45b8ff" : "#ff62b6",
      get: () => app.p.groups[g] / 1.2,
      set: (v) => {
        app.commit((p) => {
          p.groups[g] = Math.abs(v * 1.2 - 1) < 0.03 ? 1 : v * 1.2;
        }, { key: "grp" + g, mix: true, silent: true });
        paintOut();
      }
    });
    box.setAttribute("aria-label", g === "music" ? "Music level" : "Vocals level");
    return () => {
      s.paint();
      paintOut();
    };
  });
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
  const faders = strips.map((s, i) => fader($(".fader", s), () => app.p.mix.tracks[i], "vol" + i, [0.9, 0.78, 0.7, 0.58, 0.5, 0.55, 0.85, 0.62][i]));
  const xbox = $(".xstrips", el2);
  let xsig = "", xs = [];
  const findTrack = (kind, id2) => (kind === "inst" ? app.p.inst : app.p.audio).find((t) => t.id === id2);
  function buildExtra() {
    const p = app.p;
    const items = [
      ...p.inst.map((t, i) => ({ kind: "inst", id: t.id, name: t.name, sub: "Instrument", color: INST_COLORS[i % INST_COLORS.length] })),
      ...p.audio.map((t, i) => ({ kind: "audio", id: t.id, name: t.name, sub: KIND[t.kind] || "Audio", color: VOCAL_COLORS[i % VOCAL_COLORS.length] }))
    ];
    const s = items.map((x) => x.kind + x.id + x.name + x.color).join("|");
    if (s === xsig) return;
    xsig = s;
    let lastKind = "beat";
    xbox.innerHTML = items.map((x) => {
      const div = x.kind !== lastKind ? `<div class="sdiv" aria-hidden="true"><span>${x.kind === "inst" ? "Instruments" : "Vocals"}</span></div>` : "";
      lastKind = x.kind;
      return `${div}<div class="strip x" style="--c:${x.color}" data-kind="${x.kind}" data-id="${x.id}">
        <button class="sh" data-open><i class="led on"></i><span>${esc(x.name)}</span><small>${x.sub}</small></button>
        <div class="kpan"></div>
        <div class="fader" role="slider" aria-label="${esc(x.name)} volume" tabindex="0"><div class="groove"><div class="fill"></div><div class="cap"></div></div><div class="tmeter"><i></i></div></div>
        <div class="ms"><button class="m">M</button><button class="s">S</button></div>
      </div>`;
    }).join("");
    xs = $$(".strip.x", xbox).map((s2) => {
      const kind = s2.dataset.kind, id2 = s2.dataset.id, get2 = () => findTrack(kind, id2) || { vol: 0, pan: 0 };
      const color = s2.style.getPropertyValue("--c");
      const pk = knob($(".kpan", s2), {
        label: "Pan",
        get: () => (get2().pan + 1) / 2,
        reset: 0.5,
        color,
        set: (v) => app.commit(() => {
          const t = findTrack(kind, id2);
          if (t) t.pan = Math.abs(v - 0.5) < 0.02 ? 0 : v * 2 - 1;
        }, { key: "xpan" + id2, mix: true, silent: true }),
        fmt: (v) => {
          const x = Math.round((v * 2 - 1) * 50);
          return x === 0 ? "C" : x < 0 ? "L" + -x : "R" + x;
        }
      });
      $(".kpan", s2).classList.add("sm");
      const fp = fader($(".fader", s2), get2, "xvol" + id2, kind === "inst" ? 0.72 : 0.8);
      return { s: s2, kind, id: id2, get: get2, paint: () => {
        pk.paint();
        fp();
      }, meter: $(".tmeter i", s2) };
    });
  }
  function fader(f, get2, key, reset) {
    const paint = () => {
      const v = get2().vol;
      $(".fill", f).style.height = v * 100 + "%";
      $(".cap", f).style.bottom = v * 100 + "%";
      f.setAttribute("aria-valuenow", Math.round(v * 100));
    };
    const set3 = (v) => {
      app.commit(() => {
        get2().vol = v;
      }, { key, mix: true, silent: true });
      paint();
    };
    drag(f, { mode: "fader", get: () => get2().vol, reset, set: set3 });
    f.addEventListener("keydown", (e) => {
      const d = { ArrowUp: 0.03, ArrowDown: -0.03 }[e.key];
      if (d) {
        e.preventDefault();
        set3(Math.min(1, Math.max(0, get2().vol + d)));
      }
    });
    return paint;
  }
  el2.addEventListener("click", (e) => {
    const x = e.target.closest(".strip.x");
    if (x) {
      const kind = x.dataset.kind, id2 = x.dataset.id;
      if (e.target.closest("[data-open]")) {
        if (kind === "inst") {
          app.ui.instSel = id2;
          return app.openSheet("insttrack", { id: id2 });
        }
        return app.go("studio");
      }
      const b2 = e.target.closest(".ms button");
      if (!b2) return;
      const k2 = b2.classList.contains("m") ? "mute" : "solo";
      return app.commit(() => {
        const t = findTrack(kind, id2);
        if (t) t[k2] = !t[k2];
      }, { mix: true });
    }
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
  const buf = new Float32Array(256);
  const rms = (an) => {
    an.getFloatTimeDomainData(buf);
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    return Math.sqrt(s / buf.length);
  };
  let raf2 = 0;
  const visible = () => app.ui.section === "beat" && app.ui.tab === "mix";
  const meters = () => {
    const lv = app.engine.levels();
    if (lv) {
      lv.tracks.forEach((v, i) => {
        tm[i].style.height = Math.min(100, Math.sqrt(v) * 160) + "%";
      });
      mm.style.height = Math.min(100, Math.sqrt(lv.master) * 140) + "%";
      const bus = app.engine.bus;
      xs.forEach((x) => {
        const c = bus.chans.get(x.id);
        x.meter.style.height = c ? Math.min(100, Math.sqrt(rms(c.meter)) * 160) + "%" : "0%";
      });
    }
    if (visible()) raf2 = requestAnimationFrame(meters);
  };
  function update() {
    buildExtra();
    masterKnobs.forEach((k) => k.paint());
    groupSliders.forEach((g) => g());
    panKnobs.forEach((k) => k.paint());
    faders.forEach((f) => f());
    const mt = app.p.mix.tracks;
    strips.forEach((s, i) => {
      $(".m", s).classList.toggle("on", mt[i].mute);
      $(".s", s).classList.toggle("on", mt[i].solo);
    });
    xs.forEach((x) => {
      const t = x.get();
      x.paint();
      $(".m", x.s).classList.toggle("on", !!t.mute);
      $(".s", x.s).classList.toggle("on", !!t.solo);
    });
    cancelAnimationFrame(raf2);
    if (visible()) raf2 = requestAnimationFrame(meters);
  }
  return { update, hide() {
    cancelAnimationFrame(raf2);
  } };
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
      if (app.p.song.length >= 160) return toast("Songs can be up to 160 blocks");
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
      let hits2 = 0;
      TRACKS.forEach((t, ti) => pat2[ti].forEach((s, si) => {
        cellsEl[ti * 16 + si].classList.toggle("on", !!s);
        if (s) hits2++;
      }));
      $("small", c).textContent = hits2 ? `${hits2} hits` : "Empty";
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
init_theory();

// app/js/ui/backup.js
var safeName = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "").trim() || "Song";
var dateStamp = (d = /* @__PURE__ */ new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
var fmtBytes = (n) => n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : n >= 1e6 ? (n / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1e3)) + " KB";
function getSong(id2) {
  if (app.p && id2 === app.p.id) return app.p;
  return storage.load(id2);
}
function editSong(id2, fn, o = {}) {
  if (app.p && id2 === app.p.id) {
    app.commit(fn, { silent: true, ...o });
    app.flushSave();
    return app.p;
  }
  const p = storage.load(id2);
  if (!p) return null;
  fn(p);
  delete p.starter;
  p.updated = Date.now();
  storage.save(p);
  return p;
}
function duplicateSong(id2) {
  if (app.p && id2 === app.p.id) app.flushSave();
  const src = getSong(id2);
  if (!src) return null;
  const c = cloneProject(src);
  c.id = newProject().id;
  c.name = (src.name + " copy").slice(0, 40);
  c.created = c.updated = Date.now();
  c.status = "draft";
  c.fav = false;
  delete c.starter;
  storage.save(c);
  return c;
}
function designBlobs(design) {
  const out = [];
  if (design && design.bg && typeof design.bg.image === "string") out.push(design.bg.image);
  return out;
}
function usedBlobs() {
  const s = /* @__PURE__ */ new Set();
  storage.all().forEach((p) => p.artwork && designBlobs(p.artwork.design).forEach((b) => s.add(b)));
  storage.albums().forEach((a) => a.artwork && designBlobs(a.artwork.design).forEach((b) => s.add(b)));
  return s;
}
async function deleteSong(id2) {
  const p = getSong(id2);
  if (app.p && id2 === app.p.id) {
    const next = storage.index().find((x) => x.id !== id2);
    const np = next && storage.load(next.id);
    if (np) app.loadProject(np);
    else app.newSong();
  }
  storage.remove(id2);
  const al = storage.albums();
  let changed = false;
  al.forEach((a) => {
    const n = (a.songs || []).filter((s) => s !== id2);
    if (n.length !== (a.songs || []).length) {
      a.songs = n;
      a.updated = Date.now();
      changed = true;
    }
  });
  if (changed) storage.saveAlbums(al);
  try {
    for (const v of await versions.list(id2)) await versions.remove(v.id);
  } catch {
  }
  if (!p) return;
  try {
    const keep = new Set(storage.all().flatMap(projectTakes));
    const mine = new Set(projectTakes(p));
    (await takes.list(id2)).forEach((t) => mine.add(t.id));
    for (const t of mine) if (!keep.has(t)) await takes.remove(t);
  } catch {
  }
  try {
    const keepB = usedBlobs();
    for (const b of designBlobs(p.artwork && p.artwork.design)) if (!keepB.has(b)) await db2.del("blobs", b);
  } catch {
  }
}
async function unusedTakes() {
  const keep = new Set(storage.all().flatMap(projectTakes));
  try {
    for (const v of await db2.all("versions")) {
      const p = parseProject(v.json);
      if (p) projectTakes(p).forEach((t) => keep.add(t));
    }
  } catch {
  }
  return (await takes.list()).filter((t) => !keep.has(t.id));
}
var takeBytes = (t) => Math.round((t.dur || 0) * (t.sr || 44100) * (t.ch || 1) * 2);
async function saveVersion(p, label = "", auto = false) {
  const rec = await versions.save(p, label || (auto ? "Auto-save" : ""));
  if (auto) {
    const autos = (await versions.list(p.id)).filter((v) => v.label === "Auto-save");
    for (const v of autos.slice(20)) await versions.remove(v.id);
  }
  return rec;
}
async function restoreVersion(vid) {
  const v = await versions.get(vid);
  if (!v) throw new Error("That version is gone.");
  const p = parseProject(v.json);
  if (!p) throw new Error("That version couldn't be read.");
  const cur = getSong(p.id);
  if (cur) await saveVersion(cur, "Before restoring");
  p.updated = Date.now();
  if (app.p && p.id === app.p.id) app.loadProject(p);
  else storage.save(p);
  return p;
}
var CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  let c = 4294967295;
  for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ c >>> 8;
  return (c ^ 4294967295) >>> 0;
}
var enc = new TextEncoder();
var dec = new TextDecoder();
function zipWriter() {
  const parts = [], central = [];
  let offset = 0;
  const d = /* @__PURE__ */ new Date();
  const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1;
  const date = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
  return {
    get count() {
      return central.length;
    },
    // data: Uint8Array, ArrayBuffer or string. It is copied into a Blob, so the caller can let go of it.
    add(name, data) {
      const u8 = typeof data === "string" ? enc.encode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
      const nm = enc.encode(name), crc = crc32(u8), size = u8.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 67324752, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 2048, true);
      h.setUint16(8, 0, true);
      h.setUint16(10, time, true);
      h.setUint16(12, date, true);
      h.setUint32(14, crc, true);
      h.setUint32(18, size, true);
      h.setUint32(22, size, true);
      h.setUint16(26, nm.length, true);
      h.setUint16(28, 0, true);
      parts.push(h.buffer, nm, new Blob([u8]));
      central.push({ nm, crc, size, offset });
      offset += 30 + nm.length + size;
    },
    blob() {
      const cp = [];
      let cs = 0;
      for (const c of central) {
        const h = new DataView(new ArrayBuffer(46));
        h.setUint32(0, 33639248, true);
        h.setUint16(4, 20, true);
        h.setUint16(6, 20, true);
        h.setUint16(8, 2048, true);
        h.setUint16(10, 0, true);
        h.setUint16(12, time, true);
        h.setUint16(14, date, true);
        h.setUint32(16, c.crc, true);
        h.setUint32(20, c.size, true);
        h.setUint32(24, c.size, true);
        h.setUint16(28, c.nm.length, true);
        h.setUint32(42, c.offset, true);
        cp.push(h.buffer, c.nm);
        cs += 46 + c.nm.length;
      }
      const e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 101010256, true);
      e.setUint16(8, central.length, true);
      e.setUint16(10, central.length, true);
      e.setUint32(12, cs, true);
      e.setUint32(16, offset, true);
      return new Blob([...parts, ...cp, e.buffer], { type: "application/zip" });
    }
  };
}
async function readZip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 101010256) {
    e = i;
    break;
  }
  if (e < 0) throw new Error("not a zip");
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const out = /* @__PURE__ */ new Map();
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 33639248) throw new Error("bad zip");
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
    const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
    let data = u8.subarray(start, start + csize);
    if (method === 8) data = await inflate(data);
    else if (method !== 0) throw new Error("This zip uses a kind of compression BiggieBeats cannot open.");
    out.set(name, data);
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function inflate(u8) {
  if (!window.DecompressionStream) throw new Error("This zip was compressed, and this browser cannot unpack it.");
  const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
var own = (u8) => u8.slice().buffer;
var peaksI16 = (pcm, n = 2e3) => {
  const out = new Float32Array(n), size = Math.max(1, Math.floor(pcm.length / n));
  for (let i = 0; i < n; i++) {
    let m = 0;
    const a = i * size, b = Math.min(pcm.length, a + size);
    for (let j = a; j < b; j += 2) {
      const v = Math.abs(pcm[j]);
      if (v > m) m = v;
    }
    out[i] = m / 32768;
  }
  return out;
};
async function makeBackup(onProgress = () => {
}) {
  app.flushSave();
  const z = zipWriter();
  const projects = storage.all(), albums = storage.albums();
  const meta2 = { app: "BiggieBeats", v: 2, saved: Date.now(), projects, albums, ideas: storage.ideas(), sounds: [], takes: [], blobs: [] };
  onProgress(0.05, "Your sounds");
  for (const s of await sounds.list()) {
    const r = await sounds.get(s.id);
    if (!r || !r.data) continue;
    const file = `sounds/${r.id}.wav`;
    z.add(file, r.data);
    meta2.sounds.push({ id: r.id, name: r.name, seconds: r.seconds, created: r.created, file });
  }
  const used = [...new Set(projects.flatMap(projectTakes))];
  let i = 0;
  for (const id2 of used) {
    onProgress(0.1 + 0.8 * (i++ / Math.max(1, used.length)), "Recordings");
    const r = await db2.get("takes", id2);
    if (!r || !r.pcm) continue;
    const files = r.pcm.map((c, k) => {
      const f = `takes/${r.id}-${k}.pcm`;
      z.add(f, new Uint8Array(c.buffer, c.byteOffset, c.byteLength));
      return f;
    });
    meta2.takes.push({ id: r.id, project: r.project, name: r.name, kind: r.kind, sr: r.sr, created: r.created, dur: r.dur, ch: r.ch, files });
  }
  onProgress(0.92, "Artwork");
  const bl = /* @__PURE__ */ new Set();
  projects.forEach((p) => p.artwork && designBlobs(p.artwork.design).forEach((b) => bl.add(b)));
  albums.forEach((a) => a.artwork && designBlobs(a.artwork.design).forEach((b) => bl.add(b)));
  for (const id2 of bl) {
    const r = await db2.get("blobs", id2);
    if (!r) continue;
    const data = r.data instanceof Blob ? await r.data.arrayBuffer() : r.data;
    const file = `blobs/${r.id}`;
    z.add(file, data);
    meta2.blobs.push({ id: r.id, type: r.type, created: r.created, file });
  }
  z.add("backup.json", JSON.stringify(meta2));
  onProgress(1, "Done");
  return { blob: z.blob(), songs: projects.length, recordings: meta2.takes.length, name: `BiggieBeats backup ${dateStamp()}.zip` };
}
async function restoreBackup(file, onProgress = () => {
}) {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  let files = null, meta2;
  try {
    if (head[0] === 80 && head[1] === 75) {
      files = await readZip(buf);
      meta2 = JSON.parse(dec.decode(files.get("backup.json") || new Uint8Array()));
    } else meta2 = JSON.parse(dec.decode(buf));
  } catch (e) {
    throw new Error(e && /compress/.test(e.message) ? e.message : "That file isn't a BiggieBeats backup.");
  }
  if (!meta2 || !Array.isArray(meta2.projects)) throw new Error("That file isn't a BiggieBeats backup.");
  const got = (f) => files && f && files.get(f) || null;
  onProgress(0.1, "Sounds");
  for (const s of meta2.sounds || []) {
    if (!s || !s.id) continue;
    const data = s.b64 ? b64ToBuf(s.b64) : got(s.file) ? own(got(s.file)) : null;
    if (data) await sounds.put({ id: s.id, name: s.name, seconds: s.seconds, created: s.created, data });
  }
  const tk = meta2.takes || [];
  for (let i = 0; i < tk.length; i++) {
    onProgress(0.15 + 0.7 * (i / tk.length), "Recordings");
    const t = tk[i];
    if (!t || !t.id || !Array.isArray(t.files)) continue;
    const pcm = t.files.map((f) => got(f)).filter(Boolean).map((u) => new Int16Array(own(u)));
    if (!pcm.length) continue;
    await db2.put("takes", {
      id: t.id,
      project: t.project || null,
      name: t.name || "Take",
      kind: t.kind || "vocal",
      sr: t.sr,
      created: t.created || Date.now(),
      dur: pcm[0].length / t.sr,
      ch: pcm.length,
      pcm,
      peaks: peaksI16(pcm[0])
    });
    takes.forget(t.id);
  }
  for (const b of meta2.blobs || []) {
    const u = got(b && b.file);
    if (u) await db2.put("blobs", { id: b.id, type: b.type, data: own(u), created: b.created || Date.now() });
  }
  onProgress(0.9, "Songs");
  let n = 0;
  const ids = /* @__PURE__ */ new Set();
  for (const raw of meta2.projects) {
    const p = parseProject(raw);
    if (p) {
      storage.save(p);
      ids.add(p.id);
      n++;
    }
  }
  if (Array.isArray(meta2.albums)) {
    const al = storage.albums(), byId = new Map(al.map((a) => [a.id, a]));
    meta2.albums.forEach((a) => {
      if (a && a.id) byId.set(a.id, a);
    });
    storage.saveAlbums([...byId.values()]);
  }
  if (Array.isArray(meta2.ideas)) {
    const cur = storage.ideas(), seen = new Set(cur.map((x) => x.id));
    storage.saveIdeas([...cur, ...meta2.ideas.filter((x) => x && x.id && !seen.has(x.id))]);
  }
  await app.refreshSounds();
  if (app.p && ids.has(app.p.id)) {
    const p = storage.load(app.p.id);
    if (p) app.loadProject(p);
  }
  onProgress(1, "Done");
  return { songs: n, recordings: tk.length, albums: (meta2.albums || []).length, v: meta2.v || 1 };
}
function pickFile(accept) {
  return new Promise((res) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = accept;
    inp.onchange = () => res(inp.files[0] || null);
    inp.click();
  });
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
var safeName2 = (s) => s.replace(/[\\/:*?"<>|]+/g, "").trim() || "Beat";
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
    const id2 = a.dataset.id;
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
        if (id2 !== app.p.id) {
          const p = storage.load(id2);
          if (p) app.loadProject(p);
        }
        app.closeSheet();
        break;
      }
      case "more":
        openId = openId === id2 ? null : id2;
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
        if (id2 === app.p.id) app.commit((p) => {
          p.name = name;
        });
        else {
          const p = storage.load(id2);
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
        const src = id2 === app.p.id ? app.p : storage.load(id2);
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
        await deleteSong(id2);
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
  toast("Making your backup...");
  try {
    const r = await makeBackup();
    if (await shareFile(r.blob, r.name)) storage.setPref("lastBackup", Date.now());
  } catch {
    toast("The backup didn't work. Try again.");
  }
}
async function restore(done) {
  const f = await pickFile(".zip,.json,application/zip,application/json");
  if (!f) return;
  try {
    const r = await restoreBackup(f);
    toast(`Restored ${r.songs} song${r.songs === 1 ? "" : "s"}`);
    done && done();
  } catch (e) {
    toast(e && e.message || "That file isn't a BiggieBeats backup.");
  }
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
      const now2 = performance.now();
      taps = taps.filter((x) => now2 - x < 2500);
      taps.push(now2);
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
    Object.entries(K2).forEach(([k, [label, setter, get2, fmt2, reset]]) => knob($(`[data-k=${k}]`, b), {
      label,
      get: get2,
      fmt: fmt2,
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
  let mr = null, stream = null, chunks = [], timer = 0, raf2 = 0, blob = null, t0 = 0;
  const cleanup = () => {
    cancelAnimationFrame(raf2);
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
      stream = await openMicStream({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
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
      raf2 = requestAnimationFrame(meter);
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
      const bar2 = $(".prog i", b);
      bar2.parentNode.classList.add("on");
      try {
        result = await app.engine.exportWav(cloneProject(app.p), { length: len, pattern: app.ui.pattern }, (f) => {
          bar2.style.width = f * 100 + "%";
        });
        bar2.style.width = "100%";
        setTimeout(draw, 200);
      } catch {
        toast("Something went wrong bouncing the beat. Try again.");
        a.disabled = false;
        a.lastChild.textContent = "Bounce beat";
        bar2.parentNode.classList.remove("on");
        bar2.style.width = "0";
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
    if (a.dataset.a === "save") shareFile(result.blob, `${safeName2(app.p.name)} (${app.p.bpm} BPM).wav`);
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

// app/js/ui/sections.js
var SECTIONS = [
  { id: "home", label: "Home", icon: "house" },
  { id: "songs", label: "My Songs", icon: "music" },
  { id: "albums", label: "My Albums", icon: "album" },
  { id: "studio", label: "Recording Studio", short: "Studio", icon: "mic", workspace: true },
  { id: "beat", label: "Beat Maker", short: "Beat", icon: "beat", workspace: true },
  { id: "sing", label: "Sing-to-Beat", short: "Sing", icon: "sparkle", workspace: true },
  { id: "sounds", label: "Sound Library", short: "Sounds", icon: "wave" },
  { id: "projects", label: "Projects", icon: "folder" },
  { id: "lyrics", label: "Lyrics & Artwork", short: "Lyrics", icon: "pen" },
  { id: "settings", label: "Settings", icon: "gear" },
  { id: "guide", label: "How to use", short: "Guide", icon: "help" }
];
var SECTION = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));
var BOTTOM = ["home", "beat", "studio", "sing"];
var BEAT_TABS = ["beat", "pads", "keys", "mix", "song"];

// app/js/ui/page.js
function pageHead(title, sub = "", actions = "") {
  return `<header class="pagehead"><div><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ""}</div><div class="pa">${actions}</div></header>`;
}
var ago2 = (t) => {
  const s = (Date.now() - t) / 1e3;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(t).toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" });
};
var fmtDate = (t) => new Date(t).toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" });
var fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
function artThumb(p, size = 56) {
  if (p.artwork && p.artwork.thumb) return `<img class="art" src="${p.artwork.thumb}" width="${size}" height="${size}" alt="">`;
  const cols = ["#ff5a3c", "#ffad1f", "#93e04e", "#45b8ff", "#9a7bff", "#ff62b6"];
  let h = 0;
  for (const c of p.id || "x") h = h * 31 + c.charCodeAt(0) >>> 0;
  const a = cols[h % cols.length], b = cols[(h >>> 3) % cols.length];
  return `<span class="art gen" style="--a:${a};--b:${b};width:${size}px;height:${size}px">${icon("music")}</span>`;
}
function empty2(iconName, title, text, actions = "") {
  return `<div class="empty">${icon(iconName)}<b>${esc(title)}</b><p>${text}</p>${actions}</div>`;
}

// app/js/ui/home.js
var hello = () => {
  const h = (/* @__PURE__ */ new Date()).getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
};
function mountHome(el2) {
  el2.innerHTML = '<div class="scroll-y home"></div>';
  const root = el2.firstChild;
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act], [data-go], [data-open], [data-album]");
    if (!b) return;
    if (b.dataset.go) return app.go(b.dataset.go);
    if (b.dataset.open) {
      const p = storage.load(b.dataset.open);
      if (p) {
        app.loadProject(p);
        app.go("beat");
      }
      return;
    }
    if (b.dataset.album) {
      app.ui.openAlbum = b.dataset.album;
      return app.go("albums");
    }
    const a = b.dataset.act;
    if (a === "new") app.openSheet("newsong");
    if (a === "record") app.go("studio");
    if (a === "beat") app.go("beat");
    if (a === "sing") app.go("sing");
  });
  function update() {
    const all = storage.index(), mine = all.filter((x) => !x.starter), idx = (mine.length ? mine : all).slice(0, 8);
    const recorded = storage.index().filter((x) => x.clips > 0).slice(0, 6);
    const albums = storage.albums().sort((a, b) => b.updated - a.updated).slice(0, 6);
    const load2 = (x) => storage.load(x.id);
    const card = (x) => {
      const p = load2(x);
      if (!p) return "";
      return `<button class="rcard" data-open="${p.id}">${artThumb(p, 64)}<b>${esc(p.name)}</b><small>${ago2(p.updated)}</small></button>`;
    };
    root.innerHTML = `
      <section class="hero">
        <p class="eyebrow">${hello()}</p>
        <h1>Let's make something<br>that sounds like <em>you</em>.</h1>
        <button class="cur" data-open="${app.p.id}">${artThumb(app.p, 44)}<span><small>Keep working on</small><b>${esc(app.p.name)}</b></span>${icon("right")}</button>
      </section>
      <section class="starts">
        <button class="start s-new" data-act="new">${icon("plus")}<b>Create New Song</b><small>Start fresh</small></button>
        <button class="start s-rec" data-act="record">${icon("mic")}<b>Record Vocals</b><small>Recording Studio</small></button>
        <button class="start s-beat" data-act="beat">${icon("beat")}<b>Make a Beat</b><small>Beat Maker</small></button>
        <button class="start s-sing" data-act="sing">${icon("sparkle")}<b>Sing-to-Beat</b><small>Sing first, get a beat</small></button>
      </section>
      <div class="sec-h"><h3>Recent projects</h3><button class="link" data-go="projects">See all</button></div>
      <div class="rrow">${idx.length ? idx.map(card).join("") : '<p class="hint">Songs you make show up here.</p>'}</div>
      <div class="sec-h"><h3>Recently recorded</h3><button class="link" data-go="songs">My Songs</button></div>
      <div class="rrow">${recorded.length ? recorded.map(card).join("") : '<p class="hint">Record vocals in the Studio and they show up here.</p>'}</div>
      <div class="sec-h"><h3>Recent albums</h3><button class="link" data-go="albums">My Albums</button></div>
      <div class="rrow">${albums.length ? albums.map((a) => `<button class="rcard" data-album="${a.id}">${a.artwork && a.artwork.thumb ? `<img class="art" src="${a.artwork.thumb}" width="64" height="64" alt="">` : `<span class="art gen" style="--a:#9a7bff;--b:#ff62b6;width:64px;height:64px">${icon("album")}</span>`}<b>${esc(a.title)}</b><small>${a.type === "ep" ? "EP" : a.type === "single" ? "Single" : "Album"}</small></button>`).join("") : '<p class="hint">Group your songs into an album, EP or single.</p>'}</div>
      <div class="sec-h"><h3>Everything</h3></div>
      <div class="quick">${SECTIONS.filter((s) => s.id !== "home").map((s) => `<button data-go="${s.id}">${icon(s.icon)}<span>${esc(s.label)}</span></button>`).join("")}</div>`;
  }
  return { update };
}

// app/js/ui/artwork.js
var FONTS = {
  archivo: { name: "Archivo", css: "Archivo, system-ui, sans-serif" },
  serif: { name: "Serif", css: 'Georgia, "Times New Roman", Times, serif' },
  mono: { name: "Mono", css: '"SF Mono", Menlo, Consolas, "Courier New", monospace' },
  hand: { name: "Handwritten", css: '"Bradley Hand", "Segoe Print", "Marker Felt", "Comic Sans MS", cursive' }
};
var COLORS = ["#ffffff", "#0b0c0f", "#ff5a3c", "#ffad1f", "#ffe04a", "#93e04e", "#2fd6b5", "#45b8ff", "#9a7bff", "#ff62b6", "#f4d9b0", "#7a5c3e"];
var LOOKS = {
  Sunset: ["gradient", "#ff5a3c", "#ffad1f", 160],
  Neon: ["gradient", "#9a7bff", "#ff62b6", 135],
  Ocean: ["gradient", "#0d3b66", "#2fd6b5", 150],
  Night: ["gradient", "#07080b", "#2b2f66", 180],
  Sky: ["gradient", "#45b8ff", "#eaf6ff", 180],
  Gold: ["gradient", "#2a1d08", "#ffd76a", 135],
  Forest: ["gradient", "#0b2e22", "#93e04e", 160],
  Mono: ["color", "#141519", "#141519", 0]
};
var GRAPHICS = {
  cross: { name: "Cross", d: "M10.2 2h3.6v6.2H20v3.6h-6.2V22h-3.6V11.8H4V8.2h6.2z" },
  heart: { name: "Heart", d: "M12 21s-8.5-5-8.5-11.2A4.8 4.8 0 0 1 12 6.7a4.8 4.8 0 0 1 8.5 3.1C20.5 16 12 21 12 21z" },
  crown: { name: "Crown", d: "M3 17.5 2 6.5l5.5 4L12 3.5l4.5 7 5.5-4-1 11zM3 19h18v2.5H3z" },
  note: { name: "Music", d: "M8 4.8 20 2.5v13a3 3 0 1 1-2-2.8V7.3l-8 1.6v9.6a3 3 0 1 1-2-2.8z" },
  mic: { name: "Mic", d: "M12 2a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-7 0v-6A3.5 3.5 0 0 1 12 2zM5.5 11h1.6a4.9 4.9 0 0 0 9.8 0h1.6a6.5 6.5 0 0 1-5.7 6.45V20h3v2H8.2v-2h3v-2.55A6.5 6.5 0 0 1 5.5 11z" },
  phones: { name: "Headphones", d: "M4 14v-2a8 8 0 0 1 16 0v2h-2v-2a6 6 0 0 0-12 0v2zM3 14h4.5v7H5a2 2 0 0 1-2-2zM16.5 14H21v5a2 2 0 0 1-2 2h-2.5z" },
  sparkle: { name: "Sparkle", d: "M12 1.5c.9 6.2 3.3 8.6 9.5 9.5-6.2.9-8.6 3.3-9.5 9.5-.9-6.2-3.3-8.6-9.5-9.5 6.2-.9 8.6-3.3 9.5-9.5z" },
  flame: { name: "Flame", d: "M12 1.5c1.2 4.2 5.5 6.3 5.5 11.5a5.5 5.5 0 0 1-11 0c0-2.4 1.1-4.2 2.2-5.5 0 2.2 1.1 3.3 2.2 3.3 0-3.3-1.1-5.5 1.1-9.3z" },
  bolt: { name: "Bolt", d: "M13.5 1.5 4 14h6.5l-1.5 8.5L19 10h-6.5z" },
  vinyl: { name: "Record", d: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 7.3a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4z" },
  bars: { name: "Sound", d: "M2 9.5h2.4v5H2zM6.2 6h2.4v12H6.2zM10.4 2.5h2.4v19h-2.4zM14.6 7h2.4v10h-2.4zM18.8 9h2.4v6h-2.4z" },
  sun: { name: "Sun", d: "M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.2 5.6l1.4-1.4 2.8 2.8L7 8.4zM15.6 17l1.4-1.4 2.8 2.8-1.4 1.4zM4.2 18.4 7 15.6 8.4 17l-2.8 2.8zM15.6 7l2.8-2.8 1.4 1.4L17 8.4z" }
};
var paths = {};
var path = (g) => paths[g] || (paths[g] = new Path2D(GRAPHICS[g] ? GRAPHICS[g].d : GRAPHICS.sparkle.d));
function defaultDesign(title = "") {
  return {
    v: 1,
    bg: { kind: "gradient", c1: "#9a7bff", c2: "#ff62b6", angle: 135, image: null, dim: 0.25 },
    layers: title ? [{ id: newId(), type: "text", text: title, font: "archivo", weight: 900, stretch: "expanded", size: 0.11, color: "#ffffff", align: "center", x: 0.5, y: 0.5, rot: 0, op: 1, shadow: true }] : []
  };
}
function drawDesign(g, d, S2, imgs = /* @__PURE__ */ new Map(), boxes = null) {
  const bg = d.bg || {};
  g.save();
  g.clearRect(0, 0, S2, S2);
  if (bg.kind === "gradient") {
    const a = ((bg.angle || 0) - 90) * Math.PI / 180, r = S2 * 0.7071;
    const gr = g.createLinearGradient(S2 / 2 - Math.cos(a) * r, S2 / 2 - Math.sin(a) * r, S2 / 2 + Math.cos(a) * r, S2 / 2 + Math.sin(a) * r);
    gr.addColorStop(0, bg.c1 || "#000");
    gr.addColorStop(1, bg.c2 || "#000");
    g.fillStyle = gr;
  } else g.fillStyle = bg.c1 || "#141519";
  g.fillRect(0, 0, S2, S2);
  const img = bg.kind === "image" && imgs.get(bg.image);
  if (img) {
    const k = Math.max(S2 / img.width, S2 / img.height), w = img.width * k, h = img.height * k;
    g.drawImage(img, (S2 - w) / 2, (S2 - h) / 2, w, h);
    if (bg.dim > 0) {
      g.fillStyle = `rgba(0,0,0,${bg.dim})`;
      g.fillRect(0, 0, S2, S2);
    }
  }
  for (const L of d.layers || []) {
    g.save();
    g.globalAlpha = L.op == null ? 1 : L.op;
    g.translate(L.x * S2, L.y * S2);
    g.rotate((L.rot || 0) * Math.PI / 180);
    let bw = 0, bh = 0, ox = 0;
    g.fillStyle = L.color;
    g.strokeStyle = L.color;
    if (L.type === "text") {
      const px = Math.max(1, L.size * S2), f = FONTS[L.font] || FONTS.archivo;
      g.font = `${L.weight || 800} ${px}px ${f.css}`;
      if ("fontStretch" in g) g.fontStretch = L.font === "archivo" ? L.stretch || "normal" : "normal";
      g.textAlign = L.align || "center";
      g.textBaseline = "middle";
      if (L.shadow) {
        g.shadowColor = "rgba(0,0,0,.45)";
        g.shadowBlur = px * 0.18;
        g.shadowOffsetY = px * 0.04;
      }
      const lines = String(L.text || " ").split("\n"), lh = px * 1.08;
      lines.forEach((ln, i) => {
        const y = (i - (lines.length - 1) / 2) * lh;
        g.fillText(ln, 0, y);
        bw = Math.max(bw, g.measureText(ln).width);
      });
      bh = lines.length * lh;
      ox = L.align === "left" ? bw / 2 : L.align === "right" ? -bw / 2 : 0;
    } else if (L.type === "shape") {
      bw = L.w * S2;
      bh = L.h * S2;
      const sw = Math.max(1, (L.sw || 0.012) * S2);
      g.lineWidth = sw;
      g.lineJoin = "round";
      g.lineCap = "round";
      g.beginPath();
      if (L.shape === "circle") g.ellipse(0, 0, bw / 2, bh / 2, 0, 0, Math.PI * 2);
      else if (L.shape === "rect") g.rect(-bw / 2, -bh / 2, bw, bh);
      else if (L.shape === "star") {
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1;
          g.lineTo(Math.cos(a) * r * bw / 2, Math.sin(a) * r * bh / 2);
        }
        g.closePath();
      } else if (L.shape === "line") {
        g.moveTo(-bw / 2, 0);
        g.lineTo(bw / 2, 0);
        g.lineWidth = Math.max(1, bh);
        bh = Math.max(bh, sw);
      }
      if (L.shape === "line") g.stroke();
      else if (L.fill === false) g.stroke();
      else g.fill();
    } else if (L.type === "graphic") {
      bw = bh = L.w * S2;
      g.scale(bw / 24, bh / 24);
      g.translate(-12, -12);
      g.fill(path(L.g), "evenodd");
    }
    g.restore();
    if (boxes) boxes.set(L.id, { x: L.x + ox * Math.cos((L.rot || 0) * Math.PI / 180) / S2, y: L.y + ox * Math.sin((L.rot || 0) * Math.PI / 180) / S2, w: bw / S2, h: bh / S2, rot: L.rot || 0 });
  }
  g.restore();
}
async function designImages(d) {
  const out = /* @__PURE__ */ new Map();
  const id2 = d && d.bg && d.bg.image;
  if (id2) {
    try {
      const r = await blobs.get(id2);
      if (r) out.set(id2, await toImage(new Blob([r.data], { type: r.type })));
    } catch {
    }
  }
  return out;
}
function toImage(blob) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(blob), im = new Image();
    im.onload = () => {
      URL.revokeObjectURL(u);
      res(im);
    };
    im.onerror = () => {
      URL.revokeObjectURL(u);
      rej(new Error("That picture couldn't be opened."));
    };
    im.src = u;
  });
}
async function fontsReady() {
  try {
    await Promise.all(["400", "700", "900"].map((w) => document.fonts.load(`${w} 64px Archivo`)));
  } catch {
  }
}
async function renderCanvas(d, S2, imgs) {
  await fontsReady();
  const cv = document.createElement("canvas");
  cv.width = cv.height = S2;
  drawDesign(cv.getContext("2d"), d, S2, imgs || await designImages(d));
  return cv;
}
async function designThumb(d, imgs) {
  return (await renderCanvas(d, 160, imgs)).toDataURL("image/jpeg", 0.86);
}
async function designPng(d, imgs, S2 = 3e3) {
  const cv = await renderCanvas(d, S2, imgs);
  return new Promise((res, rej) => cv.toBlob((b) => b ? res(b) : rej(new Error("Couldn't make the picture. Try again.")), "image/png"));
}
function aiImageReady() {
  return !!storage.pref("imgEndpoint", "");
}
async function aiImage(prompt) {
  const ep = storage.pref("imgEndpoint", ""), key = storage.pref("imgKey", "");
  const res = await fetch(ep, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...key ? { Authorization: "Bearer " + key } : {} },
    body: JSON.stringify({ prompt, n: 1, size: "1024x1024", response_format: "b64_json" })
  });
  if (!res.ok) throw new Error(`The image service answered ${res.status}. Check the address and key in Settings.`);
  const ct = res.headers.get("content-type") || "";
  if (ct.startsWith("image/")) return { data: await res.arrayBuffer(), type: ct.split(";")[0] };
  const j = await res.json(), d = j.data && j.data[0] || j;
  if (d.b64_json || d.image) return { data: b64ToBuf(d.b64_json || d.image), type: "image/png" };
  if (d.url) {
    const r22 = await fetch(d.url);
    return { data: await r22.arrayBuffer(), type: r22.headers.get("content-type") || "image/png" };
  }
  throw new Error("The image service didn't send a picture back.");
}
async function storePhoto(blob) {
  const im = await toImage(blob), k = Math.min(1, 2400 / Math.max(im.width, im.height));
  const cv = document.createElement("canvas");
  cv.width = Math.round(im.width * k);
  cv.height = Math.round(im.height * k);
  cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
  const jpg = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.9));
  return blobs.put(await jpg.arrayBuffer(), "image/jpeg");
}
function openArtwork({ title = "", design = null, onSave }) {
  const d = design && design.layers ? JSON.parse(JSON.stringify(design)) : defaultDesign(title);
  let sel = null, mode = "bg", imgs = /* @__PURE__ */ new Map(), dirty = false;
  const boxes = /* @__PURE__ */ new Map();
  const ov = document.createElement("div");
  ov.className = "artedit";
  ov.setAttribute("role", "dialog");
  ov.setAttribute("aria-label", "Artwork editor");
  ov.innerHTML = `
    <header class="ae-h"><button class="tool" data-x="cancel" aria-label="Close">${icon("close")}</button><b>Artwork</b>
      <button class="key" data-x="png">${icon("save")}<span>PNG</span></button><button class="key primary" data-x="save">${icon("check")}Save</button></header>
    <div class="ae-main">
      <div class="ae-stage"><canvas aria-label="Artwork preview. Tap a layer to pick it, drag to move it, drag the corner dot to resize."></canvas></div>
      <div class="ae-side">
        <div class="ae-tools">
          <button data-t="bg">${icon("image")}<span>Backdrop</span></button>
          <button data-t="text">${icon("text")}<span>Text</span></button>
          <button data-t="shape">${icon("shape")}<span>Shape</span></button>
          <button data-t="graphic">${icon("star")}<span>Graphic</span></button>
          <button data-t="layers">${icon("layers")}<span>Layers</span></button>
          <button data-t="ai">${icon("sparkle")}<span>AI art</span></button>
        </div>
        <div class="ae-panel"></div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  const cv = $("canvas", ov), g = cv.getContext("2d"), panelEl = $(".ae-panel", ov);
  let S2 = 0, rq = 0;
  const size = () => {
    const st = $(".ae-stage", ov), css = Math.floor(Math.min(st.clientWidth, st.clientHeight || st.clientWidth));
    const dpr = window.devicePixelRatio || 1;
    cv.style.width = cv.style.height = css + "px";
    S2 = Math.round(css * dpr);
    cv.width = cv.height = S2;
    paint();
  };
  const paint = () => {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(() => {
      drawDesign(g, d, S2, imgs, boxes);
      const b = sel && boxes.get(sel);
      if (b) {
        g.save();
        g.translate(b.x * S2, b.y * S2);
        g.rotate(b.rot * Math.PI / 180);
        const w = b.w * S2 + 16, h = b.h * S2 + 16, u = window.devicePixelRatio || 1;
        g.strokeStyle = "rgba(255,255,255,.9)";
        g.lineWidth = 1.5 * u;
        g.setLineDash([6 * u, 5 * u]);
        g.strokeRect(-w / 2, -h / 2, w, h);
        g.setLineDash([]);
        g.fillStyle = "#fff";
        g.strokeStyle = "#0b0c0f";
        g.lineWidth = 2 * u;
        g.beginPath();
        g.arc(w / 2, h / 2, 9 * u, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
    });
  };
  const change = () => {
    dirty = true;
    paint();
  };
  const layer = () => d.layers.find((l) => l.id === sel);
  let drag2 = null;
  const local = (b, u, v) => {
    const a = -b.rot * Math.PI / 180, dx = u - b.x, dy = v - b.y;
    return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  };
  cv.addEventListener("pointerdown", (e) => {
    const r = cv.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    const pad = 8 / r.width, hit2 = 22 / r.width;
    const cur = sel && boxes.get(sel), L0 = layer();
    if (cur && L0) {
      const [lx, ly] = local(cur, u, v);
      if (Math.hypot(lx - (cur.w / 2 + pad), ly - (cur.h / 2 + pad)) < hit2) {
        drag2 = { kind: "size", L: L0, d0: Math.hypot(u - cur.x, v - cur.y), s0: { size: L0.size, w: L0.w, h: L0.h } };
        cv.setPointerCapture(e.pointerId);
        return;
      }
    }
    let found = null;
    for (const L of [...d.layers].reverse()) {
      const b = boxes.get(L.id);
      if (!b) continue;
      const [lx, ly] = local(b, u, v);
      if (Math.abs(lx) <= b.w / 2 + pad * 2 && Math.abs(ly) <= b.h / 2 + pad * 2) {
        found = L;
        break;
      }
    }
    if (found) {
      if (sel !== found.id) {
        sel = found.id;
        mode = found.type;
        panel();
      }
      drag2 = { kind: "move", L: found, u, v, x0: found.x, y0: found.y };
      cv.setPointerCapture(e.pointerId);
    } else if (sel) {
      sel = null;
      mode = "bg";
      panel();
    }
    paint();
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drag2) return;
    const r = cv.getBoundingClientRect(), u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
    const L = drag2.L;
    if (drag2.kind === "move") {
      L.x = clamp2(drag2.x0 + u - drag2.u, -0.1, 1.1);
      L.y = clamp2(drag2.y0 + v - drag2.v, -0.1, 1.1);
    } else {
      const k = clamp2(Math.hypot(u - L.x, v - L.y) / Math.max(0.01, drag2.d0), 0.1, 10);
      if (L.type === "text") L.size = clamp2(drag2.s0.size * k, 0.02, 0.5);
      else {
        L.w = clamp2(drag2.s0.w * k, 0.02, 1.6);
        if (L.type === "shape") L.h = clamp2(drag2.s0.h * k, L.shape === "line" ? 2e-3 : 0.02, 1.6);
      }
    }
    change();
  });
  const up = () => {
    if (drag2) {
      drag2 = null;
      panel(true);
    }
  };
  cv.addEventListener("pointerup", up);
  cv.addEventListener("pointercancel", up);
  const swatches = (key, cur) => `<div class="ae-sw" data-c="${key}">${COLORS.map((c) => `<button style="--c:${c}" data-v="${c}" class="${c.toLowerCase() === String(cur).toLowerCase() ? "on" : ""}" aria-label="Color ${c}"></button>`).join("")}<label class="ae-cust" aria-label="Pick any color"><input type="color" value="${cur}" data-cc="${key}"><span>${icon("plus")}</span></label></div>`;
  const sl = (key, label) => `<div class="field ae-f"><div class="fl">${label}<output data-o="${key}"></output></div><div data-s="${key}"></div></div>`;
  const acts = () => `<div class="ae-acts"><button class="key" data-l="up">${icon("up")}Forward</button><button class="key" data-l="down">${icon("down")}Back</button><button class="key" data-l="copy">${icon("copy")}Copy</button><button class="key danger" data-l="del">${icon("trash")}Delete</button></div>`;
  const RANGES = {
    size: [0.02, 0.35, (v) => Math.round(v * 1e3) / 10 + "%"],
    w: [0.02, 1.2, (v) => Math.round(v * 100) + "%"],
    h: [4e-3, 1.2, (v) => Math.round(v * 100) + "%"],
    rot: [-180, 180, (v) => Math.round(v) + "\xB0"],
    op: [0.1, 1, (v) => Math.round(v * 100) + "%"],
    dim: [0, 0.85, (v) => Math.round(v * 100) + "%"],
    angle: [0, 360, (v) => Math.round(v) + "\xB0"],
    sw: [3e-3, 0.06, (v) => Math.round(v * 1e3) / 10 + "%"]
  };
  function panel(soft) {
    $$(".ae-tools button", ov).forEach((b) => b.classList.toggle("on", b.dataset.t === mode));
    if (soft) return syncSliders();
    const L = layer(), bg = d.bg;
    let h = "";
    if (mode === "bg") {
      h = `<div class="seg" data-bgk>${["color", "gradient", "image"].map((k) => `<button data-v="${k}" class="${bg.kind === k ? "on" : ""}">${{ color: "Color", gradient: "Gradient", image: "Photo" }[k]}</button>`).join("")}</div>`;
      if (bg.kind === "image") {
        h += `<div class="row2" style="margin-top:12px"><button class="key" data-x="photo">${icon("upload")}${bg.image ? "Change photo" : "Choose photo"}</button><button class="key" data-x="nophoto" ${bg.image ? "" : "disabled"}>Remove</button></div>${sl("dim", "Darken")}`;
        if (!bg.image) h += '<p class="hint">Pick a photo from your phone. Use pictures you took or have permission to use.</p>';
      } else {
        h += `<div class="field ae-f"><div class="fl">${bg.kind === "gradient" ? "First color" : "Color"}</div>${swatches("c1", bg.c1)}</div>`;
        if (bg.kind === "gradient") h += `<div class="field ae-f"><div class="fl">Second color</div>${swatches("c2", bg.c2)}</div>${sl("angle", "Direction")}`;
      }
      h += `<div class="fl ae-fl">Looks</div><div class="ae-looks">${Object.entries(LOOKS).map(([n, l]) => `<button data-look="${n}" style="background:${l[0] === "color" ? l[1] : `linear-gradient(${l[3]}deg, ${l[1]}, ${l[2]})`}"><span>${n}</span></button>`).join("")}</div>`;
    } else if (mode === "layers") {
      h = d.layers.length ? `<div class="blist">${[...d.layers].reverse().map((l) => `<div class="srow${l.id === sel ? " on" : ""}" style="--c:#fff"><button class="bt" data-pick="${l.id}">${icon(l.type === "text" ? "text" : l.type === "shape" ? "shape" : "star")} ${esc(l.type === "text" ? (l.text || "Text").split("\n")[0].slice(0, 24) : l.type === "shape" ? { circle: "Circle", rect: "Square", star: "Star", line: "Line" }[l.shape] : (GRAPHICS[l.g] || {}).name || "Graphic")}</button>
        <button class="tool" data-mv="${l.id}:up" aria-label="Move forward">${icon("up")}</button><button class="tool" data-mv="${l.id}:down" aria-label="Move back">${icon("down")}</button><button class="tool" data-mv="${l.id}:del" aria-label="Delete">${icon("trash")}</button></div>`).join("")}</div>` : '<p class="hint">No layers yet. Add some text, a shape or a graphic.</p>';
    } else if (mode === "ai") {
      h = aiImageReady() ? `<div class="field"><div class="fl">Describe the picture</div><textarea class="tarea" rows="3" maxlength="400" data-ai placeholder="Sunrise over mountains, bright colors, hopeful"></textarea></div>
           <button class="key primary wide" data-x="gen">${icon("sparkle")}<span>Make background</span></button>
           <p class="hint">Uses the image service you added in Settings. The picture becomes your background. Keep it kind and clean.</p>` : `<div class="callout">${icon("info")}<div><b>AI art is not set up.</b> To make pictures with AI, a grown-up needs to add an image service address (and key, if it needs one) in Settings. Until then, you can build great covers with photos, text, shapes and graphics.</div></div>
           <button class="key wide" data-x="settings" style="margin-top:12px">${icon("gear")}Open Settings</button>`;
    } else if (L && L.type === "text") {
      h = `<textarea class="tarea ae-text" rows="2" maxlength="120" aria-label="Text">${esc(L.text)}</textarea>
        <div class="fl ae-fl">Font</div><div class="chips" data-p="font">${Object.entries(FONTS).map(([k, f]) => `<button data-v="${k}" class="${L.font === k ? "on" : ""}" style="font-family:${esc(f.css)}">${f.name}</button>`).join("")}</div>
        <div class="fl ae-fl">Weight</div><div class="chips" data-p="weight">${[[400, "Regular"], [700, "Bold"], [900, "Black"]].map(([v, n]) => `<button data-v="${v}" class="${+L.weight === v ? "on" : ""}">${n}</button>`).join("")}</div>
        ${L.font === "archivo" ? `<div class="fl ae-fl">Width</div><div class="chips" data-p="stretch">${[["condensed", "Narrow"], ["normal", "Normal"], ["expanded", "Wide"]].map(([v, n]) => `<button data-v="${v}" class="${(L.stretch || "normal") === v ? "on" : ""}">${n}</button>`).join("")}</div>` : ""}
        <div class="fl ae-fl">Align</div><div class="seg" data-p="align">${["left", "center", "right"].map((v) => `<button data-v="${v}" class="${L.align === v ? "on" : ""}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}</div>
        ${sl("size", "Size")}<div class="field ae-f"><div class="fl">Color</div>${swatches("color", L.color)}</div>
        <div class="chips" data-p="shadow"><button data-v="${L.shadow ? 0 : 1}" class="${L.shadow ? "on" : ""}">Shadow</button></div>
        ${sl("rot", "Turn")}${sl("op", "See-through")}${acts()}`;
    } else if (L && L.type === "shape") {
      h = `<div class="chips" data-p="shape">${[["circle", "Circle"], ["rect", "Square"], ["star", "Star"], ["line", "Line"]].map(([v, n]) => `<button data-v="${v}" class="${L.shape === v ? "on" : ""}">${n}</button>`).join("")}</div>
        ${L.shape !== "line" ? `<div class="seg" data-p="fill" style="margin-top:10px"><button data-v="1" class="${L.fill !== false ? "on" : ""}">Filled</button><button data-v="0" class="${L.fill === false ? "on" : ""}">Outline</button></div>` : ""}
        ${sl("w", L.shape === "line" ? "Length" : "Width")}${sl("h", L.shape === "line" ? "Thickness" : "Height")}${L.shape !== "line" && L.fill === false ? sl("sw", "Outline") : ""}
        <div class="field ae-f"><div class="fl">Color</div>${swatches("color", L.color)}</div>${sl("rot", "Turn")}${sl("op", "See-through")}${acts()}`;
    } else if (L && L.type === "graphic") {
      h = `<div class="ae-gr" data-p="g">${Object.entries(GRAPHICS).map(([k, gr]) => `<button data-v="${k}" class="${L.g === k ? "on" : ""}" aria-label="${gr.name}"><svg viewBox="0 0 24 24"><path d="${gr.d}" fill-rule="evenodd"/></svg></button>`).join("")}</div>
        ${sl("w", "Size")}<div class="field ae-f"><div class="fl">Color</div>${swatches("color", L.color)}</div>${sl("rot", "Turn")}${sl("op", "See-through")}${acts()}`;
    } else h = '<p class="hint">Tap the picture to pick a layer, or add something new.</p>';
    panelEl.innerHTML = h;
    sliders = [];
    $$("[data-s]", panelEl).forEach((el2) => {
      const k = el2.dataset.s, [lo, hi, fmt2] = RANGES[k], target = () => ["dim", "angle"].includes(k) ? d.bg : layer();
      const out = $(`[data-o="${k}"]`, panelEl);
      const def = { rot: 0, op: 1, dim: 0.25, angle: 135, sw: 0.012 }[k];
      const get2 = () => {
        const t = target();
        const v = t ? t[k] ?? def : lo;
        out.textContent = fmt2(v);
        return (v - lo) / (hi - lo);
      };
      const ctl = slider(el2, { get: get2, set: (f) => {
        const t = target();
        if (!t) return;
        t[k] = lo + f * (hi - lo);
        if (k === "rot" && Math.abs(t[k]) < 4) t[k] = 0;
        out.textContent = fmt2(t[k]);
        change();
      } });
      sliders.push(ctl);
    });
    const ta = $(".ae-text", panelEl);
    if (ta) ta.addEventListener("input", () => {
      const L2 = layer();
      if (L2) {
        L2.text = ta.value;
        change();
      }
    });
    $$("input[type=color]", panelEl).forEach((inp) => inp.addEventListener("input", () => setColor(inp.dataset.cc, inp.value, false)));
  }
  let sliders = [];
  const syncSliders = () => sliders.forEach((s) => s.paint());
  const setColor = (key, v, redraw = true) => {
    if (key === "c1" || key === "c2") d.bg[key] = v;
    else {
      const L = layer();
      if (L) L.color = v;
    }
    change();
    if (redraw) panel();
  };
  const add = (type) => {
    const base = { id: newId(), type, x: 0.5, y: 0.5, rot: 0, op: 1, color: "#ffffff" };
    const L = type === "text" ? { ...base, text: title || "Your text", font: "archivo", weight: 900, stretch: "normal", size: 0.09, align: "center", shadow: true } : type === "shape" ? { ...base, shape: "circle", w: 0.4, h: 0.4, fill: true, sw: 0.012, op: 0.85, color: "#ffe04a" } : { ...base, g: "cross", w: 0.22 };
    if (d.layers.length >= 40) return toast("That is a lot of layers. Delete one to add more.");
    d.layers.push(L);
    sel = L.id;
    mode = type;
    change();
    panel();
    if (type === "text") setTimeout(() => {
      const t = $(".ae-text", panelEl);
      if (t) {
        t.focus();
        t.select();
      }
    }, 60);
  };
  const move = (id2, how) => {
    const i = d.layers.findIndex((l) => l.id === id2);
    if (i < 0) return;
    if (how === "del") {
      d.layers.splice(i, 1);
      if (sel === id2) {
        sel = null;
        if (mode !== "layers") mode = "bg";
      }
    } else if (how === "copy") {
      const c = { ...d.layers[i], id: newId(), x: d.layers[i].x + 0.04, y: d.layers[i].y + 0.04 };
      d.layers.splice(i + 1, 0, c);
      sel = c.id;
    } else {
      const j = how === "up" ? i + 1 : i - 1;
      if (j < 0 || j >= d.layers.length) return;
      [d.layers[i], d.layers[j]] = [d.layers[j], d.layers[i]];
    }
    change();
    panel();
  };
  ov.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-t]");
    if (t) {
      const k = t.dataset.t;
      if (["text", "shape", "graphic"].includes(k)) return add(k);
      sel = null;
      mode = k;
      paint();
      return panel();
    }
    const sw = e.target.closest(".ae-sw > button");
    if (sw) return setColor(sw.parentNode.dataset.c, sw.dataset.v);
    const look = e.target.closest("[data-look]");
    if (look) {
      const [kind, c1, c2, angle] = LOOKS[look.dataset.look];
      Object.assign(d.bg, { kind, c1, c2, angle });
      change();
      return panel();
    }
    const bk = e.target.closest("[data-bgk] button");
    if (bk) {
      d.bg.kind = bk.dataset.v;
      change();
      return panel();
    }
    const pick = e.target.closest("[data-pick]");
    if (pick) {
      sel = pick.dataset.pick;
      mode = layer().type;
      paint();
      return panel();
    }
    const mv = e.target.closest("[data-mv]");
    if (mv) {
      const [id2, how] = mv.dataset.mv.split(":");
      return move(id2, how);
    }
    const la = e.target.closest("[data-l]");
    if (la && sel) return move(sel, la.dataset.l);
    const pp = e.target.closest("[data-p] button");
    if (pp) {
      const L = layer();
      if (!L) return;
      const k = pp.parentNode.dataset.p, v = pp.dataset.v;
      L[k] = ["weight"].includes(k) ? +v : ["fill", "shadow"].includes(k) ? v === "1" : v;
      if (k === "shape" && v === "line") {
        L.h = 0.012;
        L.w = Math.max(L.w, 0.5);
      }
      if (k === "shape" && v !== "line" && L.h < 0.05) L.h = L.w;
      change();
      return panel();
    }
    const x = e.target.closest("[data-x]");
    if (!x) return;
    switch (x.dataset.x) {
      case "cancel":
        return close(true);
      case "keep":
        $(".ae-confirm", ov).remove();
        return;
      case "discard":
        return close(false);
      case "save": {
        x.disabled = true;
        try {
          const thumb = await designThumb(d, imgs);
          onSave && onSave(d, thumb);
          toast("Artwork saved");
          close(false);
        } catch {
          toast("Couldn't save the artwork. Try again.");
          x.disabled = false;
        }
        return;
      }
      case "png": {
        x.disabled = true;
        const sp = $("span", x);
        sp.textContent = "Making...";
        try {
          const png = await designPng(d, imgs);
          await shareFile(png, `${safeName(title || "Artwork")} cover.png`);
        } catch (err) {
          toast(err.message || "Couldn't make the picture.");
        }
        x.disabled = false;
        sp.textContent = "PNG";
        return;
      }
      case "photo": {
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = "image/*";
        inp.onchange = async () => {
          const f = inp.files[0];
          if (!f) return;
          try {
            const id2 = await storePhoto(f);
            d.bg.image = id2;
            d.bg.kind = "image";
            imgs = await designImages(d);
            change();
            panel();
          } catch (err) {
            toast(err.message || "That picture couldn't be used.");
          }
        };
        inp.click();
        return;
      }
      case "nophoto":
        d.bg.image = null;
        d.bg.kind = "gradient";
        change();
        return panel();
      case "settings":
        close(true, () => window.BiggieBeats && window.BiggieBeats.go("settings"));
        return;
      case "gen": {
        const prompt = ($("[data-ai]", panelEl).value || "").trim();
        if (!prompt) return toast("Describe the picture first.");
        x.disabled = true;
        const sp = $("span", x);
        sp.textContent = "Making your picture...";
        try {
          const r = await aiImage(prompt);
          const id2 = await storePhoto(new Blob([r.data], { type: r.type }));
          d.bg.image = id2;
          d.bg.kind = "image";
          d.bg.dim = 0.15;
          imgs = await designImages(d);
          mode = "bg";
          change();
          panel();
        } catch (err) {
          toast(err && err.message && !/Failed to fetch|NetworkError|Load failed/i.test(err.message) ? err.message : "Couldn't reach the image service. Check the address in Settings.");
          x.disabled = false;
          sp.textContent = "Make background";
        }
        return;
      }
    }
  });
  const onKey = (e) => {
    e.stopPropagation();
    if (e.target.closest && e.target.closest("input, textarea")) return;
    if (e.key === "Escape") close(true);
    if ((e.key === "Delete" || e.key === "Backspace") && sel) {
      e.preventDefault();
      move(sel, "del");
    }
  };
  document.addEventListener("keydown", onKey, true);
  const ro = new ResizeObserver(size);
  ro.observe($(".ae-stage", ov));
  function close(ask, then) {
    if (ask && dirty) {
      if (!$(".ae-confirm", ov)) $(".ae-h", ov).insertAdjacentHTML("afterend", `<div class="ae-confirm"><span>Close without saving your changes?</span><button class="key" data-x="keep">Keep editing</button><button class="key danger" data-x="discard">Discard</button></div>`);
      return;
    }
    ro.disconnect();
    document.removeEventListener("keydown", onKey, true);
    ov.remove();
    then && then();
  }
  (async () => {
    imgs = await designImages(d);
    await fontsReady();
    size();
  })();
  panel();
}

// app/js/audio/mp3.js
var loading = null;
function loadLame() {
  if (window.lamejs && window.lamejs.Mp3Encoder) return Promise.resolve(window.lamejs);
  if (!loading) loading = new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = "lame.min.js";
    s.async = true;
    s.onload = () => window.lamejs && window.lamejs.Mp3Encoder ? res(window.lamejs) : rej(new Error("The MP3 encoder did not load."));
    s.onerror = () => {
      loading = null;
      rej(new Error("Couldn't load the MP3 encoder. Check your connection and try again."));
    };
    document.head.appendChild(s);
  });
  return loading;
}
var toI162 = (f, a, b) => {
  const o = new Int16Array(b - a);
  for (let i = a; i < b; i++) {
    const v = f[i] < -1 ? -1 : f[i] > 1 ? 1 : f[i];
    o[i - a] = v < 0 ? v * 32768 : v * 32767;
  }
  return o;
};
async function encodeMp3(channels, sampleRate, kbps = 192, onProgress = () => {
}) {
  const lame = await loadLame();
  const stereo = channels.length > 1;
  const enc2 = new lame.Mp3Encoder(stereo ? 2 : 1, sampleRate, kbps);
  const n = channels[0].length, block = 1152 * 48, out = [];
  for (let i = 0; i < n; i += block) {
    const j = Math.min(n, i + block);
    const l = toI162(channels[0], i, j);
    const buf = stereo ? enc2.encodeBuffer(l, toI162(channels[1], i, j)) : enc2.encodeBuffer(l);
    if (buf.length) out.push(buf);
    onProgress(j / n);
    await new Promise((r) => setTimeout(r, 0));
  }
  const end = enc2.flush();
  if (end.length) out.push(end);
  return new Blob(out, { type: "audio/mpeg" });
}

// app/js/ui/export.js
var isIOS2 = /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
function encodeWavBits(channels, sr, bits = 16, length = channels[0].length) {
  const ch = channels.length, bps = bits === 24 ? 3 : 2, n = length;
  const buf = new ArrayBuffer(44 + n * ch * bps), dv = new DataView(buf);
  const w = (o, s) => {
    for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i));
  };
  w(0, "RIFF");
  dv.setUint32(4, 36 + n * ch * bps, true);
  w(8, "WAVE");
  w(12, "fmt ");
  dv.setUint32(16, 16, true);
  dv.setUint16(20, 1, true);
  dv.setUint16(22, ch, true);
  dv.setUint32(24, sr, true);
  dv.setUint32(28, sr * ch * bps, true);
  dv.setUint16(32, ch * bps, true);
  dv.setUint16(34, bits === 24 ? 24 : 16, true);
  w(36, "data");
  dv.setUint32(40, n * ch * bps, true);
  if (bps === 2) {
    const o = new Int16Array(buf, 44, n * ch);
    for (let c = 0; c < ch; c++) {
      const src = channels[c], m = Math.min(n, src.length);
      for (let i = 0; i < m; i++) {
        const v = src[i] < -1 ? -1 : src[i] > 1 ? 1 : src[i];
        o[i * ch + c] = v < 0 ? v * 32768 : v * 32767;
      }
    }
  } else {
    const u = new Uint8Array(buf, 44);
    for (let c = 0; c < ch; c++) {
      const src = channels[c], m = Math.min(n, src.length);
      for (let i = 0; i < m; i++) {
        const v = src[i] < -1 ? -1 : src[i] > 1 ? 1 : src[i];
        const x = Math.round(v < 0 ? v * 8388608 : v * 8388607), k = (i * ch + c) * 3;
        u[k] = x & 255;
        u[k + 1] = x >> 8 & 255;
        u[k + 2] = x >> 16 & 255;
      }
    }
  }
  return buf;
}
var KINDS = {
  full: { label: "Full song", desc: "Everything you hear", suffix: "" },
  inst: { label: "Instrumental", desc: "The beat, no vocals", suffix: " (Instrumental)" },
  vocals: { label: "Vocals only", desc: "Just your voice", suffix: " (Vocals)" },
  stems: { label: "Stems", desc: "Each part as its own file", suffix: " (Stems)" }
};
function content(p) {
  return {
    beat: p.patterns.some((pt) => pt.some((r) => r.some(Boolean))),
    inst: (p.inst || []).some((t) => t.notes.length),
    vox: (p.audio || []).some((t) => t.clips.length)
  };
}
function stemList(p, plan) {
  const used = [...new Set(plan.patterns)];
  const hits2 = (tis) => used.some((pi) => tis.some((ti) => p.patterns[pi][ti].some(Boolean) && !p.mix.tracks[ti].mute));
  const out = [];
  const beat = (name, tis) => hits2(tis) && out.push({ name, parts: { inst: false, audio: false }, mutate: (q) => q.mix.tracks.forEach((t, i) => {
    if (!tis.includes(i)) t.mute = true;
  }) });
  beat("Drums", [0, 1, 2, 3, 4, 5]);
  beat("808", [6]);
  beat("Beat keys", [7]);
  (p.inst || []).forEach((t) => {
    if (t.notes.length && !t.mute) out.push({ name: t.name, parts: { beat: false, audio: false }, mutate: (q) => q.inst.forEach((x) => {
      if (x.id !== t.id) x.mute = true;
    }) });
  });
  (p.audio || []).forEach((t) => {
    if (t.clips.length && !t.mute) out.push({ name: t.name, parts: { beat: false, inst: false }, mutate: (q) => q.audio.forEach((x) => {
      if (x.id !== t.id) x.mute = true;
    }) });
  });
  const seen = {};
  out.forEach((s) => {
    const k = s.name.toLowerCase();
    seen[k] = (seen[k] || 0) + 1;
    if (seen[k] > 1) s.name += " " + seen[k];
  });
  return out;
}
function drawWave2(cv, peaks2) {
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
function exportSheet2(b) {
  const p = app.p, has = content(p), hasSong = songBars(p) > 0;
  let kind = "full", len = hasSong ? "song" : "x4", busy = false, result = null, audio = null;
  let fmt2 = storage.pref("exportFormat", "wav"), bits = storage.pref("wavBits", 16), kbps = storage.pref("mp3Kbps", 192);
  const allowed = { full: has.beat || has.inst || has.vox, inst: has.beat || has.inst, vocals: has.vox, stems: true };
  const why = { inst: "Add a beat first.", vocals: "No vocals yet. Record some in the Studio." };
  const draw = () => {
    const plan = exportPlan(p, { length: len, pattern: app.ui.pattern });
    const stems = kind === "stems" ? stemList(clean(cloneProject(p)), plan) : [];
    const isZip = kind === "stems";
    b.innerHTML = `
      <div class="field"><div class="fl">What to export</div>
        <div class="xkinds">${Object.entries(KINDS).map(([k, v]) => `<button data-k="${k}" class="${k === kind ? "on" : ""}" ${allowed[k] ? "" : "disabled"}><b>${v.label}</b><small>${allowed[k] ? v.desc : why[k] || ""}</small></button>`).join("")}</div></div>
      <div class="field"><div class="fl">Length</div><div class="seg" data-g="len">
        ${hasSong ? '<button data-v="song">Whole song</button>' : ""}<button data-v="x4">4 bars</button><button data-v="x8">8 bars</button></div></div>
      <div class="field"><div class="fl">Format</div><div class="seg" data-g="fmt"><button data-v="wav">WAV</button><button data-v="mp3" ${isZip ? "disabled" : ""}>MP3</button></div>
        <div class="chips xq" style="margin-top:8px">${fmt2 === "mp3" && !isZip ? [128, 192, 256, 320].map((k) => `<button data-kbps="${k}" class="${k === kbps ? "on" : ""}">${k} kbps</button>`).join("") : [16, 24].map((k) => `<button data-bits="${k}" class="${k === bits ? "on" : ""}">${k}-bit</button>`).join("")}</div></div>
      <p class="hint">${len === "song" ? `The whole song, ${plan.patterns.length} bars` : `Pattern ${PATTERN_NAMES[app.ui.pattern]} looped ${len === "x8" ? 8 : 4} times`}, about ${fmtTime(Math.ceil(plan.seconds))}.
        ${isZip ? ` ${stems.length} stem${stems.length === 1 ? "" : "s"}${stems.length ? ": " + stems.map((s) => esc(s.name)).join(", ") : ""}. Every stem is the same length, so they line up in any app.` : ""}</p>
      <div class="xformats">${icon("info")}<span><b>Works here:</b> WAV (best quality), MP3 (smaller files) and stems as WAV files in one ZIP. <b>Not available yet:</b> M4A, AAC and FLAC.</span></div>
      ${result ? `
        ${result.peaks ? '<div class="wave" style="margin-top:14px"><canvas></canvas></div>' : `<div class="blist">${result.stems.map((n) => `<div class="srow">${icon("wave")}<span class="bt">${esc(n)}</span></div>`).join("")}</div>`}
        <p class="hint">${esc(result.name)}, ${fmtBytes(result.blob.size)}</p>
        <div class="row2" style="margin-top:12px">${result.peaks ? `<button class="key" data-a="prev">${icon("play")}<span>Preview</span></button>` : `<button class="key" data-a="again">${icon("undo")}<span>Change</span></button>`}<button class="key primary" data-a="save">${icon("share")}Save to phone</button></div>
        <p class="hint">${isIOS2 ? "On iPhone, choose <b>Save to Files</b> to keep it, or AirDrop it to a computer." : "The file downloads to your computer."} Your song stays saved in BiggieBeats, so you can keep editing and export again any time.</p>` : `<div class="prog"><i></i></div><p class="hint xstat"></p>
        <button class="key primary wide" data-a="render" ${allowed[kind] && (!isZip || stems.length) ? "" : 'disabled style="opacity:.4"'}>${icon("save")}<span>${isZip ? "Export stems" : "Export " + KINDS[kind].label.toLowerCase()}</span></button>`}`;
    $$("[data-g=len] button", b).forEach((x) => x.classList.toggle("on", x.dataset.v === len));
    $$("[data-g=fmt] button", b).forEach((x) => x.classList.toggle("on", x.dataset.v === (isZip ? "wav" : fmt2)));
    if (result && result.peaks) drawWave2($(".wave canvas", b), result.peaks);
  };
  const clean = (q) => {
    q.mix.tracks.forEach((t) => {
      t.solo = false;
    });
    (q.inst || []).forEach((t) => {
      t.solo = false;
    });
    (q.audio || []).forEach((t) => {
      t.solo = false;
    });
    return q;
  };
  const fileName = (ext) => `${safeName(p.name)}${KINDS[kind].suffix} (${p.bpm} BPM).${ext}`;
  async function render() {
    const bar2 = $(".prog i", b), stat = $(".xstat", b);
    const prog = (f, label) => {
      bar2.style.width = Math.round(f * 100) + "%";
      if (label) stat.textContent = label;
    };
    bar2.parentNode.classList.add("on");
    const opts = { length: len, pattern: app.ui.pattern };
    if (kind === "stems") {
      const base = clean(cloneProject(p)), plan = exportPlan(base, opts), list = stemList(base, plan);
      const sr = 44100, N = Math.ceil((plan.seconds + 2) * sr), z = zipWriter(), folder = safeName(p.name) + " stems";
      for (let i = 0; i < list.length; i++) {
        const s = list[i], q = cloneProject(base);
        s.mutate(q);
        prog(i / list.length, `Stem ${i + 1} of ${list.length}: ${s.name}`);
        const r5 = await app.engine.exportWav(q, { ...opts, parts: s.parts }, (f) => prog((i + f * 0.9) / list.length));
        z.add(`${folder}/${String(i + 1).padStart(2, "0")} ${safeName(s.name)}.wav`, encodeWavBits(r5.pcm, r5.sr, bits, N));
      }
      return { blob: z.blob(), name: fileName("zip"), stems: list.map((s) => s.name) };
    }
    const parts = kind === "inst" ? { audio: false } : kind === "vocals" ? { beat: false, inst: false } : {};
    const mp3 = fmt2 === "mp3";
    prog(0.02, "Mixing your song...");
    const r = await app.engine.exportWav(cloneProject(p), { ...opts, parts }, (f) => prog(f * (mp3 ? 0.55 : 0.95)));
    let blob = r.blob;
    if (!mp3 && bits === 24) blob = new Blob([encodeWavBits(r.pcm, r.sr, 24)], { type: "audio/wav" });
    if (mp3) {
      prog(0.56, "Making the MP3...");
      blob = await encodeMp3(r.pcm, r.sr, kbps, (f) => prog(0.56 + f * 0.44));
    }
    return { blob, peaks: r.peaks, seconds: r.seconds, name: fileName(mp3 ? "mp3" : "wav") };
  }
  b.onclick = async (e) => {
    if (busy) return;
    const k = e.target.closest("[data-k]");
    if (k && !k.disabled) {
      kind = k.dataset.k;
      result = null;
      stopAudio();
      return draw();
    }
    const g = e.target.closest("[data-g] button");
    if (g && !g.disabled) {
      const v = g.dataset.v;
      if (g.parentNode.dataset.g === "len") len = v;
      else {
        fmt2 = v;
        storage.setPref("exportFormat", v);
      }
      result = null;
      stopAudio();
      return draw();
    }
    const q = e.target.closest("[data-bits], [data-kbps]");
    if (q) {
      if (q.dataset.bits) {
        bits = +q.dataset.bits;
        storage.setPref("wavBits", bits);
      } else {
        kbps = +q.dataset.kbps;
        storage.setPref("mp3Kbps", kbps);
      }
      result = null;
      stopAudio();
      return draw();
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    if (a.dataset.a === "render") {
      busy = true;
      a.disabled = true;
      a.querySelector("span").textContent = "Working...";
      try {
        result = await render();
        $(".prog i", b).style.width = "100%";
        setTimeout(draw, 150);
      } catch (err) {
        console.warn(err);
        toast(err && /MP3|encoder/.test(err.message) ? err.message : "Something went wrong exporting. Try again.");
        draw();
      }
      busy = false;
    }
    if (a.dataset.a === "again") {
      result = null;
      draw();
    }
    if (a.dataset.a === "prev") {
      if (audio && !audio.paused) {
        stopAudio();
        a.querySelector("span").textContent = "Preview";
        return;
      }
      if (app.engine.playing) app.togglePlay();
      audio = new Audio(URL.createObjectURL(result.blob));
      audio.play().catch(() => {
      });
      a.querySelector("span").textContent = "Stop";
      audio.onended = () => {
        a.querySelector("span").textContent = "Preview";
      };
    }
    if (a.dataset.a === "save") shareFile(result.blob, result.name);
  };
  const stopAudio = () => {
    if (audio) {
      audio.pause();
      URL.revokeObjectURL(audio.src);
      audio = null;
    }
  };
  draw();
  return { title: `Export "${esc(p.name)}"`, onClose: stopAudio };
}
SHEETS.export = exportSheet2;

// app/js/ui/songs.js
var nowId = null;
var bars = /* @__PURE__ */ new Set();
function playSong(id2) {
  if (app.engine.playing && nowId === id2) {
    app.togglePlay();
    nowId = null;
    paintNow();
    return;
  }
  if (app.engine.playing) app.togglePlay();
  if (id2 !== app.p.id) {
    const p = storage.load(id2);
    if (!p) return toast("Couldn't open that song.");
    app.loadProject(p);
  }
  app.ui.pattern = 0;
  nowId = id2;
  app.togglePlay();
  tick();
}
var nowPlayingId = () => app.engine.playing ? nowId : null;
var keepsPlaying = () => SECTION[app.ui.section].workspace || ["songs", "albums"].includes(app.ui.section);
function nowBar(el2) {
  el2.classList.add("lb-now");
  el2.innerHTML = `<button class="lb-nowart" data-n="open"></button><div class="lb-nowt"><b></b><small></small><i class="lb-nowp"><i></i></i></div>
    <button class="tool" data-n="open" aria-label="Open in Beat Maker">${icon("right")}</button><button class="tp play on" data-n="stop" aria-label="Stop">${icon("stop")}</button>`;
  el2.addEventListener("click", (e) => {
    const b = e.target.closest("[data-n]");
    if (!b) return;
    if (b.dataset.n === "stop") {
      if (app.engine.playing) app.togglePlay();
      nowId = null;
      paintNow();
    } else app.go("beat");
  });
  bars.add(el2);
  return el2;
}
var raf = 0;
function tick() {
  cancelAnimationFrame(raf);
  paintNow();
  if (app.engine.playing && nowId) raf = requestAnimationFrame(tick);
}
function paintNow() {
  const on = app.engine.playing && nowId === app.p.id;
  const p = app.p, song = p.songMode && p.song.length;
  const total = song ? songBars(p) * barSeconds(p.bpm) : 0;
  const pos = app.engine.position() || 0;
  bars.forEach((el2) => {
    el2.classList.toggle("on", !!on);
    if (!on) return;
    const k = p.id + p.updated;
    if (el2.dataset.k !== k) {
      el2.dataset.k = k;
      $(".lb-nowart", el2).innerHTML = artThumb(p, 44);
      $("b", el2).textContent = p.name;
    }
    $("small", el2).textContent = total ? `${fmtTime(pos % total)} / ${fmtTime(total)}` : `${fmtTime(pos)}, looping pattern ${"ABCD"[app.ui.playPat] || "A"}`;
    $(".lb-nowp i", el2).style.width = total ? pos % total / total * 100 + "%" : "100%";
  });
}
var state = { q: "", sort: "edited", filter: "all" };
var meta = (x) => {
  const bits = [];
  if (x.clips) bits.push(`${x.clips} vocal clip${x.clips === 1 ? "" : "s"}`);
  if (x.inst) bits.push(`${x.inst} instrument${x.inst === 1 ? "" : "s"}`);
  bits.push(`${x.bpm} BPM`);
  return bits.join(", ");
};
function mountSongs(el2) {
  el2.innerHTML = `<div class="scroll-y lib"></div><div></div>`;
  const root = el2.firstChild;
  nowBar(el2.lastChild);
  root.innerHTML = `${pageHead("My Songs", "", `<button class="key primary" data-a="new">${icon("plus")}New song</button>`)}
    <div class="lb-tools">
      <label class="lb-search">${icon("search")}<input type="search" placeholder="Search your songs" aria-label="Search songs" enterkeyhint="search"></label>
      <select class="tsel lb-sort" aria-label="Sort songs"><option value="edited">Recently edited</option><option value="created">Date created</option><option value="name">Name A to Z</option></select>
    </div>
    <div class="seg lb-filter" role="tablist"><button data-f="all">All</button><button data-f="draft">Drafts</button><button data-f="finished">Finished</button><button data-f="fav">${icon("heart")}<span class="vh">Favorites</span></button></div>
    <div class="lb-list"></div>`;
  const list = $(".lb-list", root), sub = $(".pagehead p", root) || (() => {
    const p = document.createElement("p");
    $(".pagehead > div", root).appendChild(p);
    return p;
  })();
  const search = $("input", root), sort = $(".lb-sort", root);
  search.addEventListener("input", () => {
    state.q = search.value;
    draw();
  });
  sort.addEventListener("change", () => {
    state.sort = sort.value;
    draw();
  });
  $(".lb-filter", root).addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]");
    if (b) {
      state.filter = b.dataset.f;
      draw();
    }
  });
  $(".lb-filter [data-f=fav]", root).setAttribute("aria-label", "Favorites");
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const id2 = b.closest("[data-id]") && b.closest("[data-id]").dataset.id;
    switch (b.dataset.a) {
      case "new":
        app.openSheet("newsong");
        break;
      case "play":
        playSong(id2);
        draw();
        break;
      case "fav":
        editSong(id2, (p) => {
          p.fav = !p.fav;
        });
        draw();
        break;
      case "menu":
        app.openSheet("song", { id: id2 });
        break;
    }
  });
  const artCache = /* @__PURE__ */ new Map();
  const art = (x) => {
    const k = x.id + ":" + x.updated;
    if (!artCache.has(k)) {
      const p = getSong(x.id);
      artCache.set(k, p ? artThumb(p, 56) : "");
    }
    return artCache.get(k);
  };
  let sig = "";
  function draw() {
    const idx = storage.index();
    sub.textContent = `${idx.length} song${idx.length === 1 ? "" : "s"}${idx.some((x) => x.fav) ? `, ${idx.filter((x) => x.fav).length} favorite${idx.filter((x) => x.fav).length === 1 ? "" : "s"}` : ""}`;
    $$(".lb-filter button", root).forEach((b) => b.classList.toggle("on", b.dataset.f === state.filter));
    const q = state.q.trim().toLowerCase();
    let rows = idx.filter((x) => (!q || x.name.toLowerCase().includes(q)) && (state.filter === "all" || (state.filter === "fav" ? x.fav : (x.status || "draft") === state.filter)));
    const by = { edited: (a, b) => b.updated - a.updated, created: (a, b) => (b.created || 0) - (a.created || 0), name: (a, b) => a.name.localeCompare(b.name) };
    rows.sort(by[state.sort]);
    const playing = nowPlayingId();
    if (!idx.length) {
      list.innerHTML = empty2("music", "No songs yet", "Make a beat, record your voice, or sing first with Sing-to-Beat.", `<button class="key primary" data-a="new">${icon("plus")}New song</button>`);
      return;
    }
    if (!rows.length) {
      list.innerHTML = empty2("search", "Nothing here", q ? `No song matches "${esc(state.q)}".` : state.filter === "fav" ? "Tap the heart on a song to make it a favorite." : state.filter === "finished" ? "Mark a song finished from its menu when it is done." : "Every song is finished. Nice work.");
      return;
    }
    list.innerHTML = rows.map((x) => `<div class="lb-song${x.id === app.p.id ? " cur" : ""}" data-id="${x.id}">
      <button class="lb-art${playing === x.id ? " on" : ""}" data-a="play" aria-label="${playing === x.id ? "Stop" : "Play"} ${esc(x.name)}">${art(x)}<span class="lb-ov">${icon(playing === x.id ? "stop" : "play")}</span></button>
      <button class="bt" data-a="menu"><b>${esc(x.name)}</b><small>Edited ${ago2(x.updated)}${x.created ? `, created ${fmtDate(x.created)}` : ""}</small>
        <span class="lb-tags"><em class="lb-st ${x.status === "finished" ? "fin" : ""}">${x.starter ? "Starter" : x.status === "finished" ? "Finished" : "Draft"}</em>${x.s2b ? `<em class="lb-st ai">Sing-to-Beat</em>` : ""}<span>${meta(x)}</span></span></button>
      <button class="tool lb-fav${x.fav ? " on" : ""}" data-a="fav" aria-label="${x.fav ? "Remove from favorites" : "Add to favorites"}" aria-pressed="${x.fav}">${icon(x.fav ? "heartfill" : "heart")}</button>
      <button class="tool" data-a="menu" aria-label="More for ${esc(x.name)}">${icon("more")}</button></div>`).join("");
  }
  function update() {
    const s = JSON.stringify(storage.index().map((x) => [x.id, x.updated, x.fav, x.status, x.name])) + app.p.id + nowPlayingId();
    if (s !== sig) {
      sig = s;
      draw();
    }
    tick();
  }
  return {
    update,
    hide() {
      if (!keepsPlaying() && app.engine.playing && nowId) {
        app.togglePlay();
        nowId = null;
      }
    }
  };
}
SHEETS.song = (b, { id: id2 }) => {
  let mode = null;
  const draw = () => {
    const p = getSong(id2);
    if (!p) {
      app.closeSheet();
      return;
    }
    const albums = storage.albums();
    const head = `<div class="lb-mhead">${artThumb(p, 72)}<div><b>${esc(p.name)}</b><small>Created ${fmtDate(p.created)}, edited ${ago2(p.updated)}</small><small>${p.bpm} BPM, ${p.status === "finished" ? "finished" : "draft"}</small></div></div>`;
    if (mode === "rename") {
      b.innerHTML = `${head}<div class="field"><div class="fl">New name</div><input class="tinput" maxlength="40" value="${esc(p.name)}" aria-label="Song name"></div>
        <div class="row2"><button class="key" data-m="back">Cancel</button><button class="key primary" data-m="saveName">Save</button></div>`;
      const i = $(".tinput", b);
      setTimeout(() => {
        i.focus();
        i.select();
      }, 60);
      i.addEventListener("keydown", (e) => {
        if (e.key === "Enter") $("[data-m=saveName]", b).click();
      });
      return;
    }
    if (mode === "delete") {
      b.innerHTML = `${head}<div class="callout lb-warn">${icon("trash")}<div><b>Delete "${esc(p.name)}" for good?</b> Its beat, lyrics, artwork and saved versions go away, plus any recordings no other song uses. This can't be undone. If you might want it later, make a backup first.</div></div>
        <div class="row2" style="margin-top:14px"><button class="key" data-m="back">Keep it</button><button class="key danger" data-m="del">${icon("trash")}Delete song</button></div>`;
      return;
    }
    if (mode === "album") {
      b.innerHTML = `${head}<div class="fl lb-fl">Add to an album, EP or single</div>
        <div class="blist">${albums.length ? albums.map((a) => {
        const inA = (a.songs || []).includes(id2);
        return `<button class="srow lb-pick${inA ? " on" : ""}" data-alb="${a.id}" aria-pressed="${inA}">${icon(inA ? "check" : "plus")}<span class="bt">${esc(a.title)}</span><small>${a.type === "ep" ? "EP" : a.type === "single" ? "Single" : "Album"}, ${(a.songs || []).length} song${(a.songs || []).length === 1 ? "" : "s"}</small></button>`;
      }).join("") : '<p class="hint">No albums yet.</p>'}</div>
        <div class="row2" style="margin-top:12px"><button class="key" data-m="back">Done</button><button class="key" data-m="newAlbum">${icon("plus")}New album</button></div>`;
      return;
    }
    const fin = p.status === "finished";
    b.innerHTML = `${head}
      <div class="lb-acts">
        <button data-m="open" data-go="beat">${icon("beat")}<span>Beat Maker</span></button>
        <button data-m="open" data-go="studio">${icon("mic")}<span>Record</span></button>
        <button data-m="open" data-go="lyrics">${icon("pen")}<span>Lyrics</span></button>
        <button data-m="play">${icon(nowPlayingId() === id2 ? "stop" : "play")}<span>${nowPlayingId() === id2 ? "Stop" : "Play"}</span></button>
        <button data-m="export">${icon("share")}<span>Export</span></button>
        <button data-m="art">${icon("image")}<span>Artwork</span></button>
      </div>
      <div class="blist">
        <button class="srow" data-m="rename">${icon("text")}<span class="bt">Rename</span></button>
        <button class="srow" data-m="dup">${icon("copy")}<span class="bt">Duplicate</span><small>Makes a copy you can change</small></button>
        <button class="srow" data-m="status">${icon(fin ? "pen" : "check")}<span class="bt">${fin ? "Mark as draft" : "Mark as finished"}</span></button>
        <button class="srow" data-m="fav">${icon(p.fav ? "heartfill" : "heart")}<span class="bt">${p.fav ? "Remove from favorites" : "Add to favorites"}</span></button>
        <button class="srow" data-m="album">${icon("album")}<span class="bt">Add to album</span><small>${albums.filter((a) => (a.songs || []).includes(id2)).map((a) => esc(a.title)).join(", ")}</small></button>
        <button class="srow" data-m="version">${icon("clock")}<span class="bt">Save a version</span><small>A snapshot you can go back to</small></button>
        <button class="srow lb-danger" data-m="askdel">${icon("trash")}<span class="bt">Delete</span></button>
      </div>`;
  };
  b.onclick = async (e) => {
    const al = e.target.closest("[data-alb]");
    if (al) {
      const list = storage.albums(), a = list.find((x) => x.id === al.dataset.alb);
      if (a) {
        a.songs = a.songs || [];
        if (a.songs.includes(id2)) a.songs = a.songs.filter((s) => s !== id2);
        else a.songs.push(id2);
        a.updated = Date.now();
        storage.saveAlbums(list);
        toast(a.songs.includes(id2) ? `Added to "${a.title}"` : `Removed from "${a.title}"`);
      }
      return draw();
    }
    const m = e.target.closest("[data-m]");
    if (!m) return;
    const p = getSong(id2);
    switch (m.dataset.m) {
      case "back":
        mode = null;
        draw();
        break;
      case "rename":
        mode = "rename";
        draw();
        break;
      case "saveName": {
        const v = ($(".tinput", b).value || "").trim().slice(0, 40) || "Untitled Song";
        editSong(id2, (q) => {
          q.name = v;
        });
        mode = null;
        draw();
        toast("Renamed");
        break;
      }
      case "askdel":
        mode = "delete";
        draw();
        break;
      case "del": {
        m.disabled = true;
        await deleteSong(id2);
        app.closeSheet();
        toast(`Deleted "${p.name}"`);
        break;
      }
      case "album":
        mode = "album";
        draw();
        break;
      case "newAlbum":
        app.ui.newAlbumWith = id2;
        app.go("albums");
        break;
      case "dup": {
        const c = duplicateSong(id2);
        if (c) {
          toast(`Made "${c.name}"`);
          app.closeSheet();
        }
        break;
      }
      case "status":
        editSong(id2, (q) => {
          q.status = q.status === "finished" ? "draft" : "finished";
        });
        toast(p.status === "finished" ? "Marked finished. Nice work!" : "Back to draft");
        draw();
        break;
      case "fav":
        editSong(id2, (q) => {
          q.fav = !q.fav;
        });
        draw();
        break;
      case "version":
        await saveVersion(getSong(id2), "Saved from My Songs");
        toast("Version saved. Find it in Projects.");
        break;
      case "play":
        playSong(id2);
        app.closeSheet();
        break;
      case "open":
        if (id2 !== app.p.id) app.loadProject(p);
        app.go(m.dataset.go);
        break;
      case "export":
        if (id2 !== app.p.id) app.loadProject(p);
        app.openSheet("export");
        break;
      case "art": {
        app.closeSheet();
        openArtwork({ title: p.name, design: p.artwork && p.artwork.design, onSave: (design, thumb) => {
          editSong(id2, (q) => {
            q.artwork = { design, thumb };
          });
          app.render();
        } });
        break;
      }
    }
  };
  draw();
  return { title: "Song" };
};

// app/js/ui/albums.js
var TYPES = { album: "Album", ep: "EP", single: "Single" };
var TYPE_HINT = { album: "A full project, usually 7 or more songs.", ep: "A short project, usually 3 to 6 songs.", single: "One song (sometimes two or three) to share on its own." };
var load = () => storage.albums();
var save = (list) => {
  if (!storage.saveAlbums(list)) toast("Couldn't save. Your browser storage may be full.");
};
function albumArt(a, size) {
  if (a.artwork && a.artwork.thumb) return `<img class="art" src="${a.artwork.thumb}" width="${size}" height="${size}" alt="">`;
  let h = 0;
  for (const c of a.id) h = h * 31 + c.charCodeAt(0) >>> 0;
  const cols = ["#9a7bff", "#ff62b6", "#45b8ff", "#2fd6b5", "#ffad1f", "#ff5a3c"];
  return `<span class="art gen" style="--a:${cols[h % 6]};--b:${cols[(h >>> 4) % 6]};width:${size}px;height:${size}px">${icon("album")}</span>`;
}
var songSecs = (p) => p && (p.song.length || (p.audio || []).some((t) => t.clips.length)) ? songBars(p) * barSeconds(p.bpm) : 0;
function createAlbum({ title, type = "album", songs = [] }) {
  const a = { id: "a" + newId(), title: (title || "Untitled").slice(0, 60), type, desc: "", release: "", status: "draft", songs, artwork: null, created: Date.now(), updated: Date.now() };
  const list = load();
  list.unshift(a);
  save(list);
  return a;
}
function mountAlbums(el2) {
  el2.innerHTML = '<div class="scroll-y lib"></div><div></div>';
  const root = el2.firstChild;
  nowBar(el2.lastChild);
  let openId = null, filter = "all", askDel = false, sig = "";
  const album = () => load().find((a) => a.id === openId);
  const edit = (fn) => {
    const list = load(), a = list.find((x) => x.id === openId);
    if (!a) return;
    fn(a);
    a.updated = Date.now();
    save(list);
    return a;
  };
  function drawList() {
    const list = load().sort((a, b) => b.updated - a.updated);
    const rows = list.filter((a) => filter === "all" || a.type === filter);
    root.innerHTML = `${pageHead("My Albums", `${list.length} album${list.length === 1 ? "" : "s"}, EPs and singles`, `<button class="key primary" data-a="new">${icon("plus")}New</button>`)}
      <div class="chips lb-achips">${[["all", "All"], ["album", "Albums"], ["ep", "EPs"], ["single", "Singles"]].map(([k, n]) => `<button data-f="${k}" class="${filter === k ? "on" : ""}">${n}</button>`).join("")}</div>
      ${!list.length ? empty2("album", "No albums yet", "Group your songs into an album, an EP, or a single. Add artwork and put the songs in order.", `<button class="key primary" data-a="new">${icon("plus")}Make an album</button>`) : !rows.length ? empty2("album", `No ${filter === "ep" ? "EPs" : TYPES[filter].toLowerCase() + "s"} yet`, "Make one with the New button.") : `<div class="lb-agrid">${rows.map((a) => {
      const n = (a.songs || []).filter((id2) => storage.index().some((x) => x.id === id2)).length;
      return `<button class="lb-acard" data-open="${a.id}">${albumArt(a, 200)}<b>${esc(a.title)}</b><small>${TYPES[a.type] || "Album"}, ${n} song${n === 1 ? "" : "s"}</small><em class="lb-st ${a.status === "released" ? "fin" : ""}">${a.status === "released" ? "Released" : "Draft"}</em></button>`;
    }).join("")}</div>`}`;
  }
  function drawDetail() {
    const a = album();
    if (!a) {
      openId = null;
      return drawList();
    }
    const idx = new Set(storage.index().map((x) => x.id));
    const songs = (a.songs || []).filter((id2) => idx.has(id2)).map((id2) => getSong(id2)).filter(Boolean);
    const total = songs.reduce((s, p) => s + songSecs(p), 0), playing = nowPlayingId();
    root.innerHTML = `
      <button class="link lb-back" data-a="back">${icon("back")}My Albums</button>
      <div class="lb-ahead">
        <button class="lb-acover" data-a="art" aria-label="Edit artwork">${albumArt(a, 220)}<span class="lb-acl">${icon("image")}Edit artwork</span></button>
        <div class="lb-afields">
          <input class="tinput lb-atitle" data-f="title" maxlength="60" value="${esc(a.title)}" aria-label="Title">
          <div class="seg" data-g="type">${Object.entries(TYPES).map(([k, n]) => `<button data-v="${k}" class="${a.type === k ? "on" : ""}">${n}</button>`).join("")}</div>
          <div class="seg" data-g="status"><button data-v="draft" class="${a.status !== "released" ? "on" : ""}">Draft</button><button data-v="released" class="${a.status === "released" ? "on" : ""}">Released</button></div>
          <label class="lb-date"><span>Release date</span><input type="date" class="tinput" data-f="release" value="${esc(a.release || "")}"></label>
        </div>
      </div>
      <textarea class="tarea" data-f="desc" maxlength="1000" rows="3" placeholder="What is this ${TYPES[a.type].toLowerCase()} about? Who is it for?" aria-label="Description">${esc(a.desc || "")}</textarea>
      <div class="sec-h"><h3>Tracks</h3><span>${songs.length} song${songs.length === 1 ? "" : "s"}${total ? `, about ${fmtTime(total)}` : ""}</span></div>
      <div class="lb-tracks">${songs.length ? songs.map((p, i) => `<div class="lb-track" data-id="${p.id}" data-i="${i}">
          <span class="lb-drag" aria-label="Drag to reorder" title="Drag to reorder">${icon("grid")}</span><span class="lb-num">${i + 1}</span>
          <button class="lb-art${playing === p.id ? " on" : ""}" data-a="play" aria-label="${playing === p.id ? "Stop" : "Play"} ${esc(p.name)}">${artThumb(p, 44)}<span class="lb-ov">${icon(playing === p.id ? "stop" : "play")}</span></button>
          <span class="lb-tt"><b>${esc(p.name)}</b><small>${songSecs(p) ? fmtTime(songSecs(p)) + ", " : ""}${p.status === "finished" ? "finished" : "draft"}</small></span>
          <button class="tool" data-a="up" aria-label="Move up" ${i ? "" : "disabled"}>${icon("up")}</button><button class="tool" data-a="down" aria-label="Move down" ${i < songs.length - 1 ? "" : "disabled"}>${icon("down")}</button>
          <button class="tool" data-a="rm" aria-label="Remove from ${esc(a.title)}">${icon("close")}</button></div>`).join("") : `<p class="hint">No songs yet. ${TYPE_HINT[a.type]}</p>`}</div>
      <button class="key wide" data-a="add" style="margin-top:12px">${icon("plus")}Add songs</button>
      <div class="divider"></div>
      ${askDel ? `<div class="callout lb-warn">${icon("trash")}<div><b>Delete "${esc(a.title)}"?</b> The songs stay in My Songs. Only the album goes away.</div></div><div class="row2" style="margin-top:10px"><button class="key" data-a="keep">Keep it</button><button class="key danger" data-a="del">${icon("trash")}Delete album</button></div>` : `<button class="key danger wide" data-a="askdel">${icon("trash")}Delete album</button>`}
      <p class="hint">Made ${fmtDate(a.created)}, edited ${ago2(a.updated)}.</p>`;
  }
  const draw = () => openId ? drawDetail() : drawList();
  let typeT = 0;
  root.addEventListener("input", (e) => {
    const f = e.target.dataset.f;
    if (!f || !openId) return;
    const v = e.target.value;
    clearTimeout(typeT);
    typeT = setTimeout(() => edit((a) => {
      a[f] = f === "title" ? (v.trim() || "Untitled").slice(0, 60) : v;
    }), 250);
  });
  root.addEventListener("change", (e) => {
    if (e.target.dataset.f) {
      clearTimeout(typeT);
      const f = e.target.dataset.f, v = e.target.value;
      edit((a) => {
        a[f] = f === "title" ? (v.trim() || "Untitled").slice(0, 60) : v;
      });
    }
  });
  root.addEventListener("click", (e) => {
    const f = e.target.closest("[data-f]:not(input):not(textarea)");
    if (f && !openId) {
      filter = f.dataset.f;
      return draw();
    }
    const o = e.target.closest("[data-open]");
    if (o) {
      openId = o.dataset.open;
      askDel = false;
      draw();
      root.scrollTop = 0;
      return;
    }
    const g = e.target.closest("[data-g] button");
    if (g) {
      const k = g.parentNode.dataset.g;
      edit((a) => {
        a[k] = g.dataset.v;
      });
      return draw();
    }
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const row2 = b.closest("[data-id]"), id2 = row2 && row2.dataset.id;
    switch (b.dataset.a) {
      case "new":
        app.openSheet("album", {});
        break;
      case "back":
        openId = null;
        draw();
        break;
      case "play":
        playSong(id2);
        draw();
        break;
      case "up":
      case "down": {
        edit((a) => {
          const s = a.songs, i = s.indexOf(id2), j = i + (b.dataset.a === "up" ? -1 : 1);
          if (i >= 0 && j >= 0 && j < s.length) [s[i], s[j]] = [s[j], s[i]];
        });
        draw();
        break;
      }
      case "rm":
        edit((a) => {
          a.songs = a.songs.filter((s) => s !== id2);
        });
        draw();
        toast("Removed from the album. The song is still in My Songs.");
        break;
      case "add":
        app.openSheet("albumAdd", { id: openId });
        break;
      case "askdel":
        askDel = true;
        draw();
        break;
      case "keep":
        askDel = false;
        draw();
        break;
      case "del": {
        const a = album();
        save(load().filter((x) => x.id !== openId));
        openId = null;
        askDel = false;
        draw();
        toast(`Deleted "${a.title}"`);
        break;
      }
      case "art": {
        const a = album();
        openArtwork({ title: a.title, design: a.artwork && a.artwork.design, onSave: (design, thumb) => {
          edit((x) => {
            x.artwork = { design, thumb };
          });
          draw();
        } });
        break;
      }
    }
  });
  let dragI = null;
  root.addEventListener("pointerdown", (e) => {
    const h = e.target.closest(".lb-drag");
    if (!h) return;
    e.preventDefault();
    dragI = +h.closest("[data-i]").dataset.i;
    root.setPointerCapture(e.pointerId);
    h.closest(".lb-track").classList.add("drag");
  });
  root.addEventListener("pointermove", (e) => {
    if (dragI === null) return;
    const hit2 = document.elementFromPoint(e.clientX, e.clientY), row2 = hit2 && hit2.closest(".lb-track");
    if (!row2) return;
    const j = +row2.dataset.i;
    if (j === dragI) return;
    const ids = $$(".lb-track", root).map((r) => r.dataset.id);
    edit((a) => {
      const s = a.songs.filter((x) => ids.includes(x));
      const [m] = s.splice(dragI, 1);
      s.splice(j, 0, m);
      a.songs = s;
    });
    dragI = j;
    drawDetail();
    const nr = $(`.lb-track[data-i="${j}"]`, root);
    if (nr) nr.classList.add("drag");
  });
  const end = () => {
    if (dragI !== null) {
      dragI = null;
      drawDetail();
    }
  };
  root.addEventListener("pointerup", end);
  root.addEventListener("pointercancel", end);
  return {
    update() {
      if (app.ui.openAlbum) {
        openId = app.ui.openAlbum;
        delete app.ui.openAlbum;
        askDel = false;
        sig = "";
      }
      if (app.ui.newAlbumWith) {
        const s2 = app.ui.newAlbumWith;
        delete app.ui.newAlbumWith;
        setTimeout(() => app.openSheet("album", { songs: [s2] }), 0);
      }
      if (document.activeElement && root.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
      const s = JSON.stringify(load()) + storage.index().map((x) => x.id + x.updated).join() + nowPlayingId() + openId;
      if (s !== sig) {
        sig = s;
        draw();
      }
    },
    hide() {
      if (!keepsPlaying() && app.engine.playing && nowPlayingId()) app.togglePlay();
    },
    open(id2) {
      openId = id2;
      askDel = false;
      draw();
    }
  };
}
SHEETS.album = (b, { songs = [] } = {}) => {
  let type = "album";
  const draw = () => {
    b.innerHTML = `<div class="field"><div class="fl">What are you making?</div><div class="seg" data-g="type">${Object.entries(TYPES).map(([k, n]) => `<button data-v="${k}" class="${k === type ? "on" : ""}">${n}</button>`).join("")}</div>
      <p class="hint">${TYPE_HINT[type]}</p></div>
      <div class="field"><div class="fl">Title</div><input class="tinput" maxlength="60" placeholder="My first ${TYPES[type].toLowerCase()}" aria-label="Title"></div>
      ${songs.length ? `<p class="hint">Starts with "${esc((getSong(songs[0]) || {}).name || "")}".</p>` : ""}
      <button class="key primary wide" data-a="create" style="margin-top:6px">${icon("plus")}Create ${TYPES[type]}</button>`;
  };
  b.onclick = (e) => {
    const g = e.target.closest("[data-g] button");
    if (g) {
      const v = $(".tinput", b).value;
      type = g.dataset.v;
      draw();
      $(".tinput", b).value = v;
      return;
    }
    if (e.target.closest("[data-a=create]")) {
      const title = $(".tinput", b).value.trim() || `My ${TYPES[type]}`;
      const a = createAlbum({ title, type, songs });
      app.ui.openAlbum = a.id;
      app.go("albums");
      toast(`Made "${a.title}". Add songs and artwork.`);
    }
  };
  draw();
  setTimeout(() => {
    const i = $(".tinput", b);
    i && i.focus();
  }, 80);
  return { title: "New album, EP or single" };
};
SHEETS.albumAdd = (b, { id: id2 }) => {
  const draw = () => {
    const a = load().find((x) => x.id === id2);
    if (!a) return app.closeSheet();
    const idx = storage.index();
    b.innerHTML = idx.length ? `<div class="blist">${idx.map((x) => {
      const on = (a.songs || []).includes(x.id);
      const p = getSong(x.id);
      return `<button class="srow lb-pick${on ? " on" : ""}" data-s="${x.id}" aria-pressed="${on}">${p ? artThumb(p, 36) : ""}<span class="bt">${esc(x.name)}</span>${icon(on ? "check" : "plus")}</button>`;
    }).join("")}</div>
      <button class="key primary wide sticky" data-a="done" style="margin-top:14px">Done</button>` : empty2("music", "No songs yet", "Make a song first, then add it here.");
  };
  b.onclick = (e) => {
    const s = e.target.closest("[data-s]");
    if (s) {
      const list = load(), a = list.find((x) => x.id === id2);
      a.songs = a.songs || [];
      if (a.songs.includes(s.dataset.s)) a.songs = a.songs.filter((x) => x !== s.dataset.s);
      else a.songs.push(s.dataset.s);
      a.updated = Date.now();
      save(list);
      return draw();
    }
    if (e.target.closest("[data-a=done]")) app.closeSheet();
  };
  draw();
  return { title: "Add songs" };
};

// app/js/ui/studio.js
init_theory();

// app/js/audio/recorder.js
var WORKLET = `class BBRec extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.port.onmessage = (e) => { this.on = e.data === 'rec'; if (e.data === 'rec') this.port.postMessage({ start: currentFrame }); }; }
  process(inputs) {
    const i = inputs[0];
    if (this.on && i && i[0]) this.port.postMessage({ frame: currentFrame, ch: i.map(c => c.slice()) });
    return true;
  }
} registerProcessor('bb-rec', BBRec);`;
var loaded = /* @__PURE__ */ new WeakSet();
function micError(e) {
  const n = e && e.name;
  if (!window.isSecureContext) return "Recording needs a secure (https) connection. Open BiggieBeats from its https link.";
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return "This browser can't record audio. Try Safari on iPhone or Chrome on a computer.";
  if (n === "NotAllowedError" || n === "SecurityError") return "BiggieBeats is not allowed to use the microphone. Allow it in your browser or phone settings, then try again.";
  if (n === "NotFoundError" || n === "OverconstrainedError") return "No microphone was found. Plug one in or pick another in Settings.";
  if (n === "NotReadableError" || n === "AbortError") return "The microphone is busy in another app. Close it and try again.";
  return "Couldn't start the microphone. " + (e && e.message || "");
}
async function listInputs() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput").map((d) => ({ id: d.deviceId, label: d.label || "Microphone" }));
  } catch {
    return [];
  }
}
async function listOutputs() {
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audiooutput").map((d) => ({ id: d.deviceId, label: d.label || "Speaker" }));
  } catch {
    return [];
  }
}
function createRecorder(ctx, { deviceId = null, channels = 1 } = {}) {
  let stream = null, src = null, node = null, an = null, mon = null, chunks = [], startFrame = null, state2 = "idle";
  const lvl = new Float32Array(1024);
  const r = {
    get state() {
      return state2;
    },
    get stream() {
      return stream;
    },
    async open() {
      if (stream) return;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error("unsupported"), { name: "Unsupported" });
      stream = await openMicStream({ audio: {
        deviceId: deviceId ? { exact: deviceId } : void 0,
        channelCount: channels,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      } });
      src = ctx.createMediaStreamSource(stream);
      an = ctx.createAnalyser();
      an.fftSize = 1024;
      src.connect(an);
      mon = ctx.createGain();
      mon.gain.value = 0;
      src.connect(mon);
      mon.connect(ctx.destination);
      if (ctx.audioWorklet && window.AudioWorkletNode) {
        if (!loaded.has(ctx)) {
          await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" })));
          loaded.add(ctx);
        }
        node = new AudioWorkletNode(ctx, "bb-rec", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: channels, channelCountMode: "explicit" });
        node.port.onmessage = ({ data }) => {
          if (data.start !== void 0) {
            if (startFrame === null) startFrame = data.start;
            return;
          }
          if (state2 === "rec") chunks.push(data.ch);
        };
      } else {
        node = ctx.createScriptProcessor(4096, channels, channels);
        node.onaudioprocess = (e) => {
          if (state2 !== "rec") return;
          if (startFrame === null) startFrame = Math.round(e.playbackTime * ctx.sampleRate);
          const ch = [];
          for (let c = 0; c < channels; c++) ch.push(e.inputBuffer.getChannelData(Math.min(c, e.inputBuffer.numberOfChannels - 1)).slice());
          chunks.push(ch);
        };
      }
      const sink = ctx.createGain();
      sink.gain.value = 0;
      src.connect(node);
      node.connect(sink);
      sink.connect(ctx.destination);
    },
    // Hear yourself (use headphones, or the speaker feeds back into the mic).
    monitor(on, gain = 0.9) {
      if (mon) mon.gain.setTargetAtTime(on ? gain : 0, ctx.currentTime, 0.02);
    },
    // Input level 0..1 for meters.
    level() {
      if (!an) return 0;
      an.getFloatTimeDomainData(lvl);
      let m = 0;
      for (let i = 0; i < lvl.length; i++) m = Math.max(m, Math.abs(lvl[i]));
      return m;
    },
    start() {
      chunks = [];
      startFrame = null;
      state2 = "rec";
      if (node.port) node.port.postMessage("rec");
    },
    pause() {
      if (state2 === "rec") {
        state2 = "paused";
        if (node.port) node.port.postMessage("pause");
      }
    },
    resume() {
      if (state2 === "paused") {
        state2 = "rec";
        if (node.port) node.port.postMessage("rec");
      }
    },
    // Ends the take. Returns { channels, sr, startTime (context seconds of the first sample), latency (s) }.
    stop() {
      if (node && node.port) node.port.postMessage("stop");
      state2 = "idle";
      const n = chunks.reduce((a, c) => a + c[0].length, 0);
      const out = Array.from({ length: channels }, () => new Float32Array(n));
      let o = 0;
      for (const c of chunks) {
        out.forEach((ch, i) => ch.set(c[Math.min(i, c.length - 1)], o));
        o += c[0].length;
      }
      chunks = [];
      const st = stream && stream.getAudioTracks()[0] && stream.getAudioTracks()[0].getSettings ? stream.getAudioTracks()[0].getSettings() : {};
      const latency2 = (ctx.outputLatency || 0) + (ctx.baseLatency || 0) + (typeof st.latency === "number" ? st.latency : 0.01);
      return { channels: out, sr: ctx.sampleRate, startTime: startFrame === null ? ctx.currentTime : startFrame / ctx.sampleRate, latency: latency2 };
    },
    close() {
      state2 = "idle";
      try {
        src && src.disconnect();
        node && node.disconnect();
        mon && mon.disconnect();
      } catch {
      }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = src = node = an = mon = null;
    }
  };
  return r;
}

// app/js/ui/studio.js
init_dsp();
var PCOL2 = ["#ff7a59", "#ffc44d", "#7fd36b", "#6cb8ff"];
var ZOOMS = [8, 12, 18, 26, 38, 56, 84, 124, 180];
var MAX_TRACKS = 16;
var KINDS2 = {
  lead: { name: "Lead vocal", desc: "Your main voice", opts: {} },
  double: { name: "Double", desc: "Sing the same part again to make it bigger", opts: { vol: 0.62, pan: -0.2 } },
  harmony: { name: "Harmony", desc: "A higher or lower part that fits the lead", opts: { vol: 0.6, pan: 0.25 } },
  bgv: { name: "Background vocals", desc: "Oohs, aahs, ad-libs and shouts", opts: { vol: 0.5, send: 0.4, pan: -0.3 } },
  import: { name: "Imported audio", desc: "Bring in a recording or loop from your files", opts: { send: 0.04, dly: 0, fx: { comp: 0 } } }
};
var S = {
  shown: false,
  sel: null,
  // selected track id: recording goes here
  clip: null,
  // selected clip { t, c }
  from: 0,
  // start bar (tap the ruler)
  zoom: clamp2(storage.pref("studioZoom", 4), 0, ZOOMS.length - 1),
  snap: storage.pref("studioSnap", true),
  beat: storage.pref("studioBeat", true),
  countIn: storage.pref("studioCountIn", true),
  monitor: !!storage.pref("monitor", false),
  rec: null,
  // open recorder (mic)
  phase: "idle",
  // idle | opening | count | rec | paused | saving
  ses: null,
  // the current recording session
  live: null,
  // what is being recorded right now, for drawing
  err: null,
  // mic error message
  busy: null,
  // loading message (import)
  hot: 0,
  // when the input last clipped
  clean: { busy: false, progress: 0 },
  sig: ""
};
var bar = () => barSeconds(app.p.bpm);
var pps = () => ZOOMS[S.zoom];
var songOn = (p) => p.songMode && p.song.length > 0;
var trackOf = (id2, p = app.p) => (p.audio || []).find((t) => t.id === id2);
var colorOf = (id2, p = app.p) => VOCAL_COLORS[Math.max(0, (p.audio || []).findIndex((t) => t.id === id2)) % VOCAL_COLORS.length];
var clipOf = (tid, cid, p = app.p) => {
  const t = trackOf(tid, p);
  return t && t.clips.find((c) => c.id === cid);
};
var fmt = (s) => {
  s = Math.max(0, s);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor(s * 10 % 10)}`;
};
var keyName = (p) => `${NOTE_NAMES[p.root]} ${(SCALE_LABELS[p.scale] || "").toLowerCase()}`;
var recording = () => ["count", "rec", "paused"].includes(S.phase);
var latency = (data) => {
  const ms = storage.pref("latencyMs", null);
  return typeof ms === "number" && ms >= 0 ? ms / 1e3 : data.latency || 0;
};
var estLatency = () => {
  const c = app.engine.ctx;
  return latency({ latency: c ? (c.outputLatency || 0) + (c.baseLatency || 0) + 0.01 : 0 });
};
var metas = /* @__PURE__ */ new Map();
var metaWait = /* @__PURE__ */ new Map();
function takeMeta(id2) {
  if (metas.has(id2)) return Promise.resolve(metas.get(id2));
  if (!metaWait.has(id2)) metaWait.set(id2, takes.meta(id2).then((m) => {
    if (m) metas.set(id2, m);
    metaWait.delete(id2);
    return m;
  }).catch(() => null));
  return metaWait.get(id2);
}
function uniqueName(base) {
  const names = new Set(app.p.audio.map((t) => t.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} ${i}`)) return `${base} ${i}`;
}
function addTrack(kind, extra = {}) {
  if (app.p.audio.length >= MAX_TRACKS) {
    toast("A song can hold 16 audio tracks. Delete one to add another.");
    return null;
  }
  const K2 = KINDS2[kind] || KINDS2.lead;
  const t = newAudioTrack({ ...K2.opts, ...extra, kind, name: extra.name ? uniqueName(extra.name) : uniqueName(K2.name) });
  app.commit((p) => {
    p.audio.push(t);
  }, { mix: true, label: "Add track" });
  S.sel = t.id;
  S.clip = null;
  app.render();
  return t.id;
}
function armedTrack() {
  if (S.sel && trackOf(S.sel)) return S.sel;
  if (app.p.audio.length) {
    S.sel = app.p.audio[0].id;
    return S.sel;
  }
  return addTrack("lead");
}
var syncN = 0;
async function resync() {
  const ctx = app.engine.ctx;
  if (!ctx) return;
  const n = ++syncN;
  await app.audioLayer.refresh(ctx, app.p);
  if (n !== syncN || !app.engine.playing || !app.engine.bus) return;
  const pos = app.engine.position();
  if (pos == null) return;
  const lead = 0.05, at = pos + (ctx.outputLatency || 0) * 0.5 + lead;
  app.audioLayer.start(ctx, app.engine.bus, ctx.currentTime + lead, app.p, at / stepDuration(app.p.bpm));
}
function playFrom(b) {
  const p = app.p;
  if (songOn(p)) {
    app.ui.songPos = b % (songBars(p) || 1);
    app.ui.playPat = patternAt(p, app.ui.songPos);
  } else {
    app.ui.playPat = app.ui.pattern;
    app.ui.songPos = 0;
  }
  app.engine.play({ fromBar: b });
}
async function openMic() {
  if (S.rec) return S.rec;
  const ctx = app.engine.unlock();
  const deviceId = storage.pref("micId", null) || null;
  const channels = +storage.pref("recChannels", 1) === 2 ? 2 : 1;
  let r = createRecorder(ctx, { deviceId, channels });
  try {
    try {
      await r.open();
    } catch (e) {
      if (!deviceId || !["NotFoundError", "OverconstrainedError"].includes(e && e.name)) throw e;
      r = createRecorder(ctx, { channels });
      await r.open();
      toast("Your chosen mic wasn't found, so the built-in mic is on.");
    }
  } catch (e) {
    throw e;
  }
  S.rec = r;
  r.monitor(S.monitor);
  if (ctx.state !== "running") ctx.resume().catch(() => {
  });
  kick();
  return r;
}
function closeMic() {
  if (!S.rec) return;
  try {
    S.rec.close();
  } catch {
  }
  S.rec = null;
}
function click(ctx, t, accent) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(accent ? 0.9 : 0.55, t + 2e-3);
  g.gain.exponentialRampToValueAtTime(1e-3, t + 0.05);
  o.connect(g);
  g.connect(app.engine.bus ? app.engine.bus.click : ctx.destination);
  o.start(t);
  o.stop(t + 0.06);
}
function setPhase(ph) {
  S.phase = ph;
  app.ui.recording = recording();
  app.render();
}
async function startRecord() {
  if (S.phase !== "idle") return;
  S.err = null;
  setPhase("opening");
  let r;
  try {
    r = await openMic();
  } catch (e) {
    S.err = micError(e);
    setPhase("idle");
    return;
  }
  const tid = armedTrack();
  if (!tid) {
    setPhase("idle");
    return;
  }
  const ctx = app.engine.ctx, p = app.p, B = bar();
  if (songOn(p) && S.from >= songBars(p)) S.from = Math.max(0, songBars(p) - 1);
  const ses = S.ses = { track: tid, withBeat: false, timers: [], elapsed: 0, lastCtx: null, anchor: null, base: S.from * B, ref: null, comp: false, punch: 0, saves: [] };
  S.clip = null;
  if (app.engine.playing) {
    ses.withBeat = true;
    ses.comp = true;
    capture();
    return;
  }
  ses.withBeat = S.beat;
  const lead = S.countIn ? B : 0, T = ctx.currentTime + 0.12, down = T + lead;
  if (S.countIn) {
    for (let k = 0; k < 4; k++) click(ctx, T + k * B / 4, k === 0);
    ses.countEnd = down;
    setPhase("count");
  }
  const at = (t, fn) => {
    ses.timers.push(setTimeout(fn, Math.max(0, (t - ctx.currentTime) * 1e3)));
  };
  if (ses.withBeat) {
    ses.comp = true;
    at(down - 0.075, () => {
      if (S.ses === ses && S.phase !== "idle") playFrom(S.from);
    });
    at(down - 0.15, () => {
      if (S.ses === ses) capture();
    });
  } else if (S.countIn) {
    ses.comp = true;
    ses.ref = down;
    at(down - 0.15, () => {
      if (S.ses === ses) capture();
    });
  } else {
    capture();
  }
}
function capture() {
  const ses = S.ses, r = S.rec;
  if (!ses || !r) return;
  if (S.phase === "paused" && !ses.withBeat) r.resume();
  else r.start();
  const now2 = app.engine.ctx.currentTime;
  ses.lastCtx = now2;
  ses.capCtx = now2;
  if (!ses.withBeat && ses.ref == null) ses.ref = now2;
  if (!S.live || ses.withBeat) S.live = { start: ses.withBeat ? Math.max(0, ses.punch || S.from * bar() - 0.15) : ses.base, levels: [], fresh: ses.withBeat };
  S.sig = "";
  setPhase("rec");
}
function anchorNow() {
  const ses = S.ses, ctx = app.engine.ctx;
  if (!ses || !ses.withBeat || ses.anchor != null || !app.engine.playing) return;
  const pos = app.engine.position();
  if (pos != null && pos > 0.02) ses.anchor = pos + (ctx.outputLatency || 0) * 0.5 - ctx.currentTime;
}
function segMap(ses) {
  if (ses.withBeat) {
    const a = ses.anchor;
    return a == null ? null : (t) => t + a;
  }
  return (t) => ses.base + (t - ses.ref);
}
function endSegment() {
  const ses = S.ses, r = S.rec;
  if (!ses || !r) return;
  anchorNow();
  const data = r.stop();
  const seg = { track: ses.track, map: segMap(ses), comp: ses.comp, punch: ses.punch, project: app.p.id };
  ses.saves.push(saveTake(data, seg).catch((e) => {
    console.warn(e);
    toast(/quota|full/i.test(String(e && e.name + e.message)) ? "Your device is out of room for recordings. Free up space in Settings, Storage." : "Couldn't save that take.");
  }));
}
function togglePause() {
  const ses = S.ses;
  if (!ses) return;
  if (S.phase === "rec") {
    if (ses.withBeat) {
      anchorNow();
      const ctx = app.engine.ctx, map = segMap(ses);
      ses.resumeAt = map ? map(ctx.currentTime) - (ses.comp ? estLatency() : 0) : S.from * bar();
      endSegment();
      S.phase = "paused";
      app.engine.stop();
    } else S.rec.pause();
    ses.lastCtx = null;
    setPhase("paused");
  } else if (S.phase === "paused") {
    if (ses.withBeat) {
      const B = bar(), at = Math.max(0, ses.resumeAt || 0);
      let b = Math.floor(at / B);
      if (at - b * B < 0.6 && b > 0) b--;
      ses.punch = at;
      ses.anchor = null;
      playFrom(b);
      capture();
    } else capture();
  }
}
async function stopRecord() {
  const ses = S.ses;
  if (!ses) return setPhase("idle");
  ses.timers.forEach(clearTimeout);
  const was = S.phase;
  if (was === "rec" || was === "paused" && !ses.withBeat) endSegment();
  S.phase = "saving";
  if (ses.withBeat && app.engine.playing) app.engine.stop();
  S.live = null;
  setPhase(ses.saves.length ? "saving" : "idle");
  await Promise.all(ses.saves);
  if (S.ses === ses) S.ses = null;
  if (!S.shown) closeMic();
  S.sig = "";
  setPhase("idle");
}
function cancelCount() {
  const ses = S.ses;
  if (!ses) return;
  ses.timers.forEach(clearTimeout);
  if (S.rec && S.rec.state !== "idle") S.rec.stop();
  if (ses.withBeat && app.engine.playing) app.engine.stop();
  S.ses = null;
  S.live = null;
  setPhase("idle");
}
function toggleRecord() {
  if (S.phase === "idle") return startRecord();
  if (S.phase === "count") return cancelCount();
  if (S.phase === "rec" || S.phase === "paused") return stopRecord();
}
var shiftChannels = (chs, n) => chs.map((c) => {
  if (n === 0) return c;
  if (n > 0) {
    const o = new Float32Array(c.length + n);
    o.set(c, n);
    return o;
  }
  return c.slice(Math.min(c.length - 1, -n));
});
async function saveTake(data, seg) {
  const { channels, sr, startTime } = data;
  const n = channels[0] ? channels[0].length : 0;
  if (!seg.map || n < sr * 0.3) {
    toast("That take was too short to keep.");
    return null;
  }
  let start = seg.map(startTime) - (seg.comp ? latency(data) : 0), offset = 0;
  const floor = Math.max(0, seg.punch || 0);
  if (start < floor) {
    offset = floor - start;
    start = floor;
  }
  if (n / sr - offset < 0.25) {
    toast("That take was too short to keep.");
    return null;
  }
  const own2 = seg.project === app.p.id;
  const p = own2 ? app.p : storage.load(seg.project);
  const tr = p && trackOf(seg.track, p);
  if (!tr) return null;
  const target = tr.clips.find((c) => Math.abs(c.start - start) < 0.25);
  let chs = channels;
  if (target) chs = shiftChannels(channels, Math.round((start - offset - (target.start - target.offset)) * sr));
  const count = tr.clips.reduce((a, c) => a + c.takes.length, 0) + 1;
  const m = await takes.save({ channels: chs, sr, project: seg.project, kind: "vocal", name: `${tr.name} take ${count}` });
  metas.set(m.id, m);
  let takeNo = 1;
  const put = (q) => {
    const t2 = trackOf(seg.track, q);
    if (!t2) return null;
    let c = target && t2.clips.find((x) => x.id === target.id);
    if (c) {
      c.takes = [...c.takes.filter((x) => x !== m.id), m.id].slice(-24);
      c.take = m.id;
      c.dur = Math.max(0.05, m.dur - c.offset);
      takeNo = c.takes.length;
    } else {
      c = { id: newId(), take: m.id, takes: [m.id], start, offset, dur: m.dur - offset, gain: 1 };
      t2.clips.push(c);
    }
    return c;
  };
  if (own2 && app.p.id === seg.project) {
    let made = null;
    app.commit((q) => {
      made = put(q);
    }, { label: "Record" });
    if (made) S.clip = { t: seg.track, c: made.id };
    S.sig = "";
    await resync();
    toast(takeNo > 1 ? `Take ${takeNo} saved. Tap the clip, then Takes, to pick the best one.` : "Take saved");
  } else {
    put(p);
    p.updated = Date.now();
    storage.save(p);
    toast(`Take saved in "${p.name}"`);
  }
  return m;
}
function pickAudio(trackId) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "audio/*,.wav,.mp3,.m4a,.aac,.aif,.aiff,.flac,.ogg";
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    if (f.size > 25e7) return toast("That file is too big. Try one under 250 MB.");
    if (!(trackId && trackOf(trackId)) && app.p.audio.length >= MAX_TRACKS) return toast("A song can hold 16 audio tracks. Delete one to add another.");
    const name = (f.name.replace(/\.[^.]+$/, "") || "Imported audio").slice(0, 32);
    S.busy = `Loading "${name}"...`;
    app.render();
    try {
      const ctx = app.engine.unlock();
      let buf;
      try {
        buf = await decode(await f.arrayBuffer(), ctx.sampleRate);
      } catch {
        throw new Error("decode");
      }
      if (buf.duration > 600) throw new Error("long");
      const channels = [];
      for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) channels.push(buf.getChannelData(c).slice());
      const m = await takes.save({ channels, sr: buf.sampleRate, project: app.p.id, kind: "import", name });
      metas.set(m.id, m);
      const tid = trackId && trackOf(trackId) ? trackId : addTrack("import", { name });
      if (!tid) return;
      const start = S.from * bar();
      let made = null;
      app.commit((p) => {
        const t = trackOf(tid, p);
        if (t) {
          made = { id: newId(), take: m.id, takes: [m.id], start, offset: 0, dur: m.dur, gain: 1 };
          t.clips.push(made);
        }
      }, { label: "Import audio" });
      if (made) {
        S.sel = tid;
        S.clip = { t: tid, c: made.id };
      }
      await resync();
      toast(`Added "${name}"`);
    } catch (e) {
      const msg = String(e && e.name + e.message);
      toast(e.message === "long" ? "That file is longer than 10 minutes." : /quota|full/i.test(msg) ? "Your device is out of room. Free up space in Settings, Storage." : "Couldn't read that file. Try a WAV, MP3 or M4A.");
    } finally {
      S.busy = null;
      S.sig = "";
      app.render();
    }
  };
  inp.click();
}
function timelineBars(p) {
  let end = 0;
  for (const t of p.audio) for (const c of t.clips) end = Math.max(end, c.start + c.dur);
  if (S.live && S.live.end) end = Math.max(end, S.live.end);
  return Math.max(16, songBars(p) + 4, Math.ceil(end / bar()) + 4, S.from + 4);
}
function drawWave3(cv, c, m, color) {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return;
  const dpr = window.devicePixelRatio || 1;
  const W = Math.min(8192, Math.max(1, Math.round(w * dpr))), H = Math.max(1, Math.round(h * dpr));
  if (cv.width !== W) cv.width = W;
  if (cv.height !== H) cv.height = H;
  const g = cv.getContext("2d");
  g.clearRect(0, 0, W, H);
  if (!m || !m.peaks || !m.dur) return;
  const pk = m.peaks, n = pk.length;
  g.fillStyle = color;
  for (let x = 0; x < W; x++) {
    const t0 = c.offset + x / W * c.dur, t1 = c.offset + (x + 1) / W * c.dur;
    const i0 = Math.max(0, Math.floor(t0 / m.dur * n)), i1 = Math.min(n, Math.max(i0 + 1, Math.ceil(t1 / m.dur * n)));
    let v = 0;
    for (let i = i0; i < i1; i++) if (pk[i] > v) v = pk[i];
    const bh = Math.min(1, Math.pow(v * c.gain, 0.75)) * H * 0.94;
    g.fillRect(x, (H - bh) / 2, 1, Math.max(dpr, bh));
  }
}
function signature() {
  const p = app.p;
  return JSON.stringify([
    p.id,
    p.bpm,
    songOn(p) ? p.song : app.ui.pattern,
    p.patterns.map((pt) => pt.some((r) => r.some(Boolean))),
    p.audio.map((t) => [t.id, t.name, t.kind, t.mute, t.solo, t.fx.gate > 1e-3, t.fx.pitch > 1e-3, t.fx.double > 0.01, t.clips.map((c) => [c.id, c.take, c.takes.length, +c.start.toFixed(4), +c.offset.toFixed(4), +c.dur.toFixed(4), c.gain])]),
    S.zoom,
    S.from,
    S.sel,
    S.clip && S.clip.c,
    !!S.live,
    timelineBars(p)
  ]);
}
function mountStudio(el2) {
  setProcessor(processVocal);
  el2.innerHTML = `
    <div class="st-rec">
      <div class="st-ctl">
        <button class="key st-go" data-a="rec" aria-label="Record"><i class="dot"></i><span>Record</span></button>
        <button class="key st-pause" data-a="pause" aria-label="Pause">${icon("pause")}<span>Pause</span></button>
      </div>
      <div class="st-mid">
        <div class="st-stat"><i class="st-led"></i><span class="st-msg"></span><b class="st-time num"></b></div>
        <button class="st-lvl" aria-label="Test the microphone"><i></i><span>Tap to test your mic</span></button>
      </div>
      <div class="chips st-opts">
        <button data-o="beat">${icon("beat")}Play the beat</button>
        <button data-o="countIn">${icon("metro")}Count-in</button>
        <button data-o="monitor">${icon("headphones")}Hear myself</button>
      </div>
    </div>
    <div class="callout st-err hidden"></div>
    <div class="callout st-warn hidden">${icon("headphones")}<div><b>Put headphones on.</b> Without them the speaker feeds back into the mic and squeals.</div></div>
    <div class="st-clean hidden"><span>Cleaning up your vocals...</span><b class="num"></b><div class="prog on"><i></i></div></div>
    <div class="st-tools">
      <button class="key" data-a="add">${icon("plus")}Track</button>
      <button class="key" data-a="import">${icon("file")}Import</button>
      <div class="sp"></div>
      <button class="key st-snap" data-a="snap" aria-label="Snap to beat">${icon("grid")}<span>Snap</span></button>
      <button class="key sq" data-a="zout" aria-label="Zoom out"><svg class="ico" viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>
      <button class="key sq" data-a="zin" aria-label="Zoom in">${icon("plus")}</button>
    </div>
    <div class="st-tl"><div class="st-grid"></div></div>
    <div class="trkbar st-bar"></div>`;
  const grid = $(".st-grid", el2), tl = $(".st-tl", el2), sbar = $(".st-bar", el2);
  const ui = {
    go: $(".st-go", el2),
    pause: $(".st-pause", el2),
    msg: $(".st-msg", el2),
    time: $(".st-time", el2),
    led: $(".st-led", el2),
    lvl: $(".st-lvl", el2),
    lvlI: $(".st-lvl i", el2),
    lvlT: $(".st-lvl span", el2),
    err: $(".st-err", el2),
    warn: $(".st-warn", el2),
    clean: $(".st-clean", el2),
    cleanP: $(".st-clean b", el2),
    cleanI: $(".st-clean .prog i", el2),
    snap: $(".st-snap", el2)
  };
  function build() {
    const p = app.p, B = bar(), P2 = pps(), bpx = B * P2, L = timelineBars(p), W = Math.ceil(L * bpx);
    grid.style.setProperty("--bpx", bpx + "px");
    grid.style.setProperty("--lw", W + "px");
    S.lanesEnd = L * B;
    const on = songOn(p), sb = songBars(p);
    const ruler = Array.from({ length: L }, (_, b) => `<span style="left:${b * bpx}px">${b + 1}</span>`).join("");
    let beat = "";
    for (let b = 0; b < L; b++) {
      if (on && b >= sb) break;
      const pi = on ? patternAt(p, b) : app.ui.pattern, has = p.patterns[pi].some((r) => r.some(Boolean));
      beat += `<i class="st-pb${has ? "" : " rest"}${on ? "" : " loop"}" style="left:${b * bpx + 2}px;width:${bpx - 4}px;--bc:${PCOL2[pi]}">${bpx > 26 ? has ? PATTERN_NAMES[pi] : "rest" : ""}</i>`;
    }
    const rows = p.audio.map((t, i) => {
      const c = VOCAL_COLORS[i % VOCAL_COLORS.length], sel = t.id === S.sel;
      const tags = [
        sel ? '<em class="arm">REC</em>' : "",
        t.mute ? '<em class="m">M</em>' : "",
        t.solo ? '<em class="s">S</em>' : "",
        t.fx.pitch > 1e-3 ? "<em>Tune</em>" : "",
        t.fx.gate > 1e-3 ? "<em>Clean</em>" : ""
      ].join("");
      const clips = t.clips.map((cl) => {
        const isSel = S.clip && S.clip.c === cl.id;
        const label = cl.takes.length > 1 ? `Take ${cl.takes.indexOf(cl.take) + 1}/${cl.takes.length}` : "";
        return `<div class="st-clip${isSel ? " sel" : ""}" data-t="${t.id}" data-c="${cl.id}" style="left:${cl.start * P2}px;width:${Math.max(4, cl.dur * P2)}px">
          <span class="nm">${label}</span><canvas></canvas><i class="h l" aria-hidden="true"></i><i class="h r" aria-hidden="true"></i></div>`;
      }).join("");
      const live = S.live && sel ? '<div class="st-live"><canvas></canvas></div>' : "";
      return `<div class="st-row st-trk${sel ? " sel" : ""}${t.mute ? " muted" : ""}" data-t="${t.id}" style="--c:${c}">
        <button class="st-h st-th${sel ? " sel" : ""}" data-t="${t.id}" aria-label="${esc(t.name)}"><span class="nm"><i class="led on"></i><b>${esc(t.name)}</b></span><span class="tg">${tags}</span></button>
        <div class="st-l">${clips}${live}</div></div>`;
    }).join("");
    const emptyRow = p.audio.length ? "" : `<div class="st-row st-none"><div class="st-h"></div><div class="st-l"><div class="st-hint">${icon("mic")}<span>Tap <b>Record</b> to sing over the beat. Your voice lands on a Lead vocal track here.</span></div></div></div>`;
    grid.innerHTML = `
      <div class="st-row st-ruler"><div class="st-h">Bar</div><div class="st-l">${ruler}<i class="st-flag" style="left:${S.from * bpx}px"></i></div></div>
      <div class="st-row st-beat"><div class="st-h">${on ? "Song" : `Loop ${PATTERN_NAMES[app.ui.pattern]}`}</div><div class="st-l">${beat}</div></div>
      ${rows}${emptyRow}
      <div class="st-ov"><i class="st-fl" style="left:${S.from * bpx}px"></i><i class="st-ph"></i></div>`;
    $$(".st-clip", grid).forEach((d) => paintClip(d));
    liveDrawn = 0;
  }
  function paintClip(d) {
    const c = clipOf(d.dataset.t, d.dataset.c);
    if (!c) return;
    const cv = $("canvas", d), color = "rgba(255,255,255,.82)";
    const m = metas.get(c.take);
    if (m) drawWave3(cv, c, m, color);
    else {
      d.classList.add("loading");
      takeMeta(c.take).then((mm) => {
        d.classList.remove("loading");
        if (mm) {
          drawWave3(cv, clipOf(d.dataset.t, d.dataset.c) || c, mm, color);
        } else d.classList.add("missing");
      });
    }
  }
  function paint() {
    const p = app.p, ph = S.phase, ses = S.ses;
    ui.go.classList.toggle("on", ph === "rec" || ph === "paused" || ph === "count");
    $("span", ui.go).textContent = ph === "count" ? "Cancel" : ph === "rec" || ph === "paused" ? "Stop" : ph === "opening" ? "Starting..." : ph === "saving" ? "Saving..." : "Record";
    ui.go.disabled = ph === "opening" || ph === "saving";
    ui.go.setAttribute("aria-label", $("span", ui.go).textContent);
    ui.pause.disabled = !(ph === "rec" || ph === "paused");
    ui.pause.innerHTML = ph === "paused" ? `${icon("rec")}<span>Resume</span>` : `${icon("pause")}<span>Pause</span>`;
    $$(".st-opts [data-o]", el2).forEach((b) => b.classList.toggle("on", !!S[b.dataset.o]));
    ui.warn.classList.toggle("hidden", !S.monitor);
    ui.snap.classList.toggle("on", S.snap);
    ui.err.classList.toggle("hidden", !S.err);
    if (S.err) ui.err.innerHTML = `${icon("mic")}<div><b>The mic didn't start.</b> ${esc(S.err)}<div class="row2" style="margin-top:10px"><button class="key" data-a="retry">Try again</button><button class="key" data-a="dismiss">OK</button></div></div>`;
    const t = trackOf(S.sel);
    const where = t ? `on ${t.name}` : "a new Lead vocal";
    ui.led.className = "st-led" + (ph === "rec" ? " rec" : ph === "count" || ph === "paused" ? " wait" : S.rec ? " live" : "");
    ui.msg.textContent = S.busy || {
      idle: `${S.rec ? "Mic on." : "Ready."} Records ${where}, bar ${S.from + 1}`,
      opening: "Turning on the mic...",
      count: "Get ready...",
      rec: ses && ses.withBeat ? "Recording with the beat" : "Recording",
      paused: ses && ses.withBeat ? "Paused. Resume plays a run-up, then keeps recording." : "Paused. Tap Resume to keep going.",
      saving: "Saving your take..."
    }[ph];
    ui.lvl.classList.toggle("on", !!S.rec);
    ui.lvlT.textContent = S.rec ? "" : "Tap to test your mic";
    paintBar();
  }
  function paintBar() {
    const sc = S.clip && clipOf(S.clip.t, S.clip.c);
    if (S.clip && !sc) S.clip = null;
    if (sc) {
      const t2 = trackOf(S.clip.t), k = sc.takes.indexOf(sc.take) + 1;
      sbar.style.setProperty("--c", colorOf(S.clip.t));
      sbar.innerHTML = `<div class="who"><i class="led on"></i><div><b>${sc.takes.length > 1 ? `Take ${k} of ${sc.takes.length}` : "Clip"}</b><small>${esc(t2.name)}, ${fmt(sc.dur)} long</small></div></div>
        <button class="key" data-a="clip">${icon("layers")}<span>${sc.takes.length > 1 ? "Takes" : "Edit"}</span></button>
        <button class="key sq" data-a="delclip" aria-label="Delete clip">${icon("trash")}</button>
        <button class="key sq" data-a="unsel" aria-label="Done">${icon("check")}</button>`;
      return;
    }
    const t = trackOf(S.sel) || app.p.audio[0];
    if (!t) {
      sbar.innerHTML = `<div class="who"><div><b>No vocal tracks yet</b><small>Record, or add a track</small></div></div>`;
      return;
    }
    S.sel = t.id;
    sbar.style.setProperty("--c", colorOf(t.id));
    sbar.innerHTML = `<div class="who"><i class="led on"></i><div><b>${esc(t.name)}</b><small>${t.clips.length ? `${t.clips.length} clip${t.clips.length > 1 ? "s" : ""}, recording goes here` : "Recording goes here"}</small></div></div>
      <button class="key sq m${t.mute ? " on" : ""}" data-a="mute" aria-label="Mute"><span class="mtxt">M</span></button>
      <button class="key sq s${t.solo ? " on" : ""}" data-a="solo" aria-label="Solo"><span class="mtxt">S</span></button>
      <button class="key" data-a="fx" aria-label="Track sound and effects">${icon("sliders")}<span>Sound</span></button>`;
  }
  function update() {
    if (S.pid !== app.p.id) {
      S.pid = app.p.id;
      S.from = 0;
      S.clip = null;
      S.sel = null;
      tl.scrollLeft = 0;
    }
    if (S.sel && !trackOf(S.sel)) S.sel = null;
    if (!S.sel && app.p.audio.length) S.sel = app.p.audio[0].id;
    const sig = signature();
    if (sig !== S.sig) {
      S.sig = sig;
      build();
    }
    const p = app.p, aSig = JSON.stringify([p.id, p.root, p.scale, p.audio.map((t) => [t.id, t.fx.gate, t.fx.pitch, t.fx.double, t.clips.map((c) => [c.take, c.start, c.offset, c.dur, c.gain])])]);
    if (aSig !== S.aSig) {
      const first = S.aSig === void 0;
      S.aSig = aSig;
      if (!first && !recording()) resync();
    }
    paint();
    kick();
  }
  let liveDrawn = 0;
  function frame() {
    const ctx = app.engine.ctx, P2 = pps(), ses = S.ses;
    if (ses && S.phase === "rec" && ctx) {
      const n = ctx.currentTime;
      if (ses.lastCtx != null) ses.elapsed += Math.max(0, n - ses.lastCtx);
      ses.lastCtx = n;
    }
    anchorNow();
    let pos = null;
    if (ses && !ses.withBeat && (S.phase === "rec" || S.phase === "paused")) pos = ses.base + ses.elapsed;
    else if (app.engine.playing) pos = app.engine.position();
    const phEl = $(".st-ph", grid);
    if (phEl) {
      phEl.style.display = pos == null ? "none" : "block";
      if (pos != null) phEl.style.transform = `translateX(${pos * P2}px)`;
    }
    if (pos != null && !G && (app.engine.playing || S.phase === "rec")) {
      const x = pos * P2, hw = $(".st-h", grid) ? $(".st-h", grid).offsetWidth : 0, vw = tl.clientWidth - hw;
      if (x > tl.scrollLeft + vw - 24 || x < tl.scrollLeft) tl.scrollLeft = Math.max(0, x - vw * 0.15);
    }
    if (S.phase === "count" && ses && ctx) ui.time.textContent = String(Math.max(1, Math.ceil((ses.countEnd - ctx.currentTime) / bar() * 4)));
    else if (S.phase === "rec" || S.phase === "paused") ui.time.textContent = fmt(ses ? ses.elapsed : 0);
    else ui.time.textContent = pos != null ? fmt(pos) : `Bar ${S.from + 1}`;
    if (ses && S.phase === "rec" && ses.withBeat && ses.punch > 0 && pos != null) {
      const left = ses.punch - (pos - estLatency());
      if (left > 0) {
        ses.runup = true;
        ui.msg.textContent = `Run-up. Recording picks up in ${Math.ceil(left)}...`;
        ui.led.className = "st-led wait";
      } else if (ses.runup) {
        ses.runup = false;
        ui.msg.textContent = "Recording with the beat";
        ui.led.className = "st-led rec";
      }
    }
    if (S.rec) {
      const lv = S.rec.level();
      ui.lvlI.style.width = Math.min(100, Math.sqrt(lv) * 100) + "%";
      if (lv > 0.98) S.hot = performance.now();
      ui.lvl.classList.toggle("hot", performance.now() - S.hot < 1500);
      if (S.phase === "rec" && S.live && pos != null) {
        if (ses && ses.withBeat && ses.anchor != null && S.live.fresh) {
          S.live.start = Math.max(ses.punch || 0, ses.capCtx + ses.anchor - estLatency());
          S.live.fresh = false;
          liveDrawn = 0;
          const cv = $(".st-live canvas", grid);
          if (cv) cv.getContext("2d").clearRect(0, 0, cv.width, cv.height);
        }
        S.live.levels.push([pos - (ses && ses.comp ? estLatency() : 0), lv]);
        S.live.end = pos;
        if (pos > S.lanesEnd - bar() * 2) update();
        drawLive();
      }
    } else ui.lvlI.style.width = "0";
  }
  function drawLive() {
    const d = $(".st-live", grid);
    if (!d || !S.live) return;
    const P2 = pps(), L = S.live, w = Math.max(2, (L.end - L.start) * P2);
    d.style.left = L.start * P2 + "px";
    d.style.width = w + "px";
    const cv = $("canvas", d), dpr = window.devicePixelRatio || 1, h = d.clientHeight;
    if (+cv.dataset.w < w || cv.height !== Math.round(h * dpr)) {
      const cw = w + 600, k2 = Math.min(dpr, 16e3 / cw);
      cv.width = Math.ceil(cw * k2);
      cv.height = Math.round(h * dpr);
      cv.style.width = cw + "px";
      cv.style.height = h + "px";
      cv.dataset.w = cw;
      cv.dataset.k = k2;
      liveDrawn = 0;
    }
    const g = cv.getContext("2d"), H = cv.height, k = +cv.dataset.k;
    g.fillStyle = "rgba(255,140,130,.95)";
    for (let i = liveDrawn; i < L.levels.length; i++) {
      const [t, v] = L.levels[i], x = (t - L.start) * P2 * k, bh = Math.min(1, Math.pow(v, 0.75)) * H * 0.94;
      g.fillRect(x, (H - bh) / 2, Math.max(1, P2 * k / 60 + 0.5), Math.max(dpr, bh));
    }
    liveDrawn = L.levels.length;
  }
  let raf2 = 0;
  const loop = () => {
    raf2 = 0;
    if (!S.shown) return;
    frame();
    if (app.engine.playing || S.rec || S.phase !== "idle") raf2 = requestAnimationFrame(loop);
    else {
      const phEl = $(".st-ph", grid);
      if (phEl) phEl.style.display = "none";
      ui.time.textContent = `Bar ${S.from + 1}`;
    }
  };
  kick = () => {
    if (!raf2 && S.shown) raf2 = requestAnimationFrame(loop);
  };
  let G = null, justDragged = 0;
  const snapEdge = (x) => S.snap ? Math.round(x / (bar() / 4)) * (bar() / 4) : x;
  function dragValues(g, dx) {
    const o = g.o, d = dx / pps(), beat = bar() / 4;
    if (g.mode === "move") {
      const dd = S.snap ? Math.round(d / beat) * beat : d;
      return { start: Math.max(0, o.start + dd), offset: o.offset, dur: o.dur };
    }
    if (g.mode === "l") {
      const edge = clamp2(snapEdge(o.start + d), Math.max(0, o.start - o.offset), o.start + o.dur - 0.05);
      return { start: edge, offset: o.offset + (edge - o.start), dur: o.dur - (edge - o.start) };
    }
    const m = metas.get(o.take), maxEnd = m ? o.start - o.offset + m.dur : o.start + o.dur;
    const end = clamp2(snapEdge(o.start + o.dur + d), o.start + 0.05, maxEnd);
    return { start: o.start, offset: o.offset, dur: end - o.start };
  }
  grid.addEventListener("pointerdown", (e) => {
    const cl = e.target.closest(".st-clip");
    if (!cl || recording()) return;
    const tid = cl.dataset.t, cid = cl.dataset.c, c = clipOf(tid, cid);
    if (!c) return;
    const isSel = S.clip && S.clip.c === cid;
    if (e.pointerType !== "mouse" && !isSel) {
      G = { tap: true, x: e.clientX, y: e.clientY, tid, cid };
      return;
    }
    e.preventDefault();
    const h = e.target.closest(".h");
    G = { mode: h ? h.classList.contains("l") ? "l" : "r" : "move", x: e.clientX, y: e.clientY, tid, cid, o: { ...c }, el: cl, moved: false };
    takeMeta(c.take);
    try {
      cl.setPointerCapture(e.pointerId);
    } catch {
    }
  });
  grid.addEventListener("pointermove", (e) => {
    if (!G || G.tap) return;
    const dx = e.clientX - G.x;
    if (!G.moved && Math.abs(dx) < 5 && Math.abs(e.clientY - G.y) < 5) return;
    if (!G.moved) {
      G.moved = true;
      G.el.classList.add("dragging");
    }
    const v = G.v = dragValues(G, dx), P2 = pps();
    G.el.style.left = v.start * P2 + "px";
    G.el.style.width = Math.max(4, v.dur * P2) + "px";
    if (G.mode !== "move") {
      const m = metas.get(G.o.take);
      if (m) drawWave3($("canvas", G.el), { ...G.o, ...v }, m, "rgba(255,255,255,.82)");
    } else {
      const hit2 = document.elementFromPoint(e.clientX, e.clientY), row2 = hit2 && hit2.closest(".st-trk");
      $$(".st-trk.drop", grid).forEach((r) => r.classList.remove("drop"));
      G.to = row2 && row2.dataset.t !== G.tid ? row2.dataset.t : null;
      if (G.to) row2.classList.add("drop");
    }
  });
  const endDrag = (e) => {
    const g = G;
    G = null;
    if (!g) return;
    if (g.tap) {
      if (e.type === "pointerup" && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 10) {
        S.clip = { t: g.tid, c: g.cid };
        S.sel = g.tid;
        justDragged = performance.now();
        buzz();
        app.render();
      }
      return;
    }
    justDragged = performance.now();
    $$(".st-trk.drop", grid).forEach((r) => r.classList.remove("drop"));
    if (!g.moved || !g.v || e.type === "pointercancel") {
      S.sig = "";
      S.clip = { t: g.tid, c: g.cid };
      app.render();
      return;
    }
    const v = g.v, to = g.to;
    app.commit((p) => {
      const from = trackOf(g.tid, p), c = from && from.clips.find((x) => x.id === g.cid);
      if (!c) return;
      Object.assign(c, v);
      if (to) {
        const dest = trackOf(to, p);
        if (dest) {
          from.clips = from.clips.filter((x) => x !== c);
          dest.clips.push(c);
        }
      }
    }, { label: g.mode === "move" ? "Move clip" : "Trim clip" });
    if (to) {
      S.clip = { t: to, c: g.cid };
      S.sel = to;
    }
    resync();
  };
  grid.addEventListener("pointerup", endDrag);
  grid.addEventListener("pointercancel", endDrag);
  grid.addEventListener("click", (e) => {
    if (performance.now() - justDragged < 350) return;
    const rl = e.target.closest(".st-ruler .st-l");
    if (rl) {
      if (recording()) return toast("Stop recording first.");
      const b = Math.max(0, Math.floor((e.clientX - rl.getBoundingClientRect().left) / (bar() * pps())));
      S.from = b;
      S.sig = "";
      if (app.engine.playing) {
        app.engine.stop();
        playFrom(b);
      }
      app.render();
      return;
    }
    const th = e.target.closest(".st-th");
    if (th) {
      if (recording()) return toast("Stop recording first.");
      S.sel = th.dataset.t;
      S.clip = null;
      app.render();
      return;
    }
    if (e.target.closest(".st-clip")) return;
    const lane = e.target.closest(".st-trk");
    if (lane && !recording()) {
      S.sel = lane.dataset.t;
      S.clip = null;
      app.render();
    }
  });
  el2.addEventListener("click", (e) => {
    const o = e.target.closest("[data-o]");
    if (o) {
      const k = o.dataset.o;
      if (recording() && k !== "monitor") return toast("Change this when you are not recording.");
      S[k] = !S[k];
      storage.setPref(k === "monitor" ? "monitor" : "studio" + k[0].toUpperCase() + k.slice(1), S[k]);
      if (k === "monitor" && S.rec) S.rec.monitor(S.monitor);
      if (k === "monitor" && S.monitor && !S.rec) openMic().then(() => app.render()).catch((err) => {
        S.err = micError(err);
        app.render();
      });
      app.render();
      return;
    }
    if (e.target.closest(".st-lvl")) {
      if (!S.rec) openMic().then(() => {
        S.err = null;
        app.render();
      }).catch((err) => {
        S.err = micError(err);
        app.render();
      });
      return;
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    const act = a.dataset.a;
    switch (act) {
      case "rec":
        toggleRecord();
        break;
      case "pause":
        togglePause();
        break;
      case "retry":
        S.err = null;
        startRecord();
        break;
      case "dismiss":
        S.err = null;
        app.render();
        break;
      case "add":
        if (recording()) return toast("Stop recording first.");
        app.openSheet("studioAdd");
        break;
      case "import": {
        if (recording()) return toast("Stop recording first.");
        const t = trackOf(S.sel);
        pickAudio(t && t.kind === "import" ? t.id : null);
        break;
      }
      case "snap":
        S.snap = !S.snap;
        storage.setPref("studioSnap", S.snap);
        toast(S.snap ? "Clips snap to the beat" : "Snap is off. Move clips freely.");
        app.render();
        break;
      case "zin":
      case "zout": {
        const old = pps(), mid = (tl.scrollLeft + tl.clientWidth / 2) / old;
        S.zoom = clamp2(S.zoom + (act === "zin" ? 1 : -1), 0, ZOOMS.length - 1);
        storage.setPref("studioZoom", S.zoom);
        S.sig = "";
        app.render();
        tl.scrollLeft = Math.max(0, mid * pps() - tl.clientWidth / 2);
        break;
      }
      case "mute":
      case "solo": {
        const id2 = S.sel;
        app.commit((p) => {
          const t = trackOf(id2, p);
          if (t) t[act] = !t[act];
        }, { mix: true });
        break;
      }
      case "fx":
        if (S.sel) app.openSheet("studioTrack", { id: S.sel });
        break;
      case "clip":
        if (S.clip) app.openSheet("studioClip", { ...S.clip });
        break;
      case "delclip":
        deleteClip();
        break;
      case "unsel":
        S.clip = null;
        app.render();
        break;
    }
  });
  function deleteClip() {
    if (!S.clip || recording()) return;
    const { t, c } = S.clip;
    app.commit((p) => {
      const tr = trackOf(t, p);
      if (tr) tr.clips = tr.clips.filter((x) => x.id !== c);
    }, { label: "Delete clip" });
    S.clip = null;
    toast("Clip deleted. Undo brings it back.");
    resync();
  }
  document.addEventListener("keydown", (e) => {
    if (!S.shown || app.sheetName || e.target.closest && e.target.closest("input, textarea")) return;
    if ((e.key === "Delete" || e.key === "Backspace") && S.clip) {
      e.preventDefault();
      deleteClip();
    } else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      toggleRecord();
    }
  });
  app.recHandlers.studio = () => toggleRecord();
  const basePlay = app.togglePlay;
  app.togglePlay = () => {
    if (app.ui.section !== "studio") return basePlay();
    if (S.phase === "count") return cancelCount();
    if (S.ses && !S.ses.withBeat && recording()) return toast("You are recording without the beat. Stop first, then press Play.");
    if (app.engine.playing) return basePlay();
    playFrom(S.from);
    app.render();
  };
  app.engine.onStep((e) => {
    if (!e.stopped || !S.ses) return;
    if (S.phase === "rec" && S.ses.withBeat) stopRecord();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && recording()) stopRecord();
  });
  onCleanup((st) => {
    S.clean = st;
    ui.clean.classList.toggle("hidden", !st.busy);
    if (st.busy) {
      const f = st.total ? (st.done + st.progress) / st.total : st.progress;
      ui.cleanP.textContent = Math.round(f * 100) + "%";
      ui.cleanI.style.width = Math.round(f * 100) + "%";
    }
    $$(".st-clean-sheet").forEach((n) => {
      n.classList.toggle("hidden", !st.busy);
      const b = $("b", n);
      if (b) b.textContent = Math.round((st.total ? (st.done + st.progress) / st.total : st.progress) * 100) + "%";
    });
  });
  return {
    update,
    show() {
      S.shown = true;
      S.sig = "";
      kick();
    },
    hide() {
      S.shown = false;
      if (recording()) queueMicrotask(stopRecord);
      else if (S.phase === "idle") closeMic();
    }
  };
}
var kick = () => {
};
var KNOBS = {
  vol: ["Volume", (t) => t.vol, (t, v) => {
    t.vol = v;
  }, null, 0.8],
  pan: ["Pan", (t) => (t.pan + 1) / 2, (t, v) => {
    t.pan = Math.abs(v - 0.5) < 0.02 ? 0 : v * 2 - 1;
  }, (v) => {
    const x = Math.round((v * 2 - 1) * 50);
    return x === 0 ? "C" : x < 0 ? "L" + -x : "R" + x;
  }, 0.5],
  send: ["Reverb", (t) => t.send, (t, v) => {
    t.send = v;
  }, null, 0.22],
  dly: ["Echo", (t) => t.dly, (t, v) => {
    t.dly = v;
  }, null, 0.08],
  low: ["Low", (t) => (t.fx.low + 12) / 24, (t, v) => {
    t.fx.low = Math.round(v * 48 - 24) / 2;
  }, (v) => db3(v), 0.5],
  mid: ["Mid", (t) => (t.fx.mid + 12) / 24, (t, v) => {
    t.fx.mid = Math.round(v * 48 - 24) / 2;
  }, (v) => db3(v), 0.5],
  high: ["High", (t) => (t.fx.high + 12) / 24, (t, v) => {
    t.fx.high = Math.round(v * 48 - 24) / 2;
  }, (v) => db3(v), 0.5],
  comp: ["Compress", (t) => t.fx.comp, (t, v) => {
    t.fx.comp = v;
  }, null, 0.4],
  gate: ["Noise fix", (t) => t.fx.gate, (t, v) => {
    t.fx.gate = v < 0.02 ? 0 : v;
  }, (v) => v < 0.02 ? "Off" : Math.round(v * 100), 0, "end"],
  pitch: ["Pitch fix", (t) => t.fx.pitch, (t, v) => {
    t.fx.pitch = v < 0.02 ? 0 : v;
  }, (v) => v < 0.02 ? "Off" : Math.round(v * 100), 0, "end"],
  double: ["Double", (t) => t.fx.double, (t, v) => {
    t.fx.double = v < 0.02 ? 0 : v;
  }, (v) => v < 0.02 ? "Off" : Math.round(v * 100), 0, "sched"]
};
function db3(v) {
  const x = Math.round(v * 48 - 24) / 2;
  return (x > 0 ? "+" : "") + x + " dB";
}
SHEETS.studioTrack = (b, { id: id2 }) => {
  const tr = () => trackOf(id2);
  if (!tr()) return { title: "Track" };
  const color = colorOf(id2), pend = {};
  b.style.setProperty("--c", color);
  b.innerHTML = `
    <div class="field"><div class="fl">Track name</div><input class="tinput" maxlength="32" value="${esc(tr().name)}" aria-label="Track name"></div>
    <div class="st-sh"><b>Level and space</b></div>
    <div class="knobs4"><div data-k="vol"></div><div data-k="pan"></div><div data-k="send"></div><div data-k="dly"></div></div>
    <div class="st-sh"><b>Tone</b><small>EQ and compression shape your voice</small></div>
    <div class="knobs4"><div data-k="low"></div><div data-k="mid"></div><div data-k="high"></div><div data-k="comp"></div></div>
    <div class="st-sh"><b>Clean up and polish</b><small>Pitch fix follows the song key, ${esc(keyName(app.p))}</small></div>
    <div class="knobs4"><div data-k="gate"></div><div data-k="pitch"></div><div data-k="double"></div><div></div></div>
    <div class="st-clean st-clean-sheet hidden"><span>Cleaning up your vocals...</span><b class="num"></b></div>
    <p class="hint">Noise fix removes hiss and room sound. Pitch fix moves each note onto the key: a little sounds natural, all the way gives the robot effect. Double adds two copies of your voice, left and right.</p>
    <div class="row2" style="margin-top:14px"><button class="key st-ms m" data-a="mute">Mute</button><button class="key st-ms s" data-a="solo">Solo</button></div>
    <button class="key danger wide" data-a="del" style="margin-top:8px">${icon("trash")}Delete this track</button>`;
  Object.entries(KNOBS).map(([k, [label, get2, set3, fmtv, reset, mode]]) => knob($(`[data-k=${k}]`, b), {
    label,
    color,
    reset,
    fmt: fmtv || void 0,
    get: () => k in pend ? pend[k] : tr() ? get2(tr()) : 0,
    set: (v) => {
      if (!tr()) return;
      if (mode === "end") {
        pend[k] = v;
        return;
      }
      app.commit((p) => {
        const t = trackOf(id2, p);
        if (t) set3(t, v);
      }, { key: "st" + k + id2, mix: true, silent: true });
    },
    onEnd: () => {
      if (mode === "end" && k in pend) {
        const v = pend[k];
        delete pend[k];
        app.commit((p) => {
          const t = trackOf(id2, p);
          if (t) set3(t, v);
        }, { label });
        if (v >= 0.02 && tr() && tr().clips.length) toast("Cleaning up your vocals...");
        resync();
      } else if (mode === "sched") resync();
    }
  }));
  const paintMs = () => {
    const t = tr();
    if (!t) return;
    $("[data-a=mute]", b).classList.toggle("on", t.mute);
    $("[data-a=solo]", b).classList.toggle("on", t.solo);
  };
  paintMs();
  const nameIn = $(".tinput", b);
  nameIn.addEventListener("change", () => {
    const v = nameIn.value.trim().slice(0, 32) || "Vocals";
    app.commit((p) => {
      const t = trackOf(id2, p);
      if (t) t.name = v;
    });
  });
  b.onclick = (e) => {
    const a = e.target.closest("[data-a]");
    if (!a) return;
    if (a.dataset.a === "mute" || a.dataset.a === "solo") {
      const k = a.dataset.a;
      app.commit((p) => {
        const t = trackOf(id2, p);
        if (t) t[k] = !t[k];
      }, { mix: true });
      paintMs();
      return;
    }
    if (a.dataset.a === "del") {
      if (recording()) return toast("Stop recording first.");
      if (!a.dataset.confirm) {
        a.dataset.confirm = "1";
        a.innerHTML = `${icon("trash")}Tap again to delete it and its clips`;
        return;
      }
      app.commit((p) => {
        p.audio = p.audio.filter((t) => t.id !== id2);
      }, { mix: true, label: "Delete track" });
      if (S.sel === id2) S.sel = null;
      S.clip = null;
      S.sig = "";
      app.closeSheet();
      toast("Track deleted. Undo brings it back.");
      resync();
    }
  };
  const cs = $(".st-clean-sheet", b);
  if (S.clean.busy) {
    cs.classList.remove("hidden");
    $("b", cs).textContent = Math.round((S.clean.total ? (S.clean.done + S.clean.progress) / S.clean.total : S.clean.progress) * 100) + "%";
  }
  return { title: `<i class="led on" style="--c:${color}"></i>${esc(tr().name)}`, onClose: () => {
    if (document.activeElement === nameIn) nameIn.blur();
  } };
};
SHEETS.studioClip = (b, { t, c }) => {
  let stopPrev = null;
  const clip = () => clipOf(t, c);
  if (!clip()) return { title: "Clip" };
  const color = colorOf(t);
  b.style.setProperty("--c", color);
  const draw = async () => {
    const cl = clip();
    if (!cl) return app.closeSheet();
    const ms = await Promise.all(cl.takes.map(takeMeta));
    b.innerHTML = `
      <div class="st-sh"><b>${cl.takes.length > 1 ? "Pick the best take" : "Take"}</b><small>${cl.takes.length > 1 ? "Every time you record in the same spot you get another take" : "Record again at the same spot to get more takes"}</small></div>
      <div class="blist st-takes">${cl.takes.map((id2, i) => {
      const m = ms[i];
      return `<div class="srow${id2 === cl.take ? " on" : ""}"><button class="bt" data-use="${id2}">Take ${i + 1}${id2 === cl.take ? " (playing)" : ""}</button><small>${m ? fmt(m.dur) : "missing"}</small>
          <button class="tool" data-prev="${id2}" aria-label="Listen to take ${i + 1}">${icon("play")}</button></div>`;
    }).join("")}</div>
      <div class="field"><div class="fl">Clip volume <output class="num">${gainDb(cl.gain)}</output></div><div class="st-gain"></div></div>
      <div class="row2"><button class="key" data-a="untrim">${icon("scissors")}Undo trims</button><button class="key danger" data-a="del">${icon("trash")}Delete clip</button></div>
      <p class="hint">Drag the clip to move it. Drag its edges to trim. Trims never erase audio, so you can drag them back out.</p>`;
    const out = $("output", b);
    slider($(".st-gain", b), {
      color,
      get: () => clip() ? clip().gain / 2 : 0.5,
      set: (v) => {
        app.commit((p) => {
          const x = clipOf(t, c, p);
          if (x) x.gain = Math.round(v * 200) / 100;
        }, { key: "cg" + c, silent: true });
        out.textContent = gainDb(v * 2);
      },
      onEnd: () => {
        S.sig = "";
        app.render();
        resync();
      }
    });
  };
  b.onclick = async (e) => {
    const use = e.target.closest("[data-use]");
    if (use) {
      const id2 = use.dataset.use, m = await takeMeta(id2), cur = clip();
      if (!m || !cur) return toast("That take couldn't be found on this device.");
      const old = await takeMeta(cur.take), endTrimmed = old && cur.offset + cur.dur < old.dur - 0.02;
      app.commit((p) => {
        const x = clipOf(t, c, p);
        if (!x) return;
        x.take = id2;
        x.offset = Math.min(x.offset, Math.max(0, m.dur - 0.05));
        x.dur = Math.max(0.05, endTrimmed ? Math.min(x.dur, m.dur - x.offset) : m.dur - x.offset);
      }, { label: "Pick take" });
      S.sig = "";
      resync();
      return draw();
    }
    const pv = e.target.closest("[data-prev]");
    if (pv) {
      if (stopPrev) {
        stopPrev();
        stopPrev = null;
      }
      const buf = await takes.buffer(pv.dataset.prev, app.engine.unlock());
      if (buf) stopPrev = app.engine.previewBuffer(buf);
      else toast("That take couldn't be found on this device.");
      return;
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    if (a.dataset.a === "untrim") {
      const cur = clip(), m = cur && await takeMeta(cur.take);
      if (!m) return;
      app.commit((p) => {
        const x = clipOf(t, c, p);
        if (x) {
          const origin = x.start - x.offset;
          x.start = Math.max(0, origin);
          x.offset = origin < 0 ? -origin : 0;
          x.dur = m.dur - x.offset;
        }
      }, { label: "Undo trims" });
      S.sig = "";
      resync();
      draw();
    }
    if (a.dataset.a === "del") {
      app.commit((p) => {
        const tr = trackOf(t, p);
        if (tr) tr.clips = tr.clips.filter((x) => x.id !== c);
      }, { label: "Delete clip" });
      S.clip = null;
      S.sig = "";
      app.closeSheet();
      toast("Clip deleted. Undo brings it back.");
      resync();
    }
  };
  draw();
  return { title: "Clip", onClose: () => {
    if (stopPrev) stopPrev();
  } };
};
var gainDb = (g) => g < 0.01 ? "Silent" : `${(20 * Math.log10(g) > 0 ? "+" : "") + (20 * Math.log10(g)).toFixed(1)} dB`;
SHEETS.studioAdd = (b) => {
  b.innerHTML = `<div class="newgrid">${Object.entries(KINDS2).map(([k, v]) => `<button data-k="${k}">${icon(k === "import" ? "file" : k === "bgv" ? "layers" : "mic")}<b>${v.name}</b><small>${v.desc}</small></button>`).join("")}</div>
    <p class="hint">Up to 16 tracks. Each one gets its own sound settings.</p>`;
  b.onclick = (e) => {
    const x = e.target.closest("[data-k]");
    if (!x) return;
    app.closeSheet();
    if (x.dataset.k === "import") pickAudio(null);
    else {
      addTrack(x.dataset.k);
      toast(`${KINDS2[x.dataset.k].name} track added. Recording goes there now.`);
    }
  };
  return { title: "Add a track" };
};

// app/js/ui/sing.js
init_pitch();

// app/js/audio/analysis.js
init_pitch();
var KEY_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
var MOODS = {
  calm: "Calm",
  reflective: "Reflective",
  hopeful: "Hopeful",
  heartfelt: "Heartfelt",
  joyful: "Joyful",
  powerful: "Powerful",
  bold: "Bold"
};
var KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
var KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
var pause = () => new Promise((r) => setTimeout(r, 0));
var dB = (x) => 20 * Math.log10(x + 1e-7);
var clamp3 = (x, a, b) => Math.min(b, Math.max(a, x));
var r2 = (x) => Math.round(x * 100) / 100;
var r3 = (x) => Math.round(x * 1e3) / 1e3;
var median = (a) => {
  if (!a.length) return 0;
  const s = Array.from(a).sort((x, y) => x - y);
  return s[s.length >> 1];
};
var pct = (a, q) => {
  if (!a.length) return 0;
  const s = Float32Array.from(a).sort();
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
function levelUp(x) {
  const B = 256, n = Math.floor(x.length / B);
  if (!n) return x;
  const pk = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = i * B, e = j + B; j < e; j++) {
      const v = x[j] < 0 ? -x[j] : x[j];
      if (v > m) m = v;
    }
    pk[i] = m;
  }
  const g = clamp3(0.5 / (pct(pk, 0.95) || 1e-4), 0.3, 60);
  if (Math.abs(g - 1) < 0.05) return x;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = clamp3(x[i] * g, -1, 1);
  return y;
}
function smoothPitch(raw, R2 = 2) {
  const out = new Float32Array(raw.length), win = [];
  for (let k = 0; k < raw.length; k++) {
    if (!raw[k]) continue;
    win.length = 0;
    for (let j = Math.max(0, k - R2); j <= Math.min(raw.length - 1, k + R2); j++) if (raw[j]) win.push(raw[j]);
    const m = median(win);
    let v = raw[k];
    if (Math.abs(v - m) > 9) v = m;
    out[k] = Math.abs(v - m) > 1.5 ? m : v;
  }
  return out;
}
function segment(m, L, hop) {
  const out = [];
  let cur = null, gap = 0, dev = 0;
  const close = (end) => {
    if (cur && end >= cur.s) {
      const ps = cur.ps.slice(0, end - cur.s + 1), d = ps.length * hop;
      if (d >= 0.06) {
        let e = 0;
        for (let k = cur.s; k <= end; k++) e += L[k];
        out.push({ t: cur.s * hop, d, mf: median(ps), db: e / (end - cur.s + 1) });
      }
    }
    cur = null;
    dev = 0;
  };
  for (let k = 0; k < m.length; k++) {
    if (!m[k]) {
      if (cur && ++gap > 3) {
        close(k - gap);
        gap = 0;
      }
      continue;
    }
    if (cur && gap) {
      const last = cur.ps[cur.ps.length - 1];
      for (let g = 0; g < gap; g++) cur.ps.push(last);
    }
    gap = 0;
    if (!cur) {
      cur = { s: k, ps: [m[k]] };
      continue;
    }
    const ref = median(cur.ps.slice(-12));
    dev = Math.abs(m[k] - ref) > 0.8 ? dev + 1 : 0;
    const rise = cur.ps.length > 10 && k > 6 && L[k] - Math.min(L[k - 6], L[k - 5], L[k - 4]) > 9;
    if (dev >= 4) {
      const s = k - 3, tail = cur.ps.slice(s - cur.s);
      tail.push(m[k]);
      close(s - 1);
      cur = { s, ps: tail };
    } else if (rise) {
      close(k - 1);
      cur = { s: k, ps: [m[k]] };
    } else cur.ps.push(m[k]);
  }
  if (cur) close(cur.s + cur.ps.length - 1);
  return out;
}
function gridScore(on, W, bpm, ph) {
  const P2 = 60 / bpm, sg = Math.min(0.045, 0.08 * P2), inv = 1 / (2 * sg * sg);
  let s = 0;
  for (const o of on) {
    let u = (o.t - ph) / P2;
    u -= Math.round(u);
    let h = u - 0.5;
    h -= Math.round(h);
    const d1 = u * P2, d2 = h * P2;
    s += o.w * (Math.exp(-d1 * d1 * inv) + 0.5 * Math.exp(-d2 * d2 * inv));
  }
  return s / W - 1.5 * sg * Math.sqrt(2 * Math.PI) / P2;
}
var prefer = (bpm) => {
  const z = Math.log2(bpm / 100) / 0.55;
  return 0.78 + 0.22 * Math.exp(-0.5 * z * z);
};
function findGrid(on) {
  const W = on.reduce((a, o) => a + o.w, 0) || 1;
  let best = { bpm: 100, ph: 0, s: -1e9, raw: 0 };
  const scan = (lo, hi, step, phStep) => {
    for (let bpm = lo; bpm <= hi + 1e-9; bpm += step) {
      const P2 = 60 / bpm;
      for (let ph = 0; ph < P2; ph += phStep) {
        const raw = gridScore(on, W, bpm, ph), s = raw * prefer(bpm);
        if (s > best.s) best = { bpm, ph, s, raw };
      }
    }
  };
  scan(70, 160, 0.5, 0.01);
  const c = best.bpm;
  scan(Math.max(70, c - 0.75), Math.min(160, c + 0.75), 0.05, 4e-3);
  return best;
}
function findDownbeat(notes, phrases, bpm, ph) {
  const P2 = 60 / bpm, acc = [0, 0, 0, 0];
  const bonus = /* @__PURE__ */ new Map();
  phrases.forEach((p) => {
    bonus.set(p.n0, (bonus.get(p.n0) || 1) * 1.3);
    bonus.set(p.n1, (bonus.get(p.n1) || 1) * 1.5);
  });
  notes.forEach((n, i) => {
    const u = (n.t - ph) / P2, j = Math.round(u);
    if (Math.abs(u - j) > 0.2) return;
    const w = Math.min(1, n.d) * (0.4 + 0.6 * n.e) * (bonus.get(i) || 1);
    for (let b2 = 0; b2 < 4; b2++) {
      const r = ((j - b2) % 4 + 4) % 4;
      acc[b2] += r === 0 ? w : r === 2 ? 0.45 * w : 0;
    }
  });
  let b = 0;
  for (let i = 1; i < 4; i++) if (acc[i] > acc[b]) b = i;
  const bar2 = 4 * P2;
  return ((ph + b * P2) % bar2 + bar2) % bar2;
}
function findKey(notes, phrases) {
  const h = new Array(12).fill(0), last = new Set(phrases.map((p) => p.n1));
  notes.forEach((n, i) => {
    h[(n.m % 12 + 12) % 12] += n.d * (0.5 + 0.5 * n.e) * (last.has(i) ? 1.6 : 1);
  });
  const corr = (prof, r) => {
    let mx = 0, my = 0;
    for (let i = 0; i < 12; i++) {
      mx += h[i];
      my += prof[i];
    }
    mx /= 12;
    my /= 12;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < 12; i++) {
      const x = h[(i + r) % 12] - mx, y = prof[i] - my;
      sxy += x * y;
      sxx += x * x;
      syy += y * y;
    }
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  };
  const all = [];
  for (let r = 0; r < 12; r++) {
    all.push({ root: r, mode: "major", c: corr(KS_MAJOR, r) });
    all.push({ root: r, mode: "minor", c: corr(KS_MINOR, r) });
  }
  all.sort((a, b) => b.c - a.c);
  return { root: all[0].root, mode: all[0].mode, conf: r2(clamp3((all[0].c - all[1].c) * 5, 0, 1)), name: `${KEY_NAMES[all[0].root]} ${all[0].mode}` };
}
function contourOf(notes, p) {
  const out = new Float32Array(24), ns = notes.slice(p.n0, p.n1 + 1);
  let j = 0;
  for (let i = 0; i < 24; i++) {
    const t = p.t + (i + 0.5) / 24 * p.d;
    while (j < ns.length - 1 && ns[j + 1].t <= t) j++;
    out[i] = ns[j].mf;
  }
  return out;
}
function phraseDist(a, b, ca, cb) {
  let ma = 0, mb = 0;
  for (let i = 0; i < 24; i++) {
    ma += ca[i];
    mb += cb[i];
  }
  ma /= 24;
  mb /= 24;
  let d = 0;
  for (let i = 0; i < 24; i++) d += Math.abs(ca[i] - ma - (cb[i] - mb));
  return d / 24 + 0.25 * Math.abs(ma - mb) + 2 * Math.abs(Math.log(a.d / b.d));
}
function findSections(notes, phrases) {
  const n = phrases.length;
  if (!n) return [];
  const cs = phrases.map((p) => contourOf(notes, p)), cl = new Array(n).fill(-1);
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (cl[i] >= 0) continue;
    cl[i] = k;
    for (let j = i + 1; j < n; j++) if (cl[j] < 0 && phraseDist(phrases[i], phrases[j], cs[i], cs[j]) < 1.25) cl[j] = k;
    k++;
  }
  const size = new Array(k).fill(0);
  cl.forEach((c) => size[c]++);
  const meanP = phrases.reduce((a, p) => a + p.p, 0) / n, meanE = phrases.reduce((a, p) => a + p.db, 0) / n;
  const lift = phrases.map((p) => p.db - meanE + 0.5 * (p.p - meanP));
  const cLift = new Array(k).fill(0);
  cl.forEach((c, i) => {
    cLift[c] += lift[i] / size[c];
  });
  const sd = Math.sqrt(lift.reduce((a, x) => a + x * x, 0) / n);
  const repeated = (i) => size[cl[i]] >= 2;
  let type = phrases.map((p, i) => repeated(i) && cLift[cl[i]] > 0.15 * sd && sd > 0.5 && k > 1 ? "chorus" : "verse");
  type = type.map((t, i) => t === "verse" && type[i - 1] === "chorus" && type[i + 1] === "chorus" ? "chorus" : t);
  const runs = [];
  type.forEach((t, i) => {
    const r = runs[runs.length - 1];
    if (r && r.type === t) r.p1 = i;
    else runs.push({ type: t, p0: i, p1: i });
  });
  const ch = runs.map((r, i) => r.type === "chorus" ? i : -1).filter((i) => i >= 0);
  if (ch.length >= 2) {
    for (let i = ch[0] + 1; i < ch[ch.length - 1]; i++) {
      const r = runs[i];
      if (r.type !== "verse") continue;
      let unique = true;
      for (let q = r.p0; q <= r.p1; q++) if (repeated(q)) unique = false;
      if (unique && runs.slice(0, i).some((x) => x.type === "verse")) r.type = "bridge";
    }
  }
  return runs.map((r) => ({ type: r.type, p0: r.p0, p1: r.p1, t: r3(phrases[r.p0].t), d: r3(phrases[r.p1].t + phrases[r.p1].d - phrases[r.p0].t) }));
}
async function analyzeVocal(x, sr, { onProgress } = {}) {
  const say = (stage, f) => {
    if (onProgress) onProgress(stage, clamp3(f, 0, 1));
  };
  const dur = x.length / sr;
  say("notes", 0);
  const y = levelUp(x);
  const tr = await yinTrack(y, sr, { hopSec: 0.01, fmin: 75, fmax: 1050, onProgress: (f) => say("notes", f) });
  const hop = tr.hop, N = tr.f0.length;
  const L = new Float32Array(N);
  for (let k = 0; k < N; k++) L[k] = dB(tr.rms[k]);
  const floor = pct(L, 0.1), peak = pct(L, 0.98), thr = Math.max(floor + 9, peak - 40);
  const raw = new Float32Array(N);
  for (let k = 0; k < N; k++) raw[k] = tr.f0[k] > 0 && tr.conf[k] > 0.55 && L[k] > thr ? hzToMidi(tr.f0[k]) : 0;
  const pm = smoothPitch(raw);
  say("notes", 1);
  await pause();
  const segs = segment(pm, L, hop);
  let tune2 = 0;
  if (segs.length) {
    let sx = 0, sy = 0;
    segs.forEach((s) => {
      const a = (s.mf - Math.round(s.mf)) * 2 * Math.PI;
      sx += Math.cos(a) * s.d;
      sy += Math.sin(a) * s.d;
    });
    tune2 = Math.atan2(sy, sx) / (2 * Math.PI);
  }
  const loud = segs.length ? pct(segs.map((s) => s.db), 0.9) : 0;
  const notes = segs.map((s) => ({ t: s.t, d: s.d, mf: s.mf - tune2, m: Math.round(s.mf - tune2), db: s.db, e: clamp3((s.db - (loud - 30)) / 30, 0, 1) }));
  say("beat", 0);
  await pause();
  const on = notes.map((n) => ({ t: n.t, w: (0.4 + 0.6 * n.e) * Math.min(1, Math.sqrt(n.d / 0.25)) }));
  const g = on.length >= 4 ? findGrid(on) : { bpm: 100, ph: notes.length ? notes[0].t : 0, raw: 0 };
  const P2 = 60 / g.bpm, gapMin = clamp3(0.75 * P2, 0.35, 0.7);
  const phrases = [];
  notes.forEach((n, i) => {
    const p = phrases[phrases.length - 1];
    if (p && n.t - (notes[p.n1].t + notes[p.n1].d) < gapMin) p.n1 = i;
    else phrases.push({ n0: i, n1: i });
  });
  phrases.forEach((p) => {
    const ns = notes.slice(p.n0, p.n1 + 1);
    let w = 0, sp = 0, se = 0;
    ns.forEach((n) => {
      w += n.d;
      sp += n.mf * n.d;
      se += n.db * n.d;
    });
    p.t = ns[0].t;
    p.d = ns[ns.length - 1].t + ns[ns.length - 1].d - p.t;
    p.p = sp / w;
    p.db = se / w;
  });
  const downbeat = findDownbeat(notes, phrases, g.bpm, g.ph);
  say("beat", 1);
  await pause();
  say("key", 0);
  const key = notes.length ? findKey(notes, phrases) : { root: 0, mode: "major", conf: 0, name: "C major" };
  say("key", 1);
  await pause();
  say("sections", 0);
  const sections = findSections(notes, phrases);
  const voiced = notes.reduce((a, n) => a + n.d, 0);
  const density = voiced ? notes.length / Math.max(1, phrases.reduce((a, p) => a + p.d, 0)) : 0;
  const ms = notes.map((n) => n.m).sort((a, b) => a - b);
  const lo = ms.length ? ms[Math.floor(ms.length * 0.05)] : 60, hi = ms.length ? ms[Math.floor(ms.length * 0.95)] : 60;
  const energy = clamp3(0.4 * (g.bpm - 70) / 80 + 0.35 * (density - 1.5) / 3.5 + 0.25 * (hi - lo - 5) / 12, 0, 1);
  const major = key.mode === "major";
  const mood = energy > 0.62 ? major ? g.bpm >= 108 ? "joyful" : "powerful" : "bold" : energy > 0.36 ? major ? "hopeful" : "heartfelt" : major ? "calm" : "reflective";
  const genre = { calm: "acoustic", reflective: "chill", hopeful: "cpop", heartfelt: "worship", joyful: "upbeat", powerful: "worship", bold: "chiphop" }[mood];
  const alt = [g.bpm / 2, g.bpm * 2].filter((b) => b >= 60 && b <= 200).map(r2);
  const C = 2, contour = [];
  for (let k = 0; k < N; k += C) contour.push(pm[k] ? Math.round((pm[k] - tune2) * 10) / 10 : 0);
  say("sections", 1);
  return {
    v: 1,
    dur: r2(dur),
    bpm: r2(g.bpm),
    bpmConf: r2(clamp3(g.raw * 2.2, 0, 1)),
    bpmAlt: alt,
    beat: r3(g.ph),
    downbeat: r3(downbeat),
    key,
    tune: Math.round(tune2 * 100),
    notes: notes.map((n) => [r2(n.t), r2(n.d), n.m, Math.round(n.e * 9)]),
    phrases: phrases.map((p) => ({ t: r2(p.t), d: r2(p.d), n0: p.n0, n1: p.n1, p: Math.round(p.p * 10) / 10 })),
    sections,
    energy: r2(energy),
    mood,
    genre,
    range: [lo, hi],
    voiced: r2(dur ? voiced / dur : 0),
    contour: { hop: hop * C, m: contour }
  };
}
function compactAnalysis(a) {
  if (!a) return null;
  const { contour, ...rest } = a;
  return rest;
}
function scaleAnalysis(a, k) {
  if (!a || Math.abs(k - 1) < 1e-6) return a;
  const t = (x) => r3(x * k);
  return {
    ...a,
    dur: t(a.dur),
    bpm: r2(a.bpm / k),
    beat: t(a.beat),
    downbeat: t(a.downbeat),
    bpmAlt: (a.bpmAlt || []).map((b) => r2(b / k)),
    notes: a.notes.map((n) => [t(n[0]), t(n[1]), n[2], n[3]]),
    phrases: a.phrases.map((p) => ({ ...p, t: t(p.t), d: t(p.d) })),
    sections: a.sections.map((s) => ({ ...s, t: t(s.t), d: t(s.d) })),
    contour: a.contour ? { hop: a.contour.hop * k, m: a.contour.m } : void 0
  };
}

// app/js/audio/arranger.js
init_theory();
var KEY = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
var clamp4 = (x, a, b) => Math.min(b, Math.max(a, x));
var r4 = (x) => Math.round(x * 1e4) / 1e4;
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var ROLES = [
  { id: "keys", name: "Keys", hint: "Chords" },
  { id: "bass", name: "Bass", hint: "Low end" },
  { id: "guitar", name: "Guitar", hint: "Strums and picking" },
  { id: "pad", name: "Pad", hint: "Soft background" },
  { id: "lead", name: "Lead", hint: "Plays in the big parts" }
];
var FEELS = { half: "Half-time", normal: "Normal", double: "Double-time" };
var GENRES = {
  cpop: {
    name: "Christian Pop",
    feel: "Bright, bouncy pop: piano, claps and a big lift in the chorus.",
    kit: "studio",
    swing: 0,
    flavor: "pop",
    inst: { keys: "piano", bass: "bass", guitar: "aguitar", pad: "pad", lead: "bells" },
    style: { keys: "bounce", bass: "kick", guitar: "strum", pad: "pad", lead: "arp" },
    from: { keys: 0, bass: 0.3, guitar: 0.5, pad: 0.72, lead: 0.72 }
  },
  chiphop: {
    name: "Christian Hip-Hop",
    feel: "Hard-hitting drums, deep 808s and smooth keys.",
    kit: "trap",
    swing: 0,
    flavor: "sev",
    inst: { keys: "epiano", bass: "sub", guitar: "off", pad: "pad", lead: "pluck" },
    style: { keys: "ep", bass: "808", guitar: "chug", pad: "pad", lead: "motif" },
    from: { keys: 0, bass: 0.3, guitar: 0.6, pad: 0.6, lead: 0.68 }
  },
  worship: {
    name: "Worship",
    feel: "Wide, open chords that start gentle and build into a soaring chorus.",
    kit: "studio",
    swing: 0,
    flavor: "add9",
    build: true,
    inst: { keys: "piano", bass: "bass", guitar: "eguitar", pad: "pad", lead: "strings" },
    style: { keys: "ballad", bass: "drive", guitar: "pick", pad: "pad", lead: "sustain" },
    from: { keys: 0, bass: 0.35, guitar: 0.55, pad: 0, lead: 0.66 }
  },
  upbeat: {
    name: "Upbeat",
    feel: "Fast, happy and bouncy, with a four-on-the-floor kick.",
    kit: "house",
    swing: 0,
    flavor: "pop",
    inst: { keys: "piano", bass: "bass", guitar: "eguitar", pad: "pad", lead: "pluck" },
    style: { keys: "stabs", bass: "octave", guitar: "chug", pad: "pad", lead: "arp" },
    from: { keys: 0, bass: 0.25, guitar: 0.55, pad: 0.75, lead: 0.7 }
  },
  chill: {
    name: "Chill",
    feel: "Laid-back and warm, with soft drums and mellow keys.",
    kit: "lofi",
    swing: 0.14,
    flavor: "sev",
    inst: { keys: "epiano", bass: "bass", guitar: "off", pad: "pad", lead: "vibes" },
    style: { keys: "chill", bass: "long", guitar: "pick", pad: "pad", lead: "sparse" },
    from: { keys: 0, bass: 0.3, guitar: 0.6, pad: 0.4, lead: 0.55 }
  },
  acoustic: {
    name: "Acoustic",
    feel: "Warm folk-pop: strummed guitar, shaker and cajon.",
    kit: "organic",
    swing: 0.06,
    flavor: "sus",
    inst: { keys: "off", bass: "bass", guitar: "aguitar", pad: "off", lead: "kalimba" },
    style: { keys: "soft", bass: "kick", guitar: "strum", pad: "pad", lead: "sparse" },
    from: { keys: 0.5, bass: 0.35, guitar: 0, pad: 0.7, lead: 0.72 }
  },
  modpop: {
    name: "Modern Pop",
    feel: "Punchy and polished, with synth plucks and a deep 808.",
    kit: "trap",
    swing: 0,
    flavor: "pop",
    inst: { keys: "pluck", bass: "sub", guitar: "off", pad: "pad", lead: "bells" },
    style: { keys: "synco", bass: "808", guitar: "chug", pad: "pad", lead: "arp" },
    from: { keys: 0, bass: 0.3, guitar: 0.6, pad: 0.55, lead: 0.72 }
  }
};
var DR = {
  cpop: {
    intro: { h: "x.o.x.o.x.o.x.o." },
    verse: { k: "X.....x.X.......", s: "....X.......X...", h: "x.x.x.x.x.x.x.x.", p: "..o...o...o...o." },
    chorus: { k: "X.....x.X.x.....", s: "....X.......X...", c: "....X.......X...", h: "x.x.x.x.x.x.x.x.", o: "..............x.", p: ".o.o.o.o.o.o.o.o" },
    bridge: { k: "X.........x.....", s: "........X.......", h: "x...x...x...x..." },
    build: { k: "X...X...X...X...", s: "........x.x.xxXX", h: "x.x.x.x.x.x.x.x." }
  },
  chiphop: {
    intro: { h: "x.x.x.x.x.x.x.x." },
    verse: { k: "X......x..X.....", s: "....X.......X...", h: "x.x.x.x.x.x.x2x." },
    chorus: { k: "X......x..X...x.", s: "....X.......X...", c: "....X.......X...", h: "x.x.x3x.x.x.x2x4", o: "..........x....." },
    bridge: { k: "X.........x.....", s: "........X.......", h: "x...x...x...x..." },
    build: { k: "X.......X.......", s: "....x...x.x.xxxx", h: "x2x2x2x2x3x3x4x4" }
  },
  worship: {
    intro: {},
    verse: { k: "X.......X.......", s: "....o.......o...", h: "x...x...x...x..." },
    chorus: { k: "X...X...X...X...", s: "....X.......X...", h: "x.x.x.x.x.x.x.x.", o: "..x...x...x...x.", p: "....x.......x..." },
    bridge: { k: "X..............." },
    build: { k: "X...X...X...X...", s: "x.x.x.x.xxxxXXXX" }
  },
  upbeat: {
    intro: { k: "X...X...X...X...", h: "..x...x...x...x." },
    verse: { k: "X...X...X...X...", c: "....X.......X...", h: "..x...x...x...x.", p: "...o..o....o.o.." },
    chorus: { k: "X...X...X...X...", s: "....X.......X...", c: "....X.......X...", h: "xoxoxoxoxoxoxoxo", o: "..x...x...x...x.", p: "...o..o....o.o.." },
    bridge: { k: "X.......X.......", h: "..x...x...x...x." },
    build: { k: "X...X...X...X...", s: "x...x...x.x.xxxx", h: "x.x.x.x.x.x.x.x." }
  },
  chill: {
    intro: { h: "x.o.x.o.x.o.x.o." },
    verse: { k: "X......x..X.....", s: "....X.......X...", h: "x.o.x.o.x.o.x.ox" },
    chorus: { k: "X......x..X..x..", s: "....X.......X...", h: "x.o.x.o.x.o.x.o.", p: "..........o....." },
    bridge: { k: "X.........x.....", h: "x...x...x...x..." },
    build: { k: "X......x..X.....", s: "....X.......X.oo", h: "x.o.x.o.x.o.x.o." }
  },
  acoustic: {
    intro: { h: "x.o.x.o.x.o.x.o." },
    verse: { k: "X.....x.X.......", s: "....X.......X...", h: "xoxoxoxoxoxoxoxo" },
    chorus: { k: "X.....x.X.x.....", s: "....X.......X...", h: "xoxoxoxoxoxoxoxo", o: "....x.......x...", p: "..o.....o.o....." },
    bridge: { k: "X.......X.......", h: "x.o.x.o.x.o.x.o." },
    build: { k: "X...X...X...X...", s: "....x...x.x.xxXX", h: "xoxoxoxoxoxoxoxo" }
  },
  modpop: {
    intro: { h: "x.x.x.x.x.x.x.x." },
    verse: { k: "X.....x...X.....", c: "....X.......X...", h: "x.x.x.x.x.x.x.x.", p: "...o......o....." },
    chorus: { k: "X.....x...X...x.", s: "....X.......X...", c: "....X.......X...", h: "x.xxx.x.x.xxx.x.", o: "..............x.", p: "...o......o....." },
    bridge: { k: "X.........", c: "........X.......", h: "x...x...x...x..." },
    build: { k: "X...X...X...X...", c: "....x...x.x.xxxx", h: "x.x.x.x.x2x2x3x4" }
  }
};
var ROW = { k: 0, s: 1, c: 2, h: 3, o: 4, p: 5 };
var HIT = { x: { v: 0.8 }, X: { v: 1 }, o: { v: 0.5 }, 2: { v: 0.7, r: 2 }, 3: { v: 0.7, r: 3 }, 4: { v: 0.68, r: 4 } };
var LOOPS = {
  major: [[0, 4, 5, 3], [5, 3, 0, 4], [0, 5, 3, 4], [3, 0, 4, 5], [0, 3, 5, 4], [3, 4, 0, 5], [0, 3, 0, 4], [5, 4, 3, 4], [0, 2, 3, 4], [1, 4, 0, 5], [3, 0, 3, 4], [0, 4, 3, 3]],
  minor: [[0, 5, 2, 6], [0, 6, 5, 6], [5, 6, 0, 0], [0, 3, 6, 2], [0, 5, 3, 4], [5, 2, 6, 0], [0, 3, 5, 6], [0, 6, 5, 4], [3, 5, 0, 6], [0, 2, 6, 5]]
};
var CANDIDATES = { major: [0, 3, 4, 5, 1, 2], minor: [0, 5, 2, 6, 3, 4] };
var BASE_E = { intro: 0.22, verse: 0.45, chorus: 0.85, bridge: 0.35, build: 0.62, outro: 0.25 };
var MIXR = {
  keys: { vol: 0.5, pan: -0.06, send: 0.2, dly: 0.04 },
  bass: { vol: 0.68, pan: 0, send: 0, dly: 0 },
  guitar: { vol: 0.42, pan: -0.28, send: 0.18, dly: 0.1 },
  pad: { vol: 0.32, pan: 0, send: 0.38, dly: 0 },
  lead: { vol: 0.32, pan: 0.24, send: 0.3, dly: 0.22 }
};
var scaleOf2 = (s) => SCALES[s] || SCALES.major;
var pcOf = (root, sc, d) => (root + sc[(d % 7 + 7) % 7]) % 12;
function chordName(root, scale, deg) {
  const sc = scaleOf2(scale), r = pcOf(root, sc, deg), t = (pcOf(root, sc, deg + 2) - r + 12) % 12, f = (pcOf(root, sc, deg + 4) - r + 12) % 12;
  return KEY[r] + (f === 6 ? "dim" : t === 3 ? "m" : "");
}
function chordFit(w, root, sc, deg) {
  if (!w) return 0;
  const r = pcOf(root, sc, deg), t3 = pcOf(root, sc, deg + 2), t5 = pcOf(root, sc, deg + 4);
  const s7 = pcOf(root, sc, deg + 6), s9 = pcOf(root, sc, deg + 1), s6 = pcOf(root, sc, deg + 5);
  const inKey = new Set(sc.map((i) => (root + i) % 12));
  const above = (q, c) => (q - c + 12) % 12 === 1;
  let s = 0, W = 0;
  for (let q = 0; q < 12; q++) {
    const x = w[q];
    if (!x) continue;
    W += x;
    let v;
    if (q === r) v = 1;
    else if (q === t3) v = 0.85;
    else if (q === t5) v = 0.8;
    else if (!inKey.has(q)) v = -0.4;
    else if (above(q, r) || above(q, t3) || above(q, t5)) v = -0.7;
    else if (q === s7 || q === s9) v = 0.2;
    else if (q === s6) v = 0.05;
    else v = -0.3;
    s += x * v;
  }
  return W ? s / W : 0;
}
function placeVocal(a, B, { introBars } = {}) {
  const Pv = 60 / a.bpm, barV = 4 * Pv, Ps = 60 / B, barS = 4 * Ps, r = a.bpm / B;
  const intro = introBars ?? (barS < 1.7 ? 4 : 2);
  const notes = a.notes.map(([t, d, m, e]) => ({ t, d, m, e: e / 9 }));
  const tf = notes.length ? notes[0].t : 0;
  let vb0 = a.downbeat + Math.floor((tf - a.downbeat) / barV) * barV;
  if ((tf - vb0) / barV > 0.6) vb0 += barV;
  const S2 = (t) => intro * barS + (t - vb0) * r;
  const clips = [], half = Ps / 2, sg = 0.025, lim = Ps / 2;
  let prevD = 0;
  a.phrases.forEach((ph, i) => {
    const prev = a.phrases[i - 1], next = a.phrases[i + 1];
    const prevEnd = prev ? prev.t + prev.d : 0, nextT = next ? next.t : a.dur;
    const lo = Math.max(0, ph.t - Math.min(0.15, (ph.t - prevEnd) / 2));
    const hi = Math.min(a.dur, ph.t + ph.d + Math.min(0.35, (nextT - ph.t - ph.d) / 2));
    const mid = ph.t + ph.d / 2, base = S2(mid) - (mid - lo);
    const ns = notes.slice(ph.n0, ph.n1 + 1);
    const wsum = ns.reduce((acc, n) => acc + (0.4 + 0.6 * n.e) * Math.min(1, n.d / 0.25), 0);
    let bestD = prevD, bestS = -Infinity;
    for (let k = -40; k <= 40; k++) {
      const dd = prevD + k / 40 * lim;
      let s = -0.12 * wsum * Math.abs(dd - prevD) / lim;
      for (const n of ns) {
        const u = (base + dd + n.t - lo) / half, j = Math.round(u), dist = (u - j) * half;
        s += (0.4 + 0.6 * n.e) * Math.min(1, n.d / 0.25) * Math.exp(-dist * dist / (2 * sg * sg)) * (j % 2 === 0 ? 1 : 0.55);
      }
      if (s > bestS) {
        bestS = s;
        bestD = dd;
      }
    }
    prevD = bestD;
    clips.push({ start: base + bestD, offset: lo, dur: hi - lo, n0: ph.n0, n1: ph.n1 });
  });
  for (let i = 1; i < clips.length; i++) {
    const p = clips[i - 1], c = clips[i];
    if (p.start + p.dur > c.start) p.dur = Math.max(0.05, c.start - p.start);
  }
  const placed = [];
  clips.forEach((c) => {
    for (let k = c.n0; k <= c.n1; k++) {
      const n = notes[k];
      placed.push({ ...n, st: c.start + n.t - c.offset });
    }
  });
  return { r, barS, Ps, intro, vb0, placed, clips: clips.map((c) => ({ start: r4(Math.max(0, c.start)), offset: r4(c.offset), dur: r4(c.dur) })) };
}
var parse = (s) => [...(s || "").padEnd(16, ".")].slice(0, 16).map((ch) => HIT[ch] ? newStep(HIT[ch]) : null);
function drumPattern(genre, kind, E, feel, rnd) {
  const T = DR[genre][kind] || {}, rows = {};
  Object.keys(ROW).forEach((k) => {
    rows[k] = parse(T[k]);
  });
  const has = (row2) => rows[row2].some(Boolean);
  if (feel === "half") {
    rows.k = rows.k.map((x, s) => s === 0 ? x || newStep({ v: 1 }) : s === 10 && (rows.k[10] || rows.k[11]) ? newStep({ v: 0.8 }) : null);
    ["s", "c"].forEach((r) => {
      if (has(r)) rows[r] = rows[r].map((x, s) => s === 8 ? newStep({ v: 1 }) : null);
    });
    rows.h = rows.h.map((x, s) => s % 2 === 0 ? x : null);
    rows.o = rows.o.map((x, s) => s === 14 ? x : null);
  } else if (feel === "double" && kind !== "intro") {
    rows.k = rows.k.map((x, s) => s % 4 === 0 ? x || newStep({ v: 0.85 }) : null);
    ["s", "c"].forEach((r) => {
      if (has(r)) rows[r] = rows[r].map((x, s) => s % 4 === 2 ? newStep({ v: 0.9 }) : null);
    });
    if (has("h")) rows.h = rows.h.map((x, s) => newStep({ v: s % 2 ? 0.5 : 0.8 }));
  }
  if (E < 0.35) {
    rows.o = rows.o.map(() => null);
    rows.p = rows.p.map((x, s) => s % 4 === 2 ? x : null);
    rows.h = rows.h.map((x, s) => s % 2 === 0 ? x : null);
  }
  if (E > 0.72 && kind !== "intro") {
    if (has("k") && rnd() < 0.7) {
      const slots = [3, 10, 11, 14].filter((s2) => !rows.k[s2]);
      const s = slots[Math.floor(rnd() * slots.length)];
      if (s != null) rows.k[s] = newStep({ v: 0.62 });
    }
    if (has("s") && rnd() < 0.6) {
      const s = rnd() < 0.5 ? 15 : 7;
      if (!rows.s[s]) rows.s[s] = newStep({ v: 0.32 });
    }
    if (has("h") && ["cpop", "modpop", "upbeat", "acoustic"].includes(genre) && rnd() < 0.5 && rows.h.filter(Boolean).length <= 8) rows.h = rows.h.map((x, s) => x || newStep({ v: 0.42 }));
  }
  const vs = 0.78 + 0.27 * E, pat2 = emptyPattern();
  Object.keys(ROW).forEach((k) => {
    pat2[ROW[k]] = rows[k].map((x) => x ? { ...x, v: Math.round(clamp4(x.v * vs, 0.05, 1) * 100) / 100 } : null);
  });
  return pat2;
}
function voice(pcs, center, prev) {
  let best = null, bc = Infinity;
  for (let inv = 0; inv < pcs.length; inv++) {
    const order = pcs.slice(inv).concat(pcs.slice(0, inv));
    let m = center - 7;
    while ((m % 12 + 12) % 12 !== order[0]) m++;
    const v = [m];
    for (let i = 1; i < order.length; i++) {
      let n = v[i - 1] + 1;
      while (n % 12 !== order[i]) n++;
      v.push(n);
    }
    let c = Math.abs(v.reduce((a, b) => a + b, 0) / v.length - center) * 0.6;
    if (prev && prev.length) {
      const sp = [...prev].sort((x, y) => x - y);
      for (let i = 0; i < Math.min(sp.length, v.length); i++) c += Math.abs(sp[i] - v[i]) * 0.5;
    }
    if (c < bc) {
      bc = c;
      best = v;
    }
  }
  return best;
}
var bassNote = (pc2, inst) => inst === "sub" ? 28 + (pc2 - 4 + 12) % 12 : 33 + (pc2 - 9 + 12) % 12;
function guitarShape(pcs) {
  const r = 40 + (pcs[0] - 4 + 12) % 12, i3 = (pcs[1] - pcs[0] + 12) % 12, i5 = (pcs[2] - pcs[0] + 12) % 12;
  return [r, r + i5, r + 12, r + 12 + i3, r + 12 + i5].filter((m) => m <= 72);
}
var hits = (list, notes, v0) => list.flatMap(([s, l, v]) => notes.map((m) => ({ s, l, m, v: v ?? v0 })));
function partBar(role, style, c) {
  const { pcs, triad, E, kicks, rnd, st, inst } = c;
  const out = [];
  if (role === "keys") {
    const center = inst === "pluck" || inst === "synth" ? 67 : inst === "epiano" ? 60 : 62;
    const v = voice(pcs, center, st.keys);
    st.keys = v;
    const pat2 = {
      bounce: E < 0.42 ? [[0, 16, 0.55]] : E < 0.7 ? [[0, 3, 0.6], [3, 3, 0.48], [6, 2, 0.5], [8, 3, 0.58], [11, 3, 0.48], [14, 2, 0.5]] : [[0, 2, 0.64], [2, 2, 0.48], [4, 2, 0.55], [6, 2, 0.48], [8, 2, 0.62], [10, 2, 0.48], [12, 2, 0.55], [14, 2, 0.48]],
      ep: E < 0.55 ? [[0, 16, 0.5]] : [[0, 6, 0.52], [6, 2, 0.42], [8, 6, 0.5], [14, 2, 0.42]],
      ballad: E < 0.5 ? [[0, 16, 0.5]] : E < 0.8 ? [[0, 4, 0.56], [4, 4, 0.46], [8, 4, 0.52], [12, 4, 0.46]] : [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 2, s % 8 ? 0.46 : 0.56]),
      stabs: E < 0.35 ? [[0, 8, 0.5], [8, 8, 0.48]] : [[2, 1, 0.62], [6, 1, 0.6], [10, 1, 0.62], [14, 1, 0.6]],
      chill: E > 0.6 ? [[0, 6, 0.46], [8, 4, 0.42]] : [[0, 12, 0.46]],
      soft: [[0, 16, 0.4]],
      synco: E < 0.4 ? [[0, 2, 0.5], [6, 2, 0.46], [12, 2, 0.46]] : [[0, 2, 0.55], [3, 2, 0.45], [6, 2, 0.5], [10, 2, 0.45], [12, 2, 0.5], ...E > 0.8 ? [[14, 1, 0.4]] : []]
    }[style] || [[0, 16, 0.5]];
    out.push(...hits(pat2, v));
    if (style === "chill") {
      out.push({ s: 12, l: 2, m: v[v.length - 1], v: 0.4 }, { s: 14, l: 2, m: v[1], v: 0.36 });
    }
  } else if (role === "bass") {
    const root = bassNote(triad[0], inst), nextRoot = bassNote(c.nextTriad[0], inst);
    if (style === "kick" || style === "808") {
      const ks = kicks.length ? kicks : style === "808" ? [0] : [0, 8];
      ks.forEach((s, i) => {
        const nx = i + 1 < ks.length ? ks[i + 1] : 16;
        let m = root;
        if (style === "kick" && i === ks.length - 1 && s >= 12 && E > 0.6 && c.nextTriad[0] !== triad[0] && rnd() < 0.5) m = nextRoot;
        if (style === "808" && (s === 10 || s === 11 || s === 14) && rnd() < 0.3) m = root + 12;
        out.push({ s, l: style === "808" ? nx - s : Math.min(nx - s, 4), m, v: style === "808" ? 0.9 : s === 0 ? 0.85 : 0.76 });
      });
    } else if (style === "long") {
      (E > 0.7 ? [[0, 6], [6, 2], [8, 8]] : [[0, 16]]).forEach(([s, l]) => out.push({ s, l, m: root, v: 0.72 }));
    } else if (style === "drive") {
      const pat2 = E < 0.5 ? [[0, 16]] : E < 0.75 ? [[0, 8], [8, 8]] : [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 2]);
      pat2.forEach(([s, l]) => out.push({ s, l, m: root, v: s % 8 ? 0.6 : 0.7 }));
    } else if (style === "octave") {
      if (E < 0.5) [2, 6, 10, 14].forEach((s) => out.push({ s, l: 2, m: root, v: 0.72 }));
      else [0, 2, 4, 6, 8, 10, 12, 14].forEach((s, i) => out.push({ s, l: 1, m: root + (i % 2 ? 12 : 0), v: i % 2 ? 0.6 : 0.74 }));
    }
  } else if (role === "guitar") {
    if (style === "strum") {
      const g = guitarShape(triad), up = g.slice(-3);
      const pat2 = E < 0.4 ? [[0, 8, "D"], [8, 8, "D"]] : [[0, 2, "D"], [4, 2, "D"], [6, 2, "U"], [10, 2, "U"], [12, 2, "D"], [14, 2, "U"], ...E > 0.82 ? [[8, 2, "D"]] : []];
      pat2.forEach(([s, l, d]) => (d === "D" ? g : up).forEach((m) => out.push({ s, l, m, v: d === "D" ? s === 0 ? 0.7 : 0.6 : 0.42 })));
    } else if (style === "pick") {
      const v = voice(triad, 69, st.pick);
      st.pick = v;
      const tones = [v[0], v[2], v[1], v[0] + 12], order = [0, 1, 2, 3, 2, 1, 2, 1];
      const steps = E < 0.65 ? [0, 4, 8, 12] : [0, 2, 4, 6, 8, 10, 12, 14];
      steps.forEach((s, i) => out.push({ s, l: E < 0.65 ? 4 : 2, m: tones[order[i % 8]], v: 0.42 }));
    } else if (style === "chug") {
      const r = 40 + (triad[0] - 4 + 12) % 12, pc2 = [r, r + 7];
      const steps = E < 0.5 ? [0, 4, 8, 12] : [0, 2, 4, 6, 8, 10, 12, 14];
      steps.forEach((s) => pc2.forEach((m) => out.push({ s, l: E < 0.5 ? 2 : 1, m, v: s % 8 ? 0.55 : 0.66 })));
    }
  } else if (role === "pad") {
    const v = voice(pcs, 60, st.pad);
    st.pad = v;
    const low = v[0] - 12 - (v[0] - triad[0] + 1200) % 12;
    [low, ...v].forEach((m) => out.push({ s: 0, l: 16, m, v: 0.36 + 0.14 * E, tie: true }));
  } else if (role === "lead") {
    if (style === "arp") {
      const v = voice(triad, 79, st.arp);
      st.arp = v;
      const tones = [v[0], v[1], v[2], v[0] + 12], order = [0, 1, 2, 3, 2, 1, 2, 1];
      order.forEach((k, i) => out.push({ s: i * 2, l: 2, m: tones[k], v: i ? 0.38 : 0.46 }));
    } else if (style === "motif") {
      const key = c.section;
      if (!st.motif || st.motifKey !== key) {
        const slots = [3, 6, 8, 10, 12, 14].filter(() => rnd() < 0.5).slice(0, 4);
        st.motif = [0, ...slots].map((s) => [s, Math.floor(rnd() * 3)]);
        st.motifKey = key;
      }
      const v = voice(triad, 74, null);
      st.motif.forEach(([s, k], i, arr) => out.push({ s, l: Math.min(2, (arr[i + 1] ? arr[i + 1][0] : 16) - s), m: v[k], v: 0.45 }));
    } else if (style === "sustain") {
      const v = voice(triad, 74, st.sus);
      st.sus = v;
      v.slice(-2).forEach((m) => out.push({ s: 0, l: 16, m, v: 0.34, tie: true }));
    } else if (style === "sparse") {
      const v = voice(triad, 76, st.sparse);
      st.sparse = v;
      if (!st.sp || st.spKey !== c.section) {
        st.sp = rnd() < 0.5 ? [[4, 4, 2], [10, 4, 1]] : [[2, 4, 1], [8, 2, 2], [12, 4, 0]];
        st.spKey = c.section;
      }
      st.sp.forEach(([s, l, k]) => out.push({ s, l, m: v[k], v: 0.4 }));
    }
  }
  return out;
}
function arrange(a, opts = {}) {
  const genre = GENRES[opts.genre] ? opts.genre : GENRES[a.genre] ? a.genre : "cpop";
  const g = GENRES[genre], energy = clamp4(opts.energy ?? a.energy ?? 0.5, 0, 1);
  const feel = FEELS[opts.feel] ? opts.feel : "normal", seed = opts.seed >>> 0 || 1;
  const instruments = { ...g.inst };
  Object.entries(opts.instruments || {}).forEach(([k, v]) => {
    if (instruments[k] !== void 0 && (v === "off" || INSTRUMENTS[v])) instruments[k] = v;
  });
  const B = Math.round(clamp4(a.bpm, 60, 200)), root = a.key.root, scale = a.key.mode === "minor" ? "minor" : "major", sc = scaleOf2(scale);
  const V = placeVocal(a, B), barS = V.barS, intro = V.intro;
  const lastEnd = V.placed.reduce((m, n) => Math.max(m, n.st + n.d), intro * barS);
  const vocalEnd = Math.max(intro + 1, Math.ceil(lastEnd / barS - 0.05));
  const outro = barS < 1.7 ? 4 : 2;
  const bars2 = Math.min(160, vocalEnd + outro), truncated = vocalEnd + outro > 160;
  const types = Array.from({ length: bars2 }, (_, j) => j < intro ? "intro" : j >= vocalEnd ? "outro" : null);
  const spans = a.sections.map((s) => {
    const f = V.placed[a.phrases[s.p0].n0], l = V.placed[a.phrases[s.p1].n1];
    return { type: s.type, a: f.st, b: l.st + l.d };
  });
  for (let j = intro; j < Math.min(vocalEnd, bars2); j++) {
    let best = null, bo = 0;
    for (const s of spans) {
      const ov = Math.min(s.b, (j + 1) * barS) - Math.max(s.a, j * barS);
      if (ov > bo) {
        bo = ov;
        best = s.type;
      }
    }
    types[j] = best;
  }
  for (let j = intro; j < bars2; j++) if (!types[j]) types[j] = types[j - 1] === "intro" ? "verse" : types[j - 1];
  const hasBridge = types.includes("bridge");
  const build = types.map((t, j) => !hasBridge && t === "verse" && types[j + 1] === "chorus");
  const runs = [];
  types.forEach((t, j) => {
    const r = runs[runs.length - 1];
    if (r && r.type === t) r.len++;
    else runs.push({ type: t, bar: j, len: 1 });
  });
  const seen = {};
  const Ebar = new Array(bars2);
  runs.forEach((r) => {
    const n = seen[r.type] = (seen[r.type] ?? -1) + 1;
    const rep = Math.min(2, n) * (g.build ? 0.1 : 0.05);
    for (let j = r.bar; j < r.bar + r.len; j++) Ebar[j] = clamp4((build[j] ? BASE_E.build : BASE_E[r.type]) + (energy - 0.5) * 0.7 + rep, 0, 1);
  });
  const mel2 = Array.from({ length: bars2 }, () => new Array(12).fill(0)), tot = new Array(bars2).fill(0);
  for (const n of V.placed) {
    const a0 = n.st, a1 = n.st + n.d;
    for (let j = Math.max(0, Math.floor(a0 / barS)); j <= Math.min(bars2 - 1, Math.floor((a1 - 1e-6) / barS)); j++) {
      const b0 = j * barS, ov = Math.min(a1, b0 + barS) - Math.max(a0, b0);
      if (ov <= 0) continue;
      let w = ov * (0.5 + 0.5 * n.e);
      if (a0 <= b0 + 0.06 && a1 > b0 + 0.05) w *= 1.6;
      else if (a0 <= b0 + barS / 2 + 0.06 && a1 > b0 + barS / 2 + 0.05) w *= 1.25;
      mel2[j][(n.m % 12 + 12) % 12] += w;
      tot[j] += w;
    }
  }
  const crnd = rng(seed * 7919 + 1), hr = barS < 1.7 ? 2 : 1;
  const chords = new Array(bars2).fill(0), loopOf = {};
  const at = (L, j, r0) => L[(Math.floor((j - r0) / hr) % 4 + 4) % 4];
  for (const type of ["verse", "chorus", "bridge"]) {
    const rs = runs.filter((r) => r.type === type);
    if (!rs.length) continue;
    let W = 0;
    rs.forEach((r) => {
      for (let j = r.bar; j < r.bar + r.len; j++) W += tot[j];
    });
    const scored = LOOPS[scale].map((L) => {
      let s = 0;
      rs.forEach((r) => {
        for (let j = r.bar; j < r.bar + r.len; j++) s += tot[j] * chordFit(mel2[j], root, sc, at(L, j, r.bar));
      });
      return { L, s: W ? s / W : 0 };
    }).sort((x, y) => y.s - x.s);
    let ok = scored.filter((x) => x.s >= scored[0].s - 0.06);
    if (type !== "verse" && loopOf.verse && ok.length > 1) ok = ok.filter((x) => x.L !== loopOf.verse);
    loopOf[type] = ok[Math.floor(crnd() * ok.length)].L;
    rs.forEach((r) => {
      for (let j = r.bar; j < r.bar + r.len; j++) chords[j] = at(loopOf[type], j, r.bar);
    });
  }
  const firstRun2 = runs.find((r) => r.type !== "intro");
  const lastRun = [...runs].reverse().find((r) => r.type !== "outro" && r.type !== "intro");
  for (let j = 0; j < intro; j++) chords[j] = firstRun2 && loopOf[firstRun2.type] ? at(loopOf[firstRun2.type], j, firstRun2.bar) : 0;
  for (let j = vocalEnd; j < bars2; j++) chords[j] = lastRun && loopOf[lastRun.type] ? at(loopOf[lastRun.type], j, lastRun.bar) : 0;
  for (let j = Math.max(intro, bars2 - (hr === 2 ? 2 : 1)); j < bars2; j++) if (types[j] === "outro") chords[j] = 0;
  for (let j = intro; j < vocalEnd && j < bars2; j++) {
    if (tot[j] < 0.3) continue;
    const f = chordFit(mel2[j], root, sc, chords[j]);
    let bd = chords[j], bf = f;
    for (const d of CANDIDATES[scale]) {
      const x = chordFit(mel2[j], root, sc, d);
      if (x > bf) {
        bf = x;
        bd = d;
      }
    }
    if (f < 0.3 && bf - f > 0.35) chords[j] = bd;
  }
  Object.entries(opts.chords || {}).forEach(([j, d]) => {
    j = +j;
    if (j >= 0 && j < bars2 && Number.isInteger(d) && CANDIDATES[scale].includes(d)) chords[j] = d;
  });
  const drnd = rng(seed * 104729 + 3);
  const hipFeel = genre === "chiphop" && B >= 112 && feel === "normal" ? "half" : feel;
  const kindE = (k) => clamp4(BASE_E[k] + (energy - 0.5) * 0.7, 0, 1);
  const patterns = [
    drumPattern(genre, "intro", kindE("intro"), hipFeel, drnd),
    drumPattern(genre, "verse", kindE("verse"), hipFeel, drnd),
    drumPattern(genre, "chorus", kindE("chorus"), hipFeel, drnd),
    drumPattern(genre, hasBridge ? "bridge" : "build", kindE(hasBridge ? "bridge" : "build"), hipFeel, drnd)
  ];
  const song = types.map((t, j) => t === "intro" || t === "outro" ? 0 : t === "chorus" ? 2 : t === "bridge" || build[j] ? 3 : 1);
  const prnd = rng(seed * 15485863 + 5), st = {}, parts = {};
  const chordPcs2 = (d, flavor, j) => {
    const p = [0, 2, 4].map((k) => pcOf(root, sc, d + k)), maj = (p[1] - p[0] + 12) % 12 === 4;
    if (flavor === "sev") p.push(pcOf(root, sc, d + 6));
    else if (flavor === "add9" && maj || flavor === "sus" && (d === 0 || d === 3) && maj || flavor === "pop" && d === 0 && j % 4 === 3) p.push(pcOf(root, sc, d + 1));
    return p;
  };
  for (let j = 0; j < bars2; j++) {
    const triad = [0, 2, 4].map((k) => pcOf(root, sc, chords[j] + k)), nd = j + 1 < bars2 ? chords[j + 1] : chords[j];
    const nextTriad = [0, 2, 4].map((k) => pcOf(root, sc, nd + k)), pcs = chordPcs2(chords[j], g.flavor, j);
    const kicks = patterns[song[j]][0].map((x, s) => x ? s : -1).filter((s) => s >= 0);
    const last = j === bars2 - 1, E = Ebar[j];
    const run2 = runs.find((r) => j >= r.bar && j < r.bar + r.len);
    for (const { id: role } of ROLES) {
      const inst2 = instruments[role];
      if (!inst2 || inst2 === "off") continue;
      let notes;
      if (last) {
        if (role === "lead") continue;
        if (role === "bass") notes = [{ s: 0, l: 16, m: bassNote(triad[0], inst2), v: 0.75 }];
        else if (role === "guitar") notes = guitarShape(triad).map((m) => ({ s: 0, l: 16, m, v: 0.6 }));
        else if (role === "keys" || role === "pad" && (E >= g.from.pad || g.from.pad === 0)) notes = voice(pcs, role === "pad" ? 60 : 62, st[role]).map((m) => ({ s: 0, l: 16, m, v: 0.5 }));
        else continue;
      } else {
        if (E < g.from[role]) continue;
        notes = partBar(role, g.style[role], { pcs, triad, nextTriad, E, kicks, rnd: prnd, st, inst: inst2, section: run2 ? run2.bar : 0 });
      }
      const list = parts[role] || (parts[role] = []);
      for (const n of notes) {
        const v = Math.round(clamp4(n.v * (1 + (prnd() - 0.5) * 0.08), 0.05, 1) * 100) / 100;
        if (n.tie) {
          const prev = list.find((x) => x.m === n.m && x.s + x.l === j * 16 + n.s && x.l < 240 && x.tie);
          if (prev) {
            prev.l += n.l;
            continue;
          }
        }
        list.push({ s: j * 16 + n.s, l: n.l, m: clamp4(n.m, 12, 108), v, ...n.tie ? { tie: true } : {} });
      }
    }
  }
  const inst = ROLES.filter((r) => parts[r.id] && parts[r.id].length).map(({ id: role }) => newInstTrack(instruments[role], {
    id: "s2b-" + role,
    gen: true,
    loop: false,
    bars: 16,
    ...MIXR[role],
    ...instruments[role] === "sub" ? { vol: 0.47 } : {},
    notes: parts[role].slice(0, MAX_NOTES).map(({ s, l, m, v }) => ({ s, l, m, v }))
  }));
  return {
    engine: "local",
    genre,
    energy: Math.round(energy * 100) / 100,
    feel,
    seed,
    instruments,
    bpm: B,
    root,
    scale,
    kit: g.kit,
    swing: g.swing,
    barSec: r4(barS),
    introBars: intro,
    outroBars: outro,
    bars: bars2,
    truncated,
    barOffset: r4(V.vb0),
    clips: V.clips,
    chordsPerBar: chords,
    chordNames: chords.map((d) => chordName(root, scale, d)),
    types,
    sections: runs,
    melody: mel2.map((w) => w.map((x) => Math.round(x * 1e3) / 1e3)),
    patterns,
    song,
    inst
  };
}
function chordChoices(arr, bar2) {
  const sc = scaleOf2(arr.scale), w = arr.melody[bar2], has = w && w.some((x) => x > 0);
  return CANDIDATES[arr.scale].map((d, i) => ({ deg: d, name: chordName(arr.root, arr.scale, d), fit: has ? Math.round(chordFit(w, arr.root, sc, d) * 100) / 100 : 0.5 - i * 0.05 })).sort((x, y) => y.fit - x.fit);
}

// app/js/audio/ai.js
function aiConfig() {
  const endpoint = String(storage.pref("aiEndpoint", "") || "").trim();
  return { endpoint, key: String(storage.pref("aiKey", "") || ""), provider: storage.pref("aiProvider", endpoint ? "remote" : "local") };
}
function aiStatus() {
  const c = aiConfig();
  if (c.endpoint && c.provider === "remote") {
    let host = c.endpoint;
    try {
      host = new URL(c.endpoint).host;
    } catch {
    }
    return { connected: true, provider: "remote", label: "Cloud AI connected", detail: `Your melody notes, tempo and key (not your recording) are sent to ${host} to write the beat.` };
  }
  return {
    connected: false,
    provider: "local",
    label: "On-device composer",
    detail: "No cloud AI is connected. BiggieBeats analyzes your singing on this device and writes an original instrumental with its built-in instruments.",
    howTo: "To use a cloud music AI later, a grown-up can add the service's web address (and key, if it needs one) in Settings, under AI. Until then, everything stays on this device."
  };
}
function merge(remote, local) {
  if (!remote || typeof remote !== "object") return null;
  const p = newProject({});
  Object.assign(p, {
    bpm: local.bpm,
    // the vocal was placed at this tempo, so it cannot change here
    root: Number.isInteger(remote.root) ? remote.root : local.root,
    scale: remote.scale === "minor" || remote.scale === "major" ? remote.scale : local.scale,
    kit: KITS[remote.kit] ? remote.kit : local.kit,
    patterns: Array.isArray(remote.patterns) ? remote.patterns : local.patterns,
    song: Array.isArray(remote.song) ? remote.song : local.song,
    inst: Array.isArray(remote.inst) ? remote.inst.map((t) => ({ ...t, gen: true, loop: false })) : local.inst
  });
  const q = normalizeProject(JSON.parse(JSON.stringify(p)));
  const chords = Array.isArray(remote.chordsPerBar) && remote.chordsPerBar.length === local.bars ? remote.chordsPerBar.map((d) => Number.isInteger(d) ? d : 0) : local.chordsPerBar;
  return { ...local, root: q.root, scale: q.scale, kit: q.kit, patterns: q.patterns, song: q.song.length ? q.song : local.song, inst: q.inst, chordsPerBar: chords, engine: "remote" };
}
async function generate(analysis, options = {}) {
  const local = arrange(analysis, options);
  const c = aiConfig();
  if (!(c.endpoint && c.provider === "remote")) return local;
  let res;
  try {
    res = await fetch(c.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...c.key ? { Authorization: "Bearer " + c.key } : {} },
      body: JSON.stringify({ task: "sing-to-beat", version: 1, analysis: compactAnalysis(analysis), options: { ...options, bpm: local.bpm, bars: local.bars, types: local.types } })
    });
  } catch {
    throw new Error("Couldn't reach the cloud AI service. Check the internet connection, or switch to the on-device composer in Settings.");
  }
  if (!res.ok) throw new Error(`The cloud AI service answered with an error (${res.status}). The on-device composer still works: switch to it in Settings.`);
  let out;
  try {
    out = await res.json();
  } catch {
    out = null;
  }
  const m = merge(out && (out.arrangement || out), local);
  if (!m) throw new Error("The cloud AI service sent something BiggieBeats can't use.");
  return m;
}

// app/js/ui/sing.js
var SEC = { intro: ["Intro", "#808693"], verse: ["Verse", "#45b8ff"], chorus: ["Chorus", "#ff62b6"], bridge: ["Bridge", "#9a7bff"], outro: ["Outro", "#808693"] };
var STAGES = { open: ["Opening your file", 0, 0.05], notes: ["Listening for your notes", 0.05, 0.72], beat: ["Finding your beat", 0.72, 0.84], key: ["Finding the key", 0.84, 0.9], sections: ["Finding verses and choruses", 0.9, 0.95], compose: ["Writing your beat", 0.95, 1] };
var MAX_SEC = 300;
var wait = (ms) => new Promise((r) => setTimeout(r, ms));
var newSeed = () => Math.random() * 2 ** 31 >>> 0;
var hasContent = (p) => !!p.starter || p.patterns.some((pt) => pt.some((r) => r.some(Boolean))) || p.inst.length > 0 || p.audio.some((t) => t.clips.length > 0);
var dsp = null;
Promise.resolve().then(() => (init_dsp(), dsp_exports)).then((m) => {
  if (m && typeof m.stretch === "function") dsp = m;
}).catch(() => {
});
function mountSing(el2) {
  const S2 = {
    pid: null,
    rev: -1,
    step: "sing",
    error: null,
    visible: false,
    rec: null,
    recState: "idle",
    count: 0,
    t0: 0,
    acc: 0,
    levels: [],
    take: null,
    peaks: null,
    analysis: null,
    contour: null,
    prog: { stage: "notes", f: 0 },
    opts: null,
    arr: null,
    stretch: null,
    busy: "",
    target: 0
  };
  el2.innerHTML = `<div class="scroll-y s2b"></div><input type="file" accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.webm" hidden>`;
  const root = el2.firstElementChild, file = el2.querySelector("input[type=file]");
  const analysisNow = () => S2.stretch ? scaleAnalysis(S2.analysis, S2.stretch.ratio) : S2.analysis;
  const takeNow = () => S2.stretch ? S2.stretch.take : S2.take && S2.take.id;
  const vocalTrack = (p = app.p) => p.s2b && p.audio.find((t) => t.id === p.s2b.track) || null;
  const recording2 = () => ["count", "rec", "paused"].includes(S2.recState);
  function sync() {
    const p = app.p, s = p.s2b;
    S2.pid = p.id;
    S2.rev = s ? s.rev || 0 : 0;
    if (recording2() || S2.step === "analyzing") return;
    if (!s || !s.take || !s.analysis) {
      S2.step = "sing";
      S2.take = null;
      S2.analysis = null;
      S2.arr = null;
      S2.stretch = null;
      S2.peaks = null;
      return;
    }
    if (!S2.take || S2.take.id !== s.take) {
      S2.contour = null;
      S2.peaks = null;
      takes.meta(s.take).then((m) => {
        if (m && S2.take && S2.take.id === m.id) {
          S2.take = m;
          S2.peaks = m.peaks;
          drawViz();
        }
      });
    }
    S2.take = S2.take && S2.take.id === s.take ? S2.take : { id: s.take };
    if (!S2.analysis || S2.analysis.dur !== s.analysis.dur || S2.analysis.notes.length !== s.analysis.notes.length) S2.analysis = s.analysis;
    S2.stretch = s.stretch || null;
    S2.opts = { genre: s.genre, energy: s.energy, feel: s.feel || "normal", instruments: { ...s.instruments || {} }, chords: { ...s.chords || {} }, seed: s.seed };
    S2.arr = arrange(analysisNow(), S2.opts);
    S2.target = S2.arr.bpm;
    S2.step = "beat";
  }
  async function startRec() {
    if (S2.recState !== "idle" || S2.step === "analyzing") return;
    if (app.engine.playing) app.togglePlay();
    S2.error = null;
    S2.step = "sing";
    S2.recState = "opening";
    draw();
    const ctx = app.engine.unlock();
    const rec = createRecorder(ctx, { deviceId: storage.pref("micId", null) || null, channels: 1 });
    try {
      await rec.open();
    } catch (e) {
      rec.close();
      S2.recState = "idle";
      S2.error = micError(e);
      draw();
      return;
    }
    S2.rec = rec;
    app.ui.recording = true;
    if (storage.pref("s2bCountIn", true)) {
      S2.recState = "count";
      draw();
      for (const n of [3, 2, 1]) {
        S2.count = n;
        paintRec();
        buzz();
        await wait(650);
        if (S2.recState !== "count") return;
      }
    }
    rec.start();
    S2.recState = "rec";
    S2.t0 = performance.now();
    S2.acc = 0;
    S2.levels = [];
    draw();
    app.render();
    loop();
  }
  function pauseRec() {
    if (S2.recState === "rec") {
      S2.rec.pause();
      S2.acc += performance.now() - S2.t0;
      S2.recState = "paused";
    } else if (S2.recState === "paused") {
      S2.rec.resume();
      S2.t0 = performance.now();
      S2.recState = "rec";
    }
    paintRec();
  }
  const elapsed = () => (S2.acc + (S2.recState === "rec" ? performance.now() - S2.t0 : 0)) / 1e3;
  async function stopRec() {
    if (!S2.rec) return;
    const rec = S2.rec;
    S2.rec = null;
    app.ui.recording = false;
    if (S2.recState === "count") {
      rec.close();
      S2.recState = "idle";
      draw();
      app.render();
      return;
    }
    const r = rec.stop();
    rec.close();
    S2.recState = "saving";
    draw();
    app.render();
    const ch = r.channels[0];
    if (!ch || ch.length / r.sr < 3) {
      S2.recState = "idle";
      S2.error = "That was a bit short. Sing a few lines: 15 seconds or more works best.";
      draw();
      return;
    }
    await saveTake2([ch], r.sr, "Sing-to-Beat vocal");
  }
  async function saveTake2(channels, sr, name) {
    if (!app.p.s2b && hasContent(app.p)) {
      app.newSong({ name: "My Sing-to-Beat Song" });
      toast("Started a new song, so your other beat stays safe.");
    }
    let meta2;
    try {
      meta2 = await takes.save({ channels, sr, name, project: app.p.id, kind: "vocal" });
    } catch {
      S2.recState = "idle";
      S2.step = "sing";
      S2.error = "Couldn't save the recording. This device's browser storage may be full. Settings shows what is using space.";
      draw();
      return;
    }
    S2.recState = "idle";
    S2.take = meta2;
    S2.peaks = meta2.peaks;
    S2.stretch = null;
    await runAnalysis(channels, sr);
  }
  async function importFile(f) {
    if (!f) return;
    if (f.size > 8e7) {
      S2.error = "That file is too big. Pick a recording under 80 MB.";
      return draw();
    }
    if (app.engine.playing) app.togglePlay();
    S2.error = null;
    S2.step = "analyzing";
    S2.prog = { stage: "open", f: 0 };
    draw();
    try {
      const ctx = app.engine.unlock();
      const ab = await ctx.decodeAudioData(await f.arrayBuffer());
      let m = mono(Array.from({ length: ab.numberOfChannels }, (_, c) => ab.getChannelData(c)));
      if (m.length / ab.sampleRate > MAX_SEC) {
        m = m.slice(0, MAX_SEC * ab.sampleRate);
        toast("Using the first 5 minutes of that recording.");
      }
      if (m.length / ab.sampleRate < 3) throw Object.assign(new Error("short"), { short: true });
      await saveTake2([Float32Array.from(m)], ab.sampleRate, f.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Imported vocal");
    } catch (e) {
      S2.step = S2.analysis ? "beat" : "sing";
      S2.error = e && e.short ? "That recording is very short. Pick one with a few lines of singing." : "BiggieBeats couldn't open that file. Try an MP3, M4A or WAV recording.";
      draw();
    }
  }
  async function runAnalysis(channels, sr) {
    S2.step = "analyzing";
    S2.prog = { stage: "notes", f: 0 };
    S2.error = null;
    draw();
    try {
      const a = await analyzeVocal(mono(channels), sr, { onProgress: (stage, f) => {
        S2.prog = { stage, f };
        paintProg();
      } });
      if (a.notes.length < 6) {
        S2.step = "sing";
        S2.analysis = null;
        S2.error = "We couldn't hear enough singing in that take. Try again a little closer to the mic, in a quiet room, and sing out!";
        return draw();
      }
      S2.analysis = a;
      S2.contour = a.contour;
      S2.opts = { genre: a.genre, energy: Math.round((0.4 + 0.4 * a.energy) * 100) / 100, feel: "normal", instruments: {}, chords: {}, seed: newSeed() };
      S2.prog = { stage: "compose", f: 0.5 };
      paintProg();
      await apply({ fresh: true });
      S2.step = "beat";
      draw();
      root.scrollTop = 0;
      toast("Your beat is ready. Tap Listen!");
    } catch (e) {
      console.warn(e);
      S2.step = "sing";
      S2.error = "Something went wrong while listening to your take. Please try again.";
      draw();
    }
  }
  let applyT = 0;
  const applySoon = (ms = 260) => {
    clearTimeout(applyT);
    applyT = setTimeout(() => apply(), ms);
  };
  async function apply({ restart = false, fresh = false } = {}) {
    clearTimeout(applyT);
    const a = analysisNow();
    let arr;
    try {
      arr = await generate(a, S2.opts);
    } catch (e) {
      toast(e.message);
      arr = arrange(a, S2.opts);
    }
    S2.arr = arr;
    S2.target = arr.bpm;
    const takeId = takeNow();
    const sig = (clips) => clips.map((c) => `${c.take}@${c.start.toFixed(3)}/${c.offset.toFixed(3)}/${c.dur.toFixed(3)}`).join(",");
    const wasPlaying = app.engine.playing;
    let moved = false;
    app.commit((p) => {
      const old = p.s2b || {};
      Object.assign(p, { bpm: arr.bpm, root: arr.root, scale: arr.scale, kit: arr.kit, swing: arr.swing, patterns: arr.patterns, song: arr.song.slice(0, 160), songMode: true });
      p.inst = [...p.inst.filter((t2) => !t2.gen), ...arr.inst].slice(0, 16);
      const clips = arr.clips.map((c, i) => ({ id: "s2b-" + i, take: takeId, takes: [takeId], start: c.start, offset: c.offset, dur: c.dur, gain: 1 }));
      let t = p.audio.find((x) => x.id === old.track);
      if (!t) {
        t = newAudioTrack({ name: "Lead vocal", kind: "lead" });
        if (p.audio.length >= 16) p.audio.pop();
        p.audio.unshift(t);
        t.clips = clips;
        moved = true;
      } else if (fresh || old.clipSig === sig(t.clips) || !t.clips.length) {
        moved = sig(t.clips) !== sig(clips);
        t.clips = clips;
      } else if (old.take !== S2.take.id || (old.stretch && old.stretch.take) !== (S2.stretch && S2.stretch.take) || old.bpm !== arr.bpm) {
        t.clips = clips;
        moved = true;
        toast("Your vocal was lined up again for the new tempo.");
      }
      p.s2b = {
        take: S2.take.id,
        track: t.id,
        analysis: compactAnalysis(S2.analysis),
        engine: arr.engine,
        genre: arr.genre,
        energy: S2.opts.energy,
        feel: arr.feel,
        instruments: arr.instruments,
        chords: { ...S2.opts.chords },
        seed: S2.opts.seed,
        stretch: S2.stretch,
        bpm: arr.bpm,
        clipSig: sig(t.clips),
        rev: (old.rev || 0) + 1,
        at: Date.now()
      };
      S2.rev = p.s2b.rev;
    }, { label: "Sing-to-Beat" });
    S2.pid = app.p.id;
    app.engine.applyMix();
    await app.engine.prepare();
    if (wasPlaying && (moved || restart)) {
      app.togglePlay();
      app.togglePlay();
    }
    if (S2.visible) paintBeat();
  }
  async function stretchTo(bpm) {
    if (!dsp || !S2.take) return;
    const ratio = S2.analysis.bpm / bpm;
    S2.busy = "Changing the speed of your vocal...";
    paintBeat();
    try {
      const src = await takes.channels(S2.take.id);
      await wait(30);
      const out = dsp.stretch(src.channels, src.sr, ratio);
      const meta2 = await takes.save({ channels: out, sr: src.sr, name: `Vocal at ${bpm} BPM`, project: app.p.id, kind: "vocal" });
      S2.stretch = { take: meta2.id, ratio: Math.round(ratio * 1e6) / 1e6, bpm };
      S2.opts.chords = {};
      await apply({ restart: true });
      toast(`Your vocal now runs at ${bpm} BPM. The original is kept too.`);
    } catch (e) {
      console.warn(e);
      toast("Couldn't change the speed of the vocal.");
    }
    S2.busy = "";
    draw();
  }
  async function unstretch() {
    S2.stretch = null;
    S2.opts.chords = {};
    await apply({ restart: true });
    draw();
    toast("Back to the tempo you sang.");
  }
  function draw() {
    if (!S2.visible) return;
    const st = aiStatus();
    const steps = [["sing", "Sing"], ["analyzing", "Listen"], ["beat", "Beat"]];
    const at = steps.findIndex((s) => s[0] === S2.step);
    root.innerHTML = `
      <header class="pagehead s2b-head"><div><h1>Sing-to-Beat</h1><p>Sing first. Get a beat built around you.</p></div>
        <div class="pa"><button class="key sq" data-act="help" aria-label="How Sing-to-Beat works">${icon("info")}</button></div></header>
      <div class="s2b-badges"><span class="badge-dev">${icon(st.connected ? "cloud" : "sparkle")}${esc(st.label)}</span><span class="s2b-tiny">${st.connected ? "Cloud AI" : "Works offline, nothing is uploaded"}</span></div>
      <ol class="s2b-steps">${steps.map(([k, n], i) => `<li class="${i < at ? "done" : i === at ? "on" : ""}"><i>${i < at ? icon("check") : i + 1}</i>${n}</li>`).join("")}</ol>
      ${S2.error ? `<div class="callout s2b-err" role="alert">${icon("info")}<div>${esc(S2.error)}</div></div>` : ""}
      <div class="s2b-pane"></div>`;
    const pane = $(".s2b-pane", root);
    if (S2.step === "sing") drawSing(pane);
    else if (S2.step === "analyzing") drawAnalyzing(pane);
    else drawBeat(pane);
  }
  function drawSing(pane) {
    const has = S2.analysis && S2.take;
    pane.innerHTML = `
      <div class="s2b-card s2b-rec ${S2.recState}">
        <div class="s2b-live"><canvas></canvas><b class="s2b-count"></b></div>
        <div class="s2b-time num">0:00</div>
        <div class="s2b-recrow">
          <button class="s2b-mic" data-act="rec" aria-label="Start recording">${icon("mic")}</button>
        </div>
        <div class="s2b-recctl">
          <button class="key" data-act="pause">${icon("pause")}<span>Pause</span></button>
          <button class="key primary" data-act="stop">${icon("stop")}<span>Done</span></button>
        </div>
        <p class="s2b-tip"></p>
        <div class="chips s2b-opts"><button data-act="countin" class="${storage.pref("s2bCountIn", true) ? "on" : ""}" aria-pressed="${storage.pref("s2bCountIn", true)}">Count-in 3, 2, 1</button></div>
      </div>
      <div class="s2b-or"><span>or</span></div>
      <button class="key wide" data-act="import">${icon("upload")}Import a vocal recording</button>
      <p class="hint">A voice memo or any recording of just your voice works. MP3, M4A and WAV are fine.</p>
      ${has ? `<button class="key wide s2b-back" data-act="back">${icon("back")}Keep my last take and its beat</button>` : ""}
      <div class="s2b-how">
        <div>${icon("mic")}<b>Sing</b><span>A verse and a chorus is perfect. Nothing plays while you sing.</span></div>
        <div>${icon("wave")}<b>We listen</b><span>Your notes, tempo, key, and where the verse and chorus are.</span></div>
        <div>${icon("beat")}<b>Get a beat</b><span>Drums, bass, chords and more, written to follow you.</span></div>
      </div>`;
    paintRec();
  }
  function paintRec() {
    const card = $(".s2b-rec", root);
    if (!card) return;
    card.className = "s2b-card s2b-rec " + S2.recState;
    const tip = $(".s2b-tip", card), mic = $("[data-act=rec]", card), cnt = $(".s2b-count", card);
    const msgs = {
      idle: "Tap the mic and sing with nothing playing. Sing out, like you mean it!",
      opening: "Asking for the microphone...",
      count: "Get ready...",
      rec: "Recording. Sing your song, then tap Done.",
      paused: "Paused. Tap Pause again to keep going.",
      saving: "Saving your take..."
    };
    tip.textContent = msgs[S2.recState] || "";
    cnt.textContent = S2.recState === "count" ? S2.count : "";
    mic.setAttribute("aria-label", recording2() ? "Stop recording" : "Start recording");
    const pb = $("[data-act=pause]", card);
    if (pb) pb.querySelector("span").textContent = S2.recState === "paused" ? "Resume" : "Pause";
    $(".s2b-time", card).textContent = fmtTime(elapsed());
  }
  function loop() {
    if (!recording2() && S2.recState !== "saving") return;
    const card = $(".s2b-rec", root);
    if (card && S2.rec) {
      if (S2.recState === "rec") S2.levels.push(S2.rec.level());
      if (S2.levels.length > 600) S2.levels.shift();
      $(".s2b-time", card).textContent = fmtTime(elapsed());
      const cv = $(".s2b-live canvas", card), g = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const n = Math.floor(w / 4), lv = S2.levels.slice(-n);
      g.fillStyle = "#ff4338";
      lv.forEach((v, i) => {
        const bh = Math.max(2, Math.min(1, Math.sqrt(v) * 1.15) * (h - 8));
        g.fillRect(w - (lv.length - i) * 4, (h - bh) / 2, 2.5, bh);
      });
      if (elapsed() > MAX_SEC) {
        toast("That is 5 minutes, the longest take. Saving it now.");
        stopRec();
        return;
      }
    }
    requestAnimationFrame(loop);
  }
  function drawAnalyzing(pane) {
    pane.innerHTML = `<div class="s2b-card s2b-prog">
      <div class="s2b-orb">${icon("sparkle")}</div>
      <b class="s2b-stage"></b>
      <div class="prog on"><i></i></div>
      <p class="hint">This happens right here on your device. Long songs take a little longer.</p></div>`;
    paintProg();
  }
  function paintProg() {
    const box = $(".s2b-prog", root);
    if (!box) return;
    const [label, a, b] = STAGES[S2.prog.stage] || STAGES.notes;
    $(".s2b-stage", box).textContent = label + "...";
    $(".prog i", box).style.width = Math.round((a + (b - a) * S2.prog.f) * 100) + "%";
  }
  function drawBeat(pane) {
    const a = S2.analysis, arr = S2.arr, o = S2.opts;
    if (!a || !arr) {
      pane.innerHTML = "";
      return;
    }
    const keyName3 = `${KEY_NAMES[a.key.root]} ${a.key.mode}`;
    const parts = a.sections.map((s) => SEC[s.type][0]);
    const sure = (c) => c >= 0.5 ? "sure" : "best guess";
    const g = GENRES[arr.genre];
    const instOpts = (role, cur) => {
      const list = Object.entries(INSTRUMENTS).filter(([, v]) => role === "bass" ? v.cat === "Bass" : v.cat !== "Bass");
      return `<option value="off"${cur === "off" ? " selected" : ""}>Off</option>` + list.map(([k, v]) => `<option value="${k}"${k === cur ? " selected" : ""}>${esc(v.name)}</option>`).join("");
    };
    pane.innerHTML = `
      <div class="s2b-card s2b-heard">
        <div class="s2b-h"><b>What we heard</b><button class="link" data-act="resing">${icon("mic")}Sing again</button></div>
        <div class="s2b-viz"><div class="s2b-vizin"><canvas></canvas><i class="s2b-ph"></i></div></div>
        <div class="s2b-legend">${["verse", "chorus", "bridge"].filter((t) => a.sections.some((s) => s.type === t)).map((t) => `<span style="--c:${SEC[t][1]}"><i></i>${SEC[t][0]}</span>`).join("")}<em>Our best guess at the parts of your song</em></div>
        <div class="s2b-stats">
          <div><small>Key</small><b>${esc(keyName3)}</b><em>${sure(a.key.conf)}</em></div>
          <div><small>Tempo</small><b>${Math.round(a.bpm)} BPM</b><em>${sure(a.bpmConf)}</em></div>
          <div><small>Mood</small><b>${esc(MOODS[a.mood] || a.mood)}</b><em>from your singing</em></div>
          <div><small>Energy</small><b class="s2b-meter"><i style="width:${Math.round(a.energy * 100)}%"></i></b><em>${a.energy > 0.62 ? "high" : a.energy > 0.36 ? "medium" : "gentle"}</em></div>
          <div><small>Phrases</small><b>${a.phrases.length}</b><em>${a.notes.length} notes</em></div>
          <div><small>Parts</small><b class="s2b-parts">${esc(parts.slice(0, 6).join(", "))}${parts.length > 6 ? "..." : ""}</b><em>possible</em></div>
        </div>
      </div>

      <div class="s2b-actions">
        <button class="key primary s2b-listen" data-act="listen">${icon("play")}<span>Listen</span></button>
        <button class="key" data-act="regen">${icon("shuffle")}New idea</button>
      </div>
      <div class="seg s2b-hear" role="group" aria-label="What to hear">
        <button data-hear="both">Together</button><button data-hear="beat">Beat only</button><button data-hear="vocal">Vocal only</button>
      </div>
      <p class="s2b-keep">${icon("check")}<span>Your vocal is kept exactly as you sang it. It is lined up with the beat phrase by phrase.</span></p>
      ${S2.busy ? `<div class="callout">${icon("clock")}<div>${esc(S2.busy)}</div></div>` : ""}

      <div class="s2b-card">
        <div class="s2b-h"><b>Style</b></div>
        <div class="chips s2b-genres">${Object.entries(GENRES).map(([k, v]) => `<button data-genre="${k}" class="${k === arr.genre ? "on" : ""}">${esc(v.name)}</button>`).join("")}</div>
        <p class="hint">${esc(g.feel)} Always an original beat, never a copy of a real song.</p>
      </div>

      <div class="s2b-card">
        <div class="s2b-h"><b>Energy</b><span class="s2b-ev num">${Math.round(o.energy * 100)}</span></div>
        <div class="s2b-energy"><small>Calm</small><div class="s2b-sl"></div><small>Hype</small></div>
        <div class="s2b-h s2b-h2"><b>Feel</b><span class="s2b-sub">${arr.bpm} BPM${S2.stretch ? " (sped up)" : ""}</span></div>
        <div class="seg s2b-feel">${Object.entries(FEELS).map(([k, v]) => `<button data-feel="${k}" class="${k === arr.feel ? "on" : ""}">${v}</button>`).join("")}</div>
        <p class="hint">Half-time sounds slower and heavier, double-time faster and busier. Your singing stays the same speed.</p>
        ${dsp ? `<div class="s2b-tempo">
            <span>Change the speed</span>
            <button class="key sq" data-tempo="-1" aria-label="Slower">-</button><b class="num">${S2.target}</b><button class="key sq" data-tempo="1" aria-label="Faster">+</button>
            <button class="key" data-act="stretch" ${S2.target === arr.bpm || S2.busy ? "disabled" : ""}>Apply</button>
          </div>
          ${S2.stretch ? `<button class="link" data-act="unstretch">Back to the tempo I sang (${Math.round(S2.analysis.bpm)} BPM)</button>` : '<p class="hint">Speeds up or slows down your vocal without changing its pitch. A new copy is made; your original stays.</p>'}` : '<p class="hint">Changing the speed of the vocal itself needs the time-stretch tool, which is not in this version.</p>'}
      </div>

      <div class="s2b-card">
        <div class="s2b-h"><b>Instruments</b></div>
        <div class="s2b-roles">${ROLES.map((r) => `<label class="s2b-role"><span><b>${r.name}</b><small>${r.hint}</small></span>
          <select class="tsel" data-role="${r.id}" aria-label="${r.name} instrument">${instOpts(r.id, arr.instruments[r.id])}</select></label>`).join("")}</div>
      </div>

      <div class="s2b-card">
        <div class="s2b-h"><b>Chords</b><span class="s2b-sub">Tap a bar to change it</span></div>
        <div class="s2b-chords">${arr.chordNames.map((c, j) => `<button data-bar="${j}" class="${S2.opts.chords[j] !== void 0 ? "mine" : ""}" style="--c:${SEC[arr.types[j]][1]}"><small>${j + 1}</small><b>${esc(c)}</b></button>`).join("")}</div>
        <p class="hint">Chords are picked to fit the notes you sang in each bar. Key: ${esc(KEY_NAMES[arr.root])} ${arr.scale}.</p>
      </div>

      <div class="s2b-next">
        <button class="key" data-act="beatmaker">${icon("beat")}Edit in Beat Maker</button>
        <button class="key" data-act="studio">${icon("mic")}Open in Studio</button>
      </div>
      <p class="hint s2b-foot">New idea and style changes replace the parts Sing-to-Beat wrote. Tracks you added yourself stay.${arr.truncated ? " This take is very long, so the beat covers the first part of it." : ""}</p>`;
    const sl = $(".s2b-sl", pane);
    slider(sl, {
      get: () => S2.opts.energy,
      color: "#ff62b6",
      set: (v) => {
        S2.opts.energy = Math.round(v * 100) / 100;
        const ev = $(".s2b-ev", root);
        if (ev) ev.textContent = Math.round(v * 100);
        applySoon(400);
      },
      onEnd: () => applySoon(60)
    });
    sl.setAttribute("aria-label", "Energy");
    drawViz();
    paintBeat();
  }
  function paintBeat() {
    const pane = $(".s2b-pane", root);
    if (!pane || S2.step !== "beat") return;
    const lb = $(".s2b-listen", pane);
    if (lb) {
      const on = app.engine.playing;
      lb.innerHTML = `${icon(on ? "stop" : "play")}<span>${on ? "Stop" : "Listen"}</span>`;
      lb.classList.toggle("on", on);
    }
    const t = vocalTrack(), mode = !t ? "both" : t.solo ? "vocal" : t.mute ? "beat" : "both";
    $$("[data-hear]", pane).forEach((b) => b.classList.toggle("on", b.dataset.hear === mode));
    if (S2.arr) $$(".s2b-chords button", pane).forEach((b, j) => {
      b.querySelector("b").textContent = S2.arr.chordNames[j] || "";
      b.classList.toggle("mine", S2.opts.chords[j] !== void 0);
    });
    const tb = $(".s2b-tempo b", pane);
    if (tb) tb.textContent = S2.target;
    const ap = $("[data-act=stretch]", pane);
    if (ap && S2.arr) ap.disabled = S2.target === S2.arr.bpm || !!S2.busy;
  }
  function drawViz() {
    const wrap = $(".s2b-viz", root), a = S2.analysis;
    if (!wrap || !a) return;
    const inner = $(".s2b-vizin", wrap), cv = $("canvas", wrap);
    const W = Math.max(wrap.clientWidth || 320, Math.min(4e3, a.dur * 26)), H = 150, dpr = Math.min(2, window.devicePixelRatio || 1);
    inner.style.width = W + "px";
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    cv.style.width = W + "px";
    cv.style.height = H + "px";
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const X = (t) => t / a.dur * W, top = 8, bot = H - 26;
    const lo = Math.min(a.range[0], ...a.notes.map((n) => n[2])) - 2, hi = Math.max(a.range[1], ...a.notes.map((n) => n[2])) + 2;
    const Y = (m) => bot - (m - lo) / Math.max(6, hi - lo) * (bot - top);
    if (S2.peaks && S2.peaks.length) {
      g.fillStyle = "rgba(255,255,255,.09)";
      const n = S2.peaks.length, mid = (top + bot) / 2;
      for (let x = 0; x < W; x += 2) {
        const v = S2.peaks[Math.min(n - 1, Math.floor(x / W * n))];
        const h = Math.min(1, v * 1.4) * (bot - top) / 2;
        g.fillRect(x, mid - h, 1.5, h * 2);
      }
    }
    const barV = 4 * 60 / a.bpm;
    for (let t = a.downbeat, k = 0; t < a.dur; t += barV, k++) {
      g.fillStyle = "rgba(255,255,255,.08)";
      g.fillRect(Math.round(X(t)), top, 1, bot - top);
      for (let q = 1; q < 4; q++) {
        g.fillStyle = "rgba(255,255,255,.035)";
        g.fillRect(Math.round(X(t + q * barV / 4)), top, 1, bot - top);
      }
    }
    const typeOf = (i) => {
      const s = a.sections.find((s2) => {
        const ph = a.phrases;
        return i >= ph[s2.p0].n0 && i <= ph[s2.p1].n1;
      });
      return s ? s.type : "verse";
    };
    a.notes.forEach((n, i) => {
      g.fillStyle = SEC[typeOf(i)][1];
      const x = X(n[0]), w = Math.max(2, X(n[1]) - 1), y = Y(n[2]);
      g.globalAlpha = 0.45 + 0.06 * n[3];
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y - 3, w, 6, 3);
      else g.rect(x, y - 3, w, 6);
      g.fill();
    });
    g.globalAlpha = 1;
    if (S2.contour && S2.contour.m) {
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = 1.2;
      g.beginPath();
      let pen = false;
      S2.contour.m.forEach((m, k) => {
        const t = k * S2.contour.hop;
        if (!m) {
          pen = false;
          return;
        }
        const x = X(t), y = Y(m);
        if (pen) g.lineTo(x, y);
        else g.moveTo(x, y);
        pen = true;
      });
      g.stroke();
    }
    a.sections.forEach((s) => {
      const x = X(s.t), w = Math.max(4, X(s.d));
      g.fillStyle = SEC[s.type][1];
      g.globalAlpha = 0.22;
      g.fillRect(x, H - 20, w, 16);
      g.globalAlpha = 1;
      g.fillRect(x, H - 20, 2, 16);
      g.fillStyle = "#eef0f4";
      g.font = "600 11px Archivo, system-ui, sans-serif";
      g.fillText(SEC[s.type][0], x + 6, H - 8);
    });
  }
  let raf2 = 0;
  function tick2() {
    raf2 = 0;
    if (!S2.visible) return;
    const pos = app.engine.position(), arr = S2.arr;
    if (S2.step === "beat" && arr) {
      const bar2 = pos == null ? -1 : Math.floor(pos / arr.barSec + 1e-6);
      $$(".s2b-chords button", root).forEach((b, j) => b.classList.toggle("now", j === bar2));
      const ph = $(".s2b-ph", root), a = S2.analysis;
      if (ph && a) {
        let vt = null;
        if (pos != null) {
          for (const c of arr.clips) if (pos >= c.start && pos < c.start + c.dur) {
            vt = (c.offset + pos - c.start) / (S2.stretch ? S2.stretch.ratio : 1);
            break;
          }
        }
        ph.style.opacity = vt == null ? 0 : 1;
        if (vt != null) ph.style.transform = `translateX(${vt / a.dur * ph.parentNode.clientWidth}px)`;
      }
      if (bar2 >= 0 && bar2 !== tick2.last) {
        tick2.last = bar2;
        const cur = $(".s2b-chords button.now", root);
        if (cur) cur.parentNode.scrollTo({ left: cur.offsetLeft - cur.parentNode.clientWidth / 2 + cur.offsetWidth / 2, behavior: "smooth" });
      }
    }
    if (app.engine.playing) raf2 = requestAnimationFrame(tick2);
  }
  root.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    if (act === "rec") return recording2() ? stopRec() : startRec();
    if (act === "stop") return stopRec();
    if (act === "pause") return pauseRec();
    if (act === "countin") {
      const v = !storage.pref("s2bCountIn", true);
      storage.setPref("s2bCountIn", v);
      b.classList.toggle("on", v);
      b.setAttribute("aria-pressed", v);
      return;
    }
    if (act === "import") return file.click();
    if (act === "help") return app.openSheet("s2bhelp");
    if (act === "resing") {
      if (app.engine.playing) app.togglePlay();
      S2.step = "sing";
      S2.error = null;
      return draw();
    }
    if (act === "back") {
      S2.error = null;
      sync();
      return draw();
    }
    if (act === "listen") {
      if (app.engine.playing) return app.togglePlay();
      if (!app.p.songMode) app.commit((p) => {
        p.songMode = true;
      }, { silent: true });
      app.togglePlay();
      return;
    }
    if (act === "regen") {
      S2.opts.seed = newSeed();
      buzz();
      apply().then(() => {
        draw();
        toast("Fresh idea. Undo to go back.");
      });
      return;
    }
    if (act === "beatmaker") {
      if (app.engine.playing) app.togglePlay();
      return app.go("beat", "keys");
    }
    if (act === "studio") {
      if (app.engine.playing) app.togglePlay();
      return app.go("studio");
    }
    if (act === "stretch") return stretchTo(S2.target);
    if (act === "unstretch") return unstretch();
    if (b.dataset.genre) {
      if (b.dataset.genre === S2.opts.genre) return;
      S2.opts.genre = b.dataset.genre;
      S2.opts.instruments = {};
      apply().then(draw);
      return;
    }
    if (b.dataset.feel) {
      S2.opts.feel = b.dataset.feel;
      $$("[data-feel]", root).forEach((x) => x.classList.toggle("on", x === b));
      apply();
      return;
    }
    if (b.dataset.hear) {
      const m = b.dataset.hear;
      app.commit((p) => {
        const t = vocalTrack(p);
        if (t) {
          t.mute = m === "beat";
          t.solo = m === "vocal";
        }
      }, { mix: true, silent: true });
      return paintBeat();
    }
    if (b.dataset.bar !== void 0) return app.openSheet("s2bchord", { bar: +b.dataset.bar });
    if (b.dataset.tempo) {
      const base = Math.round(S2.analysis.bpm);
      S2.target = clamp2(S2.target + +b.dataset.tempo, Math.max(60, Math.round(base * 0.8)), Math.min(200, Math.round(base * 1.2)));
      return paintBeat();
    }
  });
  root.addEventListener("change", (e) => {
    const s = e.target.closest("select[data-role]");
    if (!s) return;
    S2.opts.instruments = { ...S2.arr.instruments, [s.dataset.role]: s.value };
    apply();
  });
  file.addEventListener("change", () => {
    const f = file.files[0];
    file.value = "";
    importFile(f);
  });
  window.addEventListener("resize", () => {
    if (S2.visible && S2.step === "beat") drawViz();
  });
  SHEETS.s2bchord = (b, { bar: bar2 }) => {
    const arr = S2.arr;
    if (!arr) return { title: "Chords" };
    const list = chordChoices(arr, bar2), cur = arr.chordsPerBar[bar2], mine = S2.opts.chords[bar2] !== void 0;
    const word = (f) => f >= 0.6 ? "Great fit" : f >= 0.3 ? "Good fit" : f >= 0 ? "Interesting" : "Bold choice";
    b.innerHTML = `<p class="hint" style="margin:0 0 12px">Bar ${bar2 + 1}, ${SEC[arr.types[bar2]][0].toLowerCase()}. The chords at the top fit the notes you sang here best.</p>
      <div class="s2b-chordlist">${list.map((c) => `<button data-deg="${c.deg}" class="${c.deg === cur ? "on" : ""}"><b>${esc(c.name)}</b><small>${word(c.fit)}</small>${c.deg === cur ? icon("check") : ""}</button>`).join("")}</div>
      ${mine ? `<button class="key wide" data-deg="auto" style="margin-top:12px">${icon("wand")}Let BiggieBeats choose</button>` : ""}`;
    b.onclick = async (e) => {
      const x = e.target.closest("[data-deg]");
      if (!x) return;
      if (x.dataset.deg === "auto") delete S2.opts.chords[bar2];
      else S2.opts.chords[bar2] = +x.dataset.deg;
      app.closeSheet();
      await apply();
      paintBeat();
    };
    return { title: "Pick a chord" };
  };
  SHEETS.s2bhelp = (b) => {
    const st = aiStatus();
    b.innerHTML = `<div class="s2b-help">
      <p><b>1. Sing.</b> Record yourself singing with nothing playing, or import a recording of just your voice.</p>
      <p><b>2. We listen.</b> BiggieBeats finds the notes you sang, your tempo and beat, the key, your pauses, and which parts sound like a verse or a chorus.</p>
      <p><b>3. Get a beat.</b> It writes drums, bass, chords and more that follow your singing: chords that fit your notes, bigger parts where you sing bigger. Pick a style, change the energy, swap instruments or chords, or tap New idea.</p>
      <div class="callout">${icon("info")}<div><b>${esc(st.label)}.</b> ${esc(st.detail)} ${st.howTo ? esc(st.howTo) : ""}</div></div>
      <p class="hint">The on-device composer follows music rules (it is not a trained AI model), and every beat it writes is original. It never copies a real song, recording or voice.</p></div>`;
    return { title: "How Sing-to-Beat works" };
  };
  return {
    show() {
      S2.visible = true;
      app.recHandlers.sing = () => recording2() ? stopRec() : startRec();
      if (S2.pid !== app.p.id || S2.rev !== (app.p.s2b ? app.p.s2b.rev || 0 : 0)) sync();
      draw();
    },
    hide() {
      S2.visible = false;
      if (recording2()) stopRec();
      if (raf2) cancelAnimationFrame(raf2);
      raf2 = 0;
    },
    update() {
      if (!S2.visible) return;
      if (S2.pid !== app.p.id || S2.rev !== (app.p.s2b ? app.p.s2b.rev || 0 : 0)) {
        sync();
        draw();
      } else paintBeat();
      if (app.engine.playing && !raf2) raf2 = requestAnimationFrame(tick2);
      if (!app.engine.playing) {
        $$(".s2b-chords button.now", root).forEach((b) => b.classList.remove("now"));
        const ph = $(".s2b-ph", root);
        if (ph) ph.style.opacity = 0;
      }
    }
  };
}

// app/js/audio/instruments.js
init_theory();
var isOffline = (ctx) => typeof ctx.startRendering === "function";
var velGain2 = (v) => Math.pow(Math.max(0.05, Math.min(1, v)), 1.5);
var MAX_VOICES = 40;
var TONE = {
  piano: { kind: "sample", gain: 1.15, rel: 0.32, center: 60 },
  epiano: { kind: "sample", gain: 1.15, rel: 0.38, center: 60 },
  vibes: { kind: "sample", gain: 1, rel: 0.9, center: 67 },
  marimba: { kind: "sample", gain: 1.1, rel: 0.4, ring: 1.4, center: 67 },
  kalimba: { kind: "sample", gain: 1.4, rel: 0.6, ring: 2, center: 67 },
  aguitar: { kind: "ks", gain: 1.4, rel: 0.09, strum: 0.014, center: 55 },
  eguitar: { kind: "ks", gain: 0.8, rel: 0.07, strum: 8e-3, insert: "amp", center: 55 },
  bass: { kind: "synth", gain: 0.68, center: 40, mono: true },
  sub: { kind: "synth", gain: 0.72, insert: "sub", center: 36, mono: true },
  synth: { kind: "synth", gain: 0.47, center: 67 },
  pluck: { kind: "synth", gain: 0.7, center: 64 },
  strings: { kind: "synth", gain: 0.52, center: 60 },
  organ: { kind: "synth", gain: 0.34, insert: "leslie", center: 60 },
  bells: { kind: "synth", gain: 0.5, center: 72 },
  pad: { kind: "synth", gain: 0.45, center: 60 }
};
var instInfo = (id2) => TONE[id2] || TONE.piano;
var zoneCache = /* @__PURE__ */ new Map();
var zoneJobs = /* @__PURE__ */ new Map();
function loadInstruments(ctx, ids) {
  const sr = ctx.sampleRate;
  return Promise.all([...new Set(ids)].map((id2) => {
    const def = INSTRUMENTS[id2];
    if (!def || !def.sample) return null;
    const key = id2 + ":" + sr;
    if (zoneCache.has(key)) return null;
    if (!zoneJobs.has(key)) {
      zoneJobs.set(key, loadInstrument(def.sample, sr).then((z) => {
        if (z && z.length) zoneCache.set(key, z);
        else zoneJobs.delete(key);
      }).catch(() => {
        zoneJobs.delete(key);
      }));
    }
    return zoneJobs.get(key);
  }));
}
var ksCache = /* @__PURE__ */ new Map();
function biquad(x, sr, type, f, q, db4) {
  const w = 2 * Math.PI * f / sr, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q), A = Math.pow(10, db4 / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === "peak") {
    b0 = 1 + al * A;
    b1 = -2 * cs;
    b2 = 1 - al * A;
    a0 = 1 + al / A;
    a1 = -2 * cs;
    a2 = 1 - al / A;
  } else if (type === "hp") {
    b0 = (1 + cs) / 2;
    b1 = -(1 + cs);
    b2 = (1 + cs) / 2;
    a0 = 1 + al;
    a1 = -2 * cs;
    a2 = 1 - al;
  } else {
    b0 = (1 - cs) / 2;
    b1 = 1 - cs;
    b2 = (1 - cs) / 2;
    a0 = 1 + al;
    a1 = -2 * cs;
    a2 = 1 - al;
  }
  b0 /= a0;
  b1 /= a0;
  b2 /= a0;
  a1 /= a0;
  a2 /= a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = y;
    x[i] = y;
  }
}
function ksBuffer(sr, midi, electric) {
  const key = (electric ? "e" : "a") + midi + ":" + sr;
  const hit2 = ksCache.get(key);
  if (hit2) return hit2;
  const f = midiToHz(midi);
  const sec = electric ? 2.6 : Math.max(1.1, Math.min(2.4, 2.4 - (midi - 40) * 0.03));
  const n = Math.floor(sr * sec), s = new Float32Array(n);
  const P2 = sr / f, N = Math.max(2, Math.floor(P2 - 0.5)), frac = P2 - 0.5 - N;
  const C = (1 - frac) / (1 + frac);
  const ex = new Float32Array(N);
  let lp = 0, mean = 0;
  const bright = electric ? 0.7 : 0.5;
  for (let i = 0; i < N; i++) {
    lp += bright * (Math.random() * 2 - 1 - lp);
    ex[i] = lp;
    mean += lp;
  }
  mean /= N;
  const pick = Math.max(1, Math.round(N * (electric ? 0.2 : 0.12)));
  for (let i = 0; i < N && i < n; i++) s[i] = ex[i] - mean - 0.85 * (i >= pick ? ex[i - pick] - mean : 0);
  const T60 = electric ? 4.5 : Math.max(1.4, 4.2 - (midi - 40) * 0.06);
  const loss = Math.pow(1e-3, 1 / (T60 * f));
  let apx = 0, apy = 0;
  for (let i = N; i < n; i++) {
    const x = loss * 0.5 * (s[i - N] + (i - N - 1 >= 0 ? s[i - N - 1] : 0));
    const y = C * x + apx - C * apy;
    apx = x;
    apy = y;
    s[i] = y;
  }
  if (electric) {
    biquad(s, sr, "lp", 5200, 0.7, 0);
  } else {
    biquad(s, sr, "hp", 70, 0.7, 0);
    biquad(s, sr, "peak", 115, 1.1, 5);
    biquad(s, sr, "peak", 2600, 0.9, 2.5);
    biquad(s, sr, "lp", 7500, 0.6, 0);
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(s[i]));
  const k = peak > 0 ? 0.8 / peak : 1, fade = Math.floor(sr * 0.08);
  for (let i = 0; i < n; i++) s[i] *= k * (i > n - fade ? (n - i) / fade : 1);
  const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr });
  b.copyToChannel(s, 0);
  if (ksCache.size > 72) ksCache.delete(ksCache.keys().next().value);
  ksCache.set(key, b);
  return b;
}
function warmNotes(ctx, inst, midis) {
  if (inst !== "aguitar" && inst !== "eguitar") return;
  for (const m of new Set(midis)) ksBuffer(ctx.sampleRate, m, inst === "eguitar");
}
function insertFor(ctx, inst, dest) {
  const kind = instInfo(inst).insert;
  if (!kind) return dest;
  const input = ctx.createGain();
  const t0 = isOffline(ctx) ? 0 : ctx.currentTime;
  if (kind === "amp") {
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 110;
    const pre = ctx.createGain();
    pre.gain.value = 2.2;
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(5);
    sh.oversample = "2x";
    const mid = ctx.createBiquadFilter();
    mid.type = "peaking";
    mid.frequency.value = 1400;
    mid.Q.value = 0.8;
    mid.gain.value = 3;
    const cab = ctx.createBiquadFilter();
    cab.type = "lowpass";
    cab.frequency.value = 4200;
    cab.Q.value = 0.9;
    const cab2 = ctx.createBiquadFilter();
    cab2.type = "lowpass";
    cab2.frequency.value = 6500;
    cab2.Q.value = 0.5;
    const out = ctx.createGain();
    out.gain.value = 0.36;
    [input, hp, pre, sh, mid, cab, cab2, out, dest].reduce((a, b) => (a.connect(b), b));
  } else if (kind === "sub") {
    const sh = ctx.createWaveShaper();
    sh.curve = driveCurve(2.4);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3800;
    lp.Q.value = 0.5;
    [input, sh, lp, dest].reduce((a, b) => (a.connect(b), b));
  } else if (kind === "leslie") {
    const dly = ctx.createDelay(0.02);
    dly.delayTime.value = 4e-3;
    const trem = ctx.createGain();
    trem.gain.value = 0.82;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.8;
    const ld = ctx.createGain();
    ld.gain.value = 7e-4;
    const lt = ctx.createGain();
    lt.gain.value = 0.16;
    lfo.connect(ld);
    ld.connect(dly.delayTime);
    lfo.connect(lt);
    lt.connect(trem.gain);
    const dry = ctx.createGain();
    dry.gain.value = 0.55;
    input.connect(dly);
    dly.connect(trem);
    trem.connect(dest);
    input.connect(dry);
    dry.connect(dest);
    lfo.start(t0);
  }
  return input;
}
var previewIns = /* @__PURE__ */ new WeakMap();
function previewDest(ctx, inst, dest) {
  let m = previewIns.get(dest);
  if (!m) previewIns.set(dest, m = /* @__PURE__ */ new Map());
  if (!m.has(inst)) m.set(inst, insertFor(ctx, inst, dest));
  return m.get(inst);
}
var organWaves = /* @__PURE__ */ new WeakMap();
function organWave(ctx) {
  if (!organWaves.has(ctx)) {
    const H = { 1: 0.7, 2: 1, 3: 0.65, 4: 0.5, 6: 0.28, 8: 0.32 };
    const real = new Float32Array(9), imag = new Float32Array(9);
    for (const k in H) imag[k] = H[k];
    organWaves.set(ctx, ctx.createPeriodicWave(real, imag));
  }
  return organWaves.get(ctx);
}
var active = /* @__PURE__ */ new WeakMap();
var monoLast = /* @__PURE__ */ new WeakMap();
function mkVoice(ctx, out, srcs, t, end) {
  const v = {
    end,
    stop(at) {
      at = Math.max(at, ctx.currentTime);
      const g = out.gain;
      if (at <= t) {
        g.cancelScheduledValues(0);
        g.setValueAtTime(0, at);
        srcs.forEach((s) => {
          try {
            s.stop(t + 0.01);
          } catch {
          }
        });
      } else {
        if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(at);
        else g.cancelScheduledValues(at);
        g.setTargetAtTime(0, at, 0.012);
        srcs.forEach((s) => {
          try {
            s.stop(at + 0.09);
          } catch {
          }
        });
      }
      v.end = Math.min(v.end, at + 0.09);
    }
  };
  return v;
}
function playNote(ctx, dest, inst, midi, time, dur, vel = 0.8) {
  const tone = instInfo(inst);
  const t = Math.max(time, isOffline(ctx) ? 0 : ctx.currentTime);
  dur = Math.max(0.03, dur);
  const amp = velGain2(vel) * tone.gain;
  if (tone.mono) {
    const prev = monoLast.get(dest);
    if (prev && prev.end > t) prev.stop(t);
  }
  let v;
  if (tone.kind === "sample") {
    const zones = zoneCache.get(inst + ":" + ctx.sampleRate);
    v = zones ? sampleNote(ctx, dest, zones, midi, t, dur, amp, tone) : softKeys(ctx, dest, midi, t, dur, amp * 0.8);
  } else if (tone.kind === "ks") v = pluckNote(ctx, dest, inst === "eguitar", midi, t, dur, amp, tone);
  else v = synthNote(ctx, dest, inst, midi, t, dur, amp, vel);
  if (tone.mono) monoLast.set(dest, v);
  if (!isOffline(ctx)) {
    let list = active.get(ctx);
    if (!list) active.set(ctx, list = []);
    const now2 = ctx.currentTime;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].end < now2) list.splice(i, 1);
    while (list.length >= MAX_VOICES) list.shift().stop(t);
    list.push(v);
  }
  return v;
}
function sampleNote(ctx, dest, zones, midi, t, dur, amp, tone) {
  const z = nearestZone(zones, midi);
  const rate = Math.pow(2, (midi - z.midi) / 12);
  const src = ctx.createBufferSource();
  src.buffer = z.buf;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  const natural = z.buf.duration / rate;
  const off = tone.ring ? Math.max(dur, Math.min(natural, tone.ring)) : dur;
  const end = Math.min(t + natural, t + off + tone.rel * 1.6);
  g.gain.setValueAtTime(amp, t);
  g.gain.setValueAtTime(amp, t + off);
  g.gain.setTargetAtTime(0, t + off, tone.rel / 4);
  src.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(end + 0.02);
  return mkVoice(ctx, g, [src], t, end);
}
function softKeys(ctx, dest, midi, t, dur, amp) {
  const f = midiToHz(midi), g = ctx.createGain(), end = t + dur + 0.5;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp * 0.6, t + 5e-3);
  g.gain.setTargetAtTime(amp * 0.25, t + 0.01, 0.3);
  g.gain.setTargetAtTime(0, t + dur, 0.1);
  const a = ctx.createOscillator();
  a.type = "triangle";
  a.frequency.value = f;
  const b = ctx.createOscillator();
  b.frequency.value = f * 2;
  const bg = ctx.createGain();
  bg.gain.value = 0.2;
  a.connect(g);
  b.connect(bg);
  bg.connect(g);
  g.connect(dest);
  a.start(t);
  b.start(t);
  a.stop(end);
  b.stop(end);
  return mkVoice(ctx, g, [a, b], t, end);
}
function pluckNote(ctx, dest, electric, midi, t, dur, amp, tone) {
  const buf = ksBuffer(ctx.sampleRate, midi, electric);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  const end = Math.min(t + buf.duration, t + dur + tone.rel * 4);
  g.gain.setValueAtTime(amp, t);
  g.gain.setValueAtTime(amp, t + dur);
  g.gain.setTargetAtTime(0, t + dur, tone.rel);
  src.connect(g);
  g.connect(dest);
  src.start(t);
  src.stop(end + 0.02);
  return mkVoice(ctx, g, [src], t, end);
}
function synthNote(ctx, dest, inst, midi, t, dur, amp, vel) {
  const f = midiToHz(midi);
  const out = ctx.createGain(), og = out.gain;
  out.connect(dest);
  const srcs = [];
  const osc = (type, freq, gain, to, detune = 0) => {
    const o = ctx.createOscillator();
    if (type === "organ") o.setPeriodicWave(organWave(ctx));
    else o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    const a = ctx.createGain();
    a.gain.value = gain;
    o.connect(a);
    a.connect(to || out);
    srcs.push(o);
    return o;
  };
  const filter = (type, freq, q) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = freq;
    b.Q.value = q;
    b.connect(out);
    return b;
  };
  const lfo = (rate, depth, targets, delay = 0) => {
    const l = ctx.createOscillator();
    l.frequency.value = rate;
    const d = ctx.createGain();
    d.gain.setValueAtTime(0, t);
    d.gain.linearRampToValueAtTime(depth, t + delay + 0.01);
    l.connect(d);
    targets.forEach((x) => d.connect(x.detune));
    srcs.push(l);
  };
  const off = t + dur;
  const env2 = (a, peak, d, sus, rel) => {
    og.setValueAtTime(0, t);
    og.linearRampToValueAtTime(peak, t + a);
    const r = Math.max(off, t + a);
    if (d && r > t + a + 1e-3) og.setTargetAtTime(peak * sus, t + a, d);
    og.setTargetAtTime(0, r, rel);
    return r;
  };
  let end;
  switch (inst) {
    case "bass": {
      const lp = filter("lowpass", 1600, 1.1);
      osc("triangle", f, 0.85, lp);
      osc("sine", f, 0.6, lp);
      osc("sawtooth", f, 0.16, lp);
      lp.frequency.setValueAtTime(900 + 1600 * vel, t);
      lp.frequency.setTargetAtTime(420, t + 0.01, 0.09);
      end = env2(4e-3, amp, 0.28, 0.55, 0.035) + 0.25;
      break;
    }
    case "sub": {
      const o = osc("sine", f, 1);
      osc("sine", f * 2, 0.12);
      o.frequency.setValueAtTime(f * 1.9, t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.035);
      end = env2(3e-3, amp, 0.9, 0.25, 0.05) + 0.3;
      break;
    }
    case "synth": {
      const lp = filter("lowpass", 2800, 2.2);
      const a = osc("sawtooth", f, 0.5, lp, -8), b = osc("sawtooth", f, 0.5, lp, 8);
      osc("square", f / 2, 0.22, lp);
      lp.frequency.setValueAtTime(5200, t);
      lp.frequency.setTargetAtTime(2400, t + 0.01, 0.12);
      lfo(5.4, 14, [a, b], 0.28);
      end = env2(0.012, amp, 0.2, 0.85, 0.07) + 0.45;
      break;
    }
    case "pluck": {
      const lp = filter("lowpass", 4e3, 3);
      osc("sawtooth", f, 0.5, lp, -6);
      osc("square", f, 0.3, lp, 6);
      osc("sine", f / 2, 0.3, lp);
      lp.frequency.setValueAtTime(2400 + 4200 * vel, t);
      lp.frequency.setTargetAtTime(380, t + 4e-3, 0.09);
      end = Math.min(env2(3e-3, amp, 0.24, 0, 0.05) + 0.3, t + 1.3);
      break;
    }
    case "strings": {
      const lp = filter("lowpass", 1900 + 1600 * vel, 0.4);
      const a = osc("sawtooth", f, 0.36, lp, -11), b = osc("sawtooth", f, 0.36, lp, 1), c = osc("sawtooth", f, 0.36, lp, 12);
      lfo(5.1, 7, [a, b, c], 0.15);
      end = env2(0.2, amp, 0, 1, 0.24) + 1.2;
      break;
    }
    case "organ": {
      osc("organ", f / 2, 1);
      end = env2(6e-3, amp, 0, 1, 0.025) + 0.18;
      break;
    }
    case "bells": {
      const c = osc("sine", f, 0.8);
      osc("sine", f * 2, 0.1);
      const m = ctx.createOscillator();
      m.frequency.value = f * 3.5;
      const mi = ctx.createGain();
      mi.gain.setValueAtTime(f * (1.6 + 1.6 * vel), t);
      mi.gain.exponentialRampToValueAtTime(f * 0.08, t + 1.4);
      m.connect(mi);
      mi.connect(c.frequency);
      srcs.push(m);
      og.setValueAtTime(0, t);
      og.linearRampToValueAtTime(amp, t + 2e-3);
      og.setTargetAtTime(0, t + 0.01, 0.75);
      og.setTargetAtTime(0, Math.max(off, t + 0.01) + 0.6, 0.2);
      end = Math.min(t + 3.2, Math.max(off, t + 0.01) + 1.6);
      break;
    }
    case "pad": {
      const lp = filter("lowpass", 1150, 0.7);
      const a = osc("sawtooth", f, 0.4, lp, -12), b = osc("sawtooth", f, 0.4, lp, 12);
      osc("triangle", f / 2, 0.45, lp);
      lfo(0.35, 6, [a, b]);
      end = env2(0.45, amp, 0, 1, 0.42) + 2;
      break;
    }
    default:
      return softKeys(ctx, dest, midi, t, dur, amp);
  }
  srcs.forEach((s) => {
    s.start(t);
    s.stop(end + 0.02);
  });
  return mkVoice(ctx, out, srcs, t, end);
}

// app/js/ui/keys.js
init_theory();

// app/js/audio/instlayer.js
var volGain2 = (v) => v * v * 1.3;
var inserts = /* @__PURE__ */ new WeakMap();
function trackInput(bus, t, p) {
  if (!bus.chans.has(t.id)) {
    const c = bus.chan(t.id, "music");
    const on = !t.mute && (!anySolo(p) || t.solo);
    c.vol.gain.value = on ? volGain2(t.vol) : 0;
    c.pan.pan.value = t.pan;
    c.send.gain.value = t.send * 0.9;
    c.dsend.gain.value = t.dly * 0.8;
  }
  let m = inserts.get(bus);
  if (!m) inserts.set(bus, m = /* @__PURE__ */ new Map());
  const key = t.id + ":" + t.inst;
  if (!m.has(key)) m.set(key, insertFor(bus.input.context, t.inst, bus.chans.get(t.id).in));
  return m.get(key);
}
var audible = (p, t, solo) => !t.mute && (!solo || t.solo) && t.notes.length > 0;
function createInstLayer() {
  let live = [], ctxRef = null;
  const layer = {
    kind: "inst",
    async prepare(ctx, p) {
      const tracks = p.inst || [];
      await loadInstruments(ctx, tracks.map((t) => t.inst));
      tracks.forEach((t) => warmNotes(ctx, t.inst, t.notes.map((n) => n.m)));
    },
    start(ctx) {
      ctxRef = ctx;
    },
    step(ctx, bus, abs, time, p) {
      ctxRef = ctx;
      const tracks = p.inst;
      if (!tracks || !tracks.length) return;
      const sd = stepDuration(p.bpm), solo = anySolo(p);
      for (const t of tracks) {
        if (!audible(p, t, solo)) continue;
        const len = t.bars * 16, pos = t.loop ? abs % len : abs;
        let hits2 = null;
        for (const n of t.notes) if (n.s === pos && (!t.loop || n.s < len)) (hits2 || (hits2 = [])).push(n);
        if (!hits2) continue;
        const dest = trackInput(bus, t, p), strum = instInfo(t.inst).strum || 0;
        if (strum && hits2.length > 1) hits2.sort((a, b) => a.m - b.m);
        hits2.forEach((n, k) => {
          const l = t.loop ? Math.min(n.l, len - n.s) : n.l;
          live.push(playNote(ctx, dest, t.inst, n.m, time + k * strum, l * sd - 4e-3, n.v));
        });
      }
      if (live.length > 48) {
        const now2 = ctx.currentTime;
        live = live.filter((v) => v.end > now2);
      }
    },
    stop() {
      if (ctxRef) {
        const now2 = ctxRef.currentTime;
        live.forEach((v) => {
          if (v.end > now2) v.stop(now2);
        });
      }
      live = [];
    },
    // Schedules every note of the song (looping tracks repeat) into an offline render.
    async render(oc, obus, p, { t0, sd, bars: bars2 }) {
      const tracks = p.inst || [];
      if (!tracks.length) return;
      await layer.prepare(oc, p);
      const total = bars2 * 16, solo = anySolo(p);
      for (const t of tracks) {
        if (!audible(p, t, solo)) continue;
        const dest = trackInput(obus, t, p), strum = instInfo(t.inst).strum || 0;
        const len = t.bars * 16, reps = t.loop ? Math.ceil(total / len) : 1;
        for (let r = 0; r < reps; r++) {
          const groups = /* @__PURE__ */ new Map();
          for (const n of t.notes) {
            if (t.loop && n.s >= len) continue;
            const s = (t.loop ? r * len : 0) + n.s;
            if (s >= total) continue;
            if (!groups.has(s)) groups.set(s, []);
            groups.get(s).push(n);
          }
          for (const [s, list] of groups) {
            if (strum && list.length > 1) list.sort((a, b) => a.m - b.m);
            const at = t0 + s * sd + stepOffset(s, p.bpm, p.swing);
            list.forEach((n, k) => {
              const l = t.loop ? Math.min(n.l, len - n.s) : n.l;
              playNote(oc, dest, t.inst, n.m, at + k * strum, l * sd - 4e-3, n.v);
            });
          }
        }
      }
    },
    // Plays one note on a track right now (piano roll taps, instrument previews).
    preview(ctx, bus, p, t, midi, vel = 0.85, dur = 0.45) {
      return playNote(ctx, trackInput(bus, t, p), t.inst, midi, ctx.currentTime + 5e-3, dur, vel);
    }
  };
  return layer;
}

// app/js/ui/keys.js
var LOW = 24;
var HIGH = 96;
var ROWS = HIGH - LOW + 1;
var KW = 46;
var RH = 26;
var ZOOMS2 = [{ sw: 11, rh: 18 }, { sw: 18, rh: 24 }, { sw: 26, rh: 30 }, { sw: 38, rh: 38 }];
var LENS = [[1, "1/16"], [2, "1/8"], [4, "1/4"], [8, "1/2"], [16, "Bar"]];
var CATS = ["Piano", "Keys", "Guitar", "Bass", "Synth", "Strings", "Pads", "Bells"];
var BLACK = [1, 3, 6, 8, 10];
var scaleOf3 = (s) => SCALES[s] || SCALES.minor;
var isMinor = (scale) => {
  const s = scaleOf3(scale);
  return s.includes(3) && !s.includes(4);
};
var fullScale = (scale) => scale === "minorPent" ? SCALES.minor : scale === "majorPent" ? SCALES.major : scaleOf3(scale);
var pc = (m) => (m % 12 + 12) % 12;
var FLATS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
var flatKey = (p) => [5, 10, 3, 8, 1, 6].includes(isMinor(p.scale) ? (p.root + 3) % 12 : p.root);
var spell = (p, k) => (flatKey(p) ? FLATS : NOTE_NAMES)[pc(k)];
var nameOf = (p, m) => spell(p, m) + (Math.floor(m / 12) - 1);
var keyName2 = (p) => `${spell(p, p.root)} ${SCALE_LABELS[p.scale] || ""}`.trim();
var INST_DESC = {
  piano: "Recorded grand piano",
  epiano: "Recorded electric piano",
  aguitar: "Plucked steel strings",
  eguitar: "Strings through a small amp",
  bass: "Round finger bass",
  sub: "Deep 808 that drops into the note",
  synth: "Bright lead with vibrato",
  pluck: "Short, bouncy synth",
  strings: "Warm string section",
  organ: "Drawbar organ with a spinning speaker",
  bells: "Glassy bells",
  pad: "Soft, slow swell",
  vibes: "Recorded vibraphone",
  marimba: "Recorded marimba",
  kalimba: "Recorded kalimba"
};
var PROGS = [
  { id: "anthem", name: "Big and bright", major: [0, 4, 5, 3], minor: [0, 5, 2, 6] },
  { id: "heart", name: "Heartfelt", major: [5, 3, 0, 4], minor: [0, 3, 5, 4] },
  { id: "lift", name: "Worship lift", major: [3, 0, 4, 5], minor: [5, 6, 0, 0] },
  { id: "hope", name: "Hopeful", major: [0, 5, 3, 4], minor: [0, 6, 5, 6] },
  { id: "smooth", name: "Smooth", major: [1, 4, 0, 5], minor: [3, 6, 2, 5] },
  { id: "two", name: "Simple two", major: [0, 3], minor: [0, 5] }
];
var progDegrees = (p, i) => {
  const pr = PROGS[i] || PROGS[0];
  return isMinor(p.scale) ? pr.minor : pr.major;
};
function chordPcs(p, deg) {
  const fs = fullScale(p.scale);
  return [0, 2, 4].map((k) => pc(p.root + fs[(deg + k) % fs.length]));
}
function chordName2(p, pcs) {
  const third = pc(pcs[1] - pcs[0]), fifth = pc(pcs[2] - pcs[0]);
  return spell(p, pcs[0]) + (fifth === 6 ? "dim" : third === 3 ? "m" : "");
}
var progLabel = (p, i) => progDegrees(p, i).map((d) => chordName2(p, chordPcs(p, d))).join("  ");
var nearest = (pcl, target, lo = 0, hi = 127) => {
  let best = null;
  for (let m = lo; m <= hi; m++) if (pc(m) === pcl && (best == null || Math.abs(m - target) < Math.abs(best - target))) best = m;
  return best == null ? target : best;
};
function voicing(pcs, prev, lo, hi, center) {
  const cands = [];
  for (let b = lo; b <= hi; b++) {
    const i = pcs.indexOf(pc(b));
    if (i < 0) continue;
    const v = [b];
    let c = b;
    for (let k = 1; k < pcs.length; k++) {
      const q = pcs[(i + k) % pcs.length];
      c += pc(q - c) || 12;
      v.push(c);
    }
    if (v[v.length - 1] <= hi) cands.push(v);
  }
  const cost = (v) => prev ? v.reduce((a, x, k) => a + Math.abs(x - prev[k]), 0) : Math.abs(v.reduce((a, x) => a + x, 0) / v.length - center);
  return cands.sort((a, b) => cost(a) - cost(b))[0] || pcs.map((q) => nearest(q, center));
}
var WANTS_BASS = ["piano", "epiano", "organ", "strings", "pad"];
function writeChords(p, { prog = 0, style = "long", bpc = 1, bars: bars2 = 4, inst = "piano" } = {}) {
  const degs = progDegrees(p, prog), center = instInfo(inst).center, span = bpc * 16, out = [];
  const guitar = inst === "aguitar" || inst === "eguitar", bassy = inst === "bass" || inst === "sub";
  let prev = null;
  for (let c = 0; c * span < bars2 * 16; c++) {
    const pcs = chordPcs(p, degs[c % degs.length]), s0 = c * span;
    if (bassy) {
      out.push({ s: s0, l: span, m: nearest(pcs[0], center, 28, 52), v: 0.85 });
      continue;
    }
    let v = voicing(pcs, prev, center - 6, center + 13, center + 3);
    prev = v;
    if (guitar) v = [nearest(pcs[0], 45, 40, 52), ...v];
    const low = WANTS_BASS.includes(inst) ? nearest(pcs[0], center - 17, center - 24, center - 10) : null;
    const add = (s, l, list, vel) => list.forEach((m) => out.push({ s, l, m, v: vel }));
    for (let b = 0; b < bpc; b++) {
      const sb = s0 + b * 16;
      if (style === "long") {
        if (b === 0) {
          add(sb, span, v, 0.75);
          if (low != null) add(sb, span, [low], 0.7);
        }
      } else if (style === "stabs") {
        [[0, 4, 0.85], [6, 4, 0.7], [12, 4, 0.75]].forEach(([s, l, vel]) => add(sb + s, l, v, vel));
        if (low != null) add(sb, 16, [low], 0.65);
      } else if (style === "strum") {
        [[0, 4, 0.85], [4, 2, 0.6], [6, 4, 0.75], [10, 2, 0.6], [12, 2, 0.75], [14, 2, 0.6]].forEach(([s, l, vel]) => add(sb + s, l, v, vel));
      } else {
        const tones = [...v.slice(-3), v[v.length - 3] + 12];
        for (let k = 0; k < 8; k++) add(sb + k * 2, 2, [tones[k % tones.length]], k % 2 ? 0.62 : 0.8);
        if (low != null) add(sb, 16, [low], 0.65);
      }
    }
  }
  return out;
}
var BASS_STYLES = {
  long: [[0, 16, 0, 0.9]],
  pulse: [0, 2, 4, 6, 8, 10, 12, 14].map((s) => [s, 2, 0, s % 4 ? 0.65 : 0.9]),
  bounce: [[0, 3, 0, 0.95], [3, 3, 0, 0.7], [6, 2, 12, 0.8], [8, 3, 0, 0.9], [11, 3, 0, 0.7], [14, 2, 7, 0.8]],
  808: [[0, 6, 0, 1], [7, 2, 0, 0.75], [10, 6, 0, 0.9]],
  walk: [[0, 4, 0, 0.9], [4, 4, "third", 0.75], [8, 4, "fifth", 0.8], [12, 4, "third", 0.7]]
};
function writeBass(p, { prog = 0, style = "bounce", bpc = 1, bars: bars2 = 4, inst = "bass" } = {}) {
  const degs = progDegrees(p, prog), span = bpc * 16, out = [];
  let prev = inst === "sub" ? 36 : 38;
  for (let c = 0; c * span < bars2 * 16; c++) {
    const pcs = chordPcs(p, degs[c % degs.length]);
    const root = nearest(pcs[0], prev, 28, 47);
    prev = root;
    for (let b = 0; b < bpc; b++) {
      const pat2 = style === "long" && b > 0 ? [] : BASS_STYLES[style] || BASS_STYLES.bounce;
      pat2.forEach(([s, l, iv, v]) => {
        const m = iv === "third" ? root + pc(pcs[1] - pcs[0]) : iv === "fifth" ? root + pc(pcs[2] - pcs[0]) : root + iv;
        out.push({ s: c * span + b * 16 + s, l: style === "long" ? span : l, m, v });
      });
    }
  }
  return out;
}
var RHYTHMS = {
  calm: [[[0, 4], [4, 4], [8, 6], [16, 4], [20, 4], [24, 8]], [[0, 6], [6, 2], [8, 8], [16, 6], [22, 2], [24, 8]]],
  bouncy: [
    [[0, 2], [2, 2], [4, 3], [7, 1], [8, 4], [14, 2], [16, 2], [18, 2], [20, 3], [23, 1], [24, 6]],
    [[0, 3], [3, 3], [6, 2], [8, 4], [12, 2], [14, 2], [16, 3], [19, 3], [22, 2], [24, 8]]
  ],
  busy: [
    [[0, 2], [2, 2], [4, 2], [6, 2], [8, 2], [10, 1], [11, 1], [12, 2], [14, 2], [16, 2], [18, 2], [20, 2], [22, 2], [24, 4], [28, 2], [30, 2]],
    [[0, 1], [1, 1], [2, 2], [4, 2], [6, 2], [8, 3], [11, 3], [14, 2], [16, 2], [18, 2], [20, 2], [22, 2], [24, 6], [30, 2]]
  ]
};
function writeMelody(p, { prog = 0, bpc = 1, bars: bars2 = 4, mood = "bouncy", inst = "synth", rng: rng2 = Math.random } = {}) {
  const sc = scaleOf3(p.scale), center = instInfo(inst).center, degs = progDegrees(p, prog);
  const tones = [];
  for (let m = center - 5; m <= center + 14; m++) if (sc.includes(pc(m - p.root))) tones.push(m);
  const pick = (a) => a[Math.floor(rng2() * a.length)];
  const rhythm = pick(RHYTHMS[mood] || RHYTHMS.bouncy);
  const chordAt = (s) => chordPcs(p, degs[Math.floor(s / (16 * bpc)) % degs.length]);
  const snap = (i2, s) => {
    const ch = chordAt(s);
    let best = i2;
    for (let d = 0; d < tones.length; d++) for (const j of [i2 - d, i2 + d]) if (j >= 0 && j < tones.length && ch.includes(pc(tones[j]))) return j;
    return best;
  };
  const motif = [];
  let i = snap(Math.floor(tones.length * 0.4), 0);
  rhythm.forEach(([s]) => {
    if (s % 8 !== 0) i = clamp2(i + pick([-2, -1, -1, 1, 1, 2, 0]), 0, tones.length - 1);
    motif.push(i);
  });
  const out = [];
  const blocks = Math.ceil(bars2 / 2);
  for (let k = 0; k < blocks; k++) {
    const last = k === blocks - 1 && blocks > 1;
    rhythm.forEach(([s, l], n) => {
      const at = k * 32 + s;
      if (at >= bars2 * 16) return;
      let j = motif[n];
      if ((k % 2 === 1 || last) && n >= rhythm.length - 2) j = clamp2(j + pick([-1, 1, 2]), 0, tones.length - 1);
      if (s % 8 === 0) j = snap(j, at);
      if (last && n === rhythm.length - 1) {
        const h = tones.findIndex((m) => pc(m) === pc(p.root) && m >= center - 2);
        if (h >= 0) j = h;
      }
      out.push({ s: at, l, m: tones[Math.max(0, j)], v: s % 4 === 0 ? 0.85 : 0.7 });
    });
  }
  return out;
}
var colorOf2 = (p, t) => INST_COLORS[Math.max(0, p.inst.indexOf(t)) % INST_COLORS.length];
var instName = (id2) => INSTRUMENTS[id2] ? INSTRUMENTS[id2].name : "Instrument";
function prepInst() {
  const e = app.engine;
  if (e.ctx && app.instLayer) app.instLayer.prepare(e.ctx, app.p).catch(() => {
  });
}
function previewInst(t, midi, vel = 0.85, dur = 0.45) {
  const ctx = app.engine.unlock();
  loadInstruments(ctx, [t.inst]);
  return app.instLayer.preview(ctx, app.engine.bus, app.p, t, midi, vel, dur);
}
var curTrack = () => {
  const list = app.p.inst || [];
  let t = list.find((x) => x.id === app.ui.instSel);
  if (!t && list.length) {
    t = list[0];
    app.ui.instSel = t.id;
  }
  return t || null;
};
function addTrack2(inst, opts = {}) {
  if ((app.p.inst || []).length >= 16) {
    toast("You have 16 instrument tracks. Delete one to add more.");
    return null;
  }
  const t = newInstTrack(inst, opts);
  app.commit((p) => {
    p.inst.push(t);
  }, { mix: true });
  app.ui.instSel = t.id;
  prepInst();
  app.render();
  return t;
}
function mountKeys(el2) {
  app.instLayer = app.engine.addLayer(createInstLayer());
  registerSheets();
  if (!app.ui.noteLen) app.ui.noteLen = 4;
  let zi = clamp2(storage.pref("rollZoom", window.innerWidth >= 900 ? 2 : 1), 0, ZOOMS2.length - 1);
  el2.innerHTML = `
    <div class="ktracks" role="tablist" aria-label="Instrument tracks"></div>
    <div class="ktools">
      <button class="key sq m" data-a="mute" aria-label="Mute track"><span class="mtxt">M</span></button>
      <button class="key sq s" data-a="solo" aria-label="Solo track"><span class="mtxt">S</span></button>
      <button class="key sq" data-a="track" aria-label="Track settings">${icon("sliders")}</button>
      <i class="ksep"></i>
      <button class="key" data-a="chords">${icon("chord")}Chords</button>
      <button class="key" data-a="bass">${icon("wave")}Bassline</button>
      <button class="key" data-a="melody">${icon("wand")}Melody idea</button>
      <i class="ksep"></i>
      <div class="seg klen" role="radiogroup" aria-label="Note length">${LENS.map(([v, l]) => `<button data-len="${v}" aria-label="Note length ${l}">${l}</button>`).join("")}</div>
      <button class="key sq" data-a="zout" aria-label="Zoom out"><span class="mtxt">-</span></button>
      <button class="key sq" data-a="zin" aria-label="Zoom in">${icon("plus")}</button>
      <button class="key kmetro" data-a="metro" aria-pressed="false">${icon("metro")}Click</button>
    </div>
    <div class="kbody">
      <div class="roll">
        <div class="rwrap">
          <div class="rcorner"></div>
          <div class="ruler" title="Tap a bar number to play from there"></div>
          <div class="kb" aria-hidden="true"></div>
          <div class="grid"><div class="rows"></div><div class="lines"></div><div class="ghosts"></div><div class="notes"></div><div class="rph"></div></div>
        </div>
      </div>
      <div class="kempty"></div>
    </div>
    <p class="khint"></p>`;
  const tracksEl = $(".ktracks", el2), roll = $(".roll", el2), wrap = $(".rwrap", el2), grid = $(".grid", el2);
  const rowsEl = $(".rows", el2), notesEl = $(".notes", el2), ghostsEl = $(".ghosts", el2), kb = $(".kb", el2), ruler = $(".ruler", el2), ph = $(".rph", el2);
  const emptyEl = $(".kempty", el2), hint = $(".khint", el2);
  let sig = "", lastSel = null, cols = 64;
  const Z = () => ZOOMS2[zi];
  const columns = (t) => {
    if (t.loop) return t.bars * 16;
    let end2 = 0;
    for (const n of t.notes) end2 = Math.max(end2, n.s + n.l);
    return Math.min(160, Math.max(8, songBars(app.p), Math.ceil(end2 / 16) + 4)) * 16;
  };
  function paintTracks() {
    const p = app.p, t = curTrack();
    tracksEl.innerHTML = p.inst.map((x) => `<button class="ktrk${t && x.id === t.id ? " on" : ""}${x.mute ? " muted" : ""}" data-id="${x.id}" role="tab" aria-selected="${t && x.id === t.id}" style="--c:${colorOf2(p, x)}">
        <i class="led on"></i><span><b>${esc(x.name)}</b><small>${x.solo ? "Solo, " : x.mute ? "Muted, " : ""}${x.notes.length} note${x.notes.length === 1 ? "" : "s"}</small></span></button>`).join("") + `<button class="ktrk add" data-a="add">${icon("plus")}<span><b>Add</b><small>instrument</small></span></button>`;
  }
  function paintGrid(t) {
    const p = app.p, z = Z(), color = colorOf2(p, t);
    cols = columns(t);
    const sc = scaleOf3(p.scale);
    const W = cols * z.sw, H = ROWS * z.rh;
    wrap.style.gridTemplateColumns = `${KW}px ${W}px`;
    wrap.style.gridTemplateRows = `${RH}px ${H}px`;
    wrap.style.setProperty("--sw", z.sw + "px");
    wrap.style.setProperty("--rh", z.rh + "px");
    wrap.style.setProperty("--c", color);
    let rows = "", keys2 = "";
    for (let m = HIGH; m >= LOW; m--) {
      const k = pc(m), inS = sc.includes(pc(m - p.root)), root = k === p.root, blk = BLACK.includes(k);
      rows += `<i class="${inS ? "in" : ""}${root ? " root" : ""}${k === 0 ? " c" : ""}"></i>`;
      const label = k === 0 || root ? nameOf(p, m) : inS && z.rh >= 24 ? spell(p, k) : "";
      keys2 += `<button class="${blk ? "blk" : "wht"}${inS ? " in" : ""}${root ? " root" : ""}" data-m="${m}" tabindex="-1">${label}</button>`;
    }
    rowsEl.innerHTML = rows;
    kb.innerHTML = keys2;
    let r = "";
    for (let b = 0; b < cols / 16; b++) r += `<button style="left:${b * 16 * z.sw}px;width:${16 * z.sw}px" data-bar="${b}" tabindex="-1">${b + 1}</button>`;
    ruler.innerHTML = r;
  }
  function paintNotes(t) {
    const p = app.p, z = Z();
    const lbl = z.sw * 2 >= 26;
    notesEl.innerHTML = t.notes.map((n, i) => n.s >= cols ? "" : `<div class="nt" data-i="${i}" style="left:${n.s * z.sw}px;top:${(HIGH - n.m) * z.rh}px;width:${Math.min(n.l, cols - n.s) * z.sw - 1}px;height:${z.rh - 1}px;--v:${n.v}">${lbl && n.l * z.sw >= 26 ? `<span>${nameOf(p, n.m)}</span>` : ""}<i class="rz"></i></div>`).join("");
    let g = "", count = 0;
    for (const o of p.inst) {
      if (o === t || o.mute) continue;
      const c = colorOf2(p, o), len = o.bars * 16;
      for (const n of o.notes) {
        if (count > 1500) break;
        const reps = o.loop ? Math.ceil(cols / len) : 1;
        for (let r = 0; r < reps && count <= 1500; r++) {
          if (o.loop && n.s >= len) break;
          const s = (o.loop ? r * len : 0) + n.s;
          if (s >= cols || n.m < LOW || n.m > HIGH) continue;
          g += `<i style="left:${s * z.sw}px;top:${(HIGH - n.m) * z.rh}px;width:${n.l * z.sw - 1}px;height:${z.rh - 1}px;--c:${c}"></i>`;
          count++;
        }
      }
    }
    ghostsEl.innerHTML = g;
  }
  function scrollToNotes(t) {
    const z = Z();
    const ms = t.notes.map((n) => n.m);
    const mid = ms.length ? (Math.min(...ms) + Math.max(...ms)) / 2 : instInfo(t.inst).center + 4;
    roll.scrollTop = Math.max(0, (HIGH - mid) * z.rh - (roll.clientHeight - RH) / 2);
    roll.scrollLeft = 0;
  }
  function paintEmpty() {
    const quick = ["piano", "aguitar", "bass", "strings", "synth", "pad"];
    emptyEl.innerHTML = `<div class="kcard">
      <h3>Add an instrument</h3>
      <p>Play piano, guitar, bass, strings and more in a piano roll. Drums stay in the Beat tab.</p>
      <div class="kquick">${quick.map((id2) => `<button data-quick="${id2}">${icon(id2 === "bass" ? "wave" : id2 === "aguitar" || id2 === "strings" ? "music" : "piano")}<b>${instName(id2)}</b></button>`).join("")}</div>
      <button class="key wide" data-a="all">${icon("grid")}See all instruments</button>
      <button class="key primary wide" data-a="starter" style="margin-top:8px">${icon("wand")}Quick start: chords and bass</button>
      <p class="hint" style="text-align:center">Written in your key, ${keyName2(app.p)}.</p>
    </div>`;
  }
  function update() {
    const p = app.p, t = curTrack();
    paintTracks();
    if (t && lastSel !== t.id) {
      const chip = $(".ktrk.on", tracksEl);
      if (chip) {
        const cr = chip.getBoundingClientRect(), tr = tracksEl.getBoundingClientRect();
        if (cr.left < tr.left) tracksEl.scrollLeft += cr.left - tr.left - 8;
        else if (cr.right > tr.right) tracksEl.scrollLeft += cr.right - tr.right + 8;
      }
    }
    el2.classList.toggle("none", !t);
    $(".kmetro", el2).classList.toggle("on", !!p.metronome);
    $(".kmetro", el2).setAttribute("aria-pressed", String(!!p.metronome));
    $$(".klen button", el2).forEach((b) => b.classList.toggle("on", +b.dataset.len === app.ui.noteLen));
    if (!t) {
      paintEmpty();
      hint.textContent = "";
      ph.style.display = "none";
      return;
    }
    $("[data-a=mute]", el2).classList.toggle("on", t.mute);
    $("[data-a=solo]", el2).classList.toggle("on", t.solo);
    const s = [t.id, t.inst, zi, columns(t), p.root, p.scale, colorOf2(p, t)].join("|");
    if (s !== sig) {
      paintGrid(t);
      sig = s;
    }
    paintNotes(t);
    if (lastSel !== t.id) {
      lastSel = t.id;
      requestAnimationFrame(() => scrollToNotes(t));
    }
    hint.textContent = t.notes.length < 3 ? "Tap the grid to add a note. Drag a note to move it, drag its right edge to stretch it, tap it to remove it." : t.loop ? `${instName(t.inst)}, loops every ${t.bars} bar${t.bars > 1 ? "s" : ""}. Tap a bar number to play from there.` : `${instName(t.inst)}, plays once through the song. Tap a bar number to play from there.`;
    if (!app.engine.playing) ph.style.display = "none";
  }
  app.engine.onStep((e) => {
    if (app.ui.section !== "beat" || app.ui.tab !== "keys") return;
    const t = curTrack();
    if (e.stopped || !t) {
      ph.style.display = "none";
      return;
    }
    const pos = t.loop ? e.abs % (t.bars * 16) : e.abs;
    if (pos >= cols) {
      ph.style.display = "none";
      return;
    }
    const x = pos * Z().sw;
    ph.style.display = "block";
    ph.style.transform = `translateX(${x}px)`;
    const view = roll.clientWidth - KW;
    if (!drag2 && (x < roll.scrollLeft || x > roll.scrollLeft + view - 20)) roll.scrollLeft = Math.max(0, x - view * 0.1);
  });
  el2.addEventListener("click", (e) => {
    const tk = e.target.closest(".ktrk[data-id]");
    if (tk) {
      if (app.ui.instSel === tk.dataset.id) return app.openSheet("insttrack", { id: tk.dataset.id });
      app.ui.instSel = tk.dataset.id;
      return app.render();
    }
    const q = e.target.closest("[data-quick]");
    if (q) {
      const t2 = addTrack2(q.dataset.quick);
      if (t2) previewInst(t2, instInfo(t2.inst).center, 0.85, 0.6);
      return;
    }
    const len = e.target.closest("[data-len]");
    if (len) {
      app.ui.noteLen = +len.dataset.len;
      return update();
    }
    const a = e.target.closest("[data-a]");
    if (!a) return;
    const t = curTrack();
    switch (a.dataset.a) {
      case "add":
      case "all":
        return app.openSheet("instpick", { mode: "add" });
      case "starter":
        return quickStart();
      case "mute":
      case "solo":
        if (t) app.commit(() => {
          t[a.dataset.a] = !t[a.dataset.a];
        }, { mix: true });
        return;
      case "track":
        if (t) app.openSheet("insttrack", { id: t.id });
        return;
      case "chords":
      case "bass":
      case "melody":
        return app.openSheet("kwrite", { kind: a.dataset.a });
      case "zin":
      case "zout": {
        const old = Z(), mid = (roll.scrollTop + (roll.clientHeight - RH) / 2) / old.rh, left = roll.scrollLeft / old.sw;
        zi = clamp2(zi + (a.dataset.a === "zin" ? 1 : -1), 0, ZOOMS2.length - 1);
        storage.setPref("rollZoom", zi);
        update();
        roll.scrollTop = mid * Z().rh - (roll.clientHeight - RH) / 2;
        roll.scrollLeft = left * Z().sw;
        return;
      }
      case "metro":
        app.commit((p) => {
          p.metronome = !p.metronome;
        }, { silent: true });
        update();
        return toast(app.p.metronome ? "Click on. It plays while the beat plays, and is never exported." : "Click off");
    }
  });
  function quickStart() {
    const p = app.p, bars2 = 4;
    const chords = newInstTrack("piano", { bars: bars2, notes: writeChords(p, { prog: 0, style: "long", bars: bars2, inst: "piano" }) });
    const bass = newInstTrack("bass", { bars: bars2, notes: writeBass(p, { prog: 0, style: "bounce", bars: bars2, inst: "bass" }) });
    app.commit((q) => {
      q.inst.push(chords, bass);
    }, { mix: true, label: "Quick start" });
    app.ui.instSel = chords.id;
    prepInst();
    app.render();
    if (!app.engine.playing) app.togglePlay();
    toast("Chords and bass added. Undo to go back.");
  }
  kb.addEventListener("pointerdown", (e) => {
    const k = e.target.closest("[data-m]");
    const t = curTrack();
    if (!k || !t) return;
    k.classList.add("down");
    setTimeout(() => k.classList.remove("down"), 220);
    previewInst(t, +k.dataset.m, 0.85, 0.5);
  });
  ruler.addEventListener("click", (e) => {
    const b = e.target.closest("[data-bar]");
    if (!b) return;
    const bar2 = +b.dataset.bar, eng = app.engine;
    if (eng.playing) eng.stop();
    app.ui.playPat = app.p.songMode && app.p.song.length ? app.p.song[bar2 % app.p.song.length] : app.ui.pattern;
    eng.play({ fromBar: bar2 });
    app.render();
  });
  let drag2 = null;
  const cellAt = (e) => {
    const r = grid.getBoundingClientRect(), z = Z();
    return { s: Math.floor((e.clientX - r.left) / z.sw), m: HIGH - Math.floor((e.clientY - r.top) / z.rh) };
  };
  grid.addEventListener("contextmenu", (e) => e.preventDefault());
  grid.addEventListener("pointerdown", (e) => {
    const t = curTrack();
    if (!t || drag2) return;
    const nEl = e.target.closest(".nt");
    if (nEl) {
      e.preventDefault();
      try {
        grid.setPointerCapture(e.pointerId);
      } catch {
      }
      const i = +nEl.dataset.i, n = t.notes[i], r = nEl.getBoundingClientRect();
      const edge = Math.max(10, Math.min(18, r.width * 0.4));
      drag2 = { kind: "note", id: e.pointerId, i, el: nEl, n0: { ...n }, x0: e.clientX, y0: e.clientY, mode: e.clientX > r.right - edge ? "size" : "move", moved: false, s: n.s, m: n.m, l: n.l };
      nEl.classList.add("act");
      return;
    }
    const c = cellAt(e);
    if (e.pointerType === "mouse") {
      const n = addNote(t, c);
      if (n) {
        try {
          grid.setPointerCapture(e.pointerId);
        } catch {
        }
        const i = t.notes.indexOf(n);
        drag2 = { kind: "note", id: e.pointerId, i, el: $(`.nt[data-i="${i}"]`, notesEl), n0: { ...n }, x0: e.clientX, y0: e.clientY, mode: "size", moved: true, fresh: true, s: n.s, m: n.m, l: n.l };
      }
      return;
    }
    drag2 = { kind: "tap", id: e.pointerId, x0: e.clientX, y0: e.clientY, sl: roll.scrollLeft, st: roll.scrollTop, c, t0: performance.now() };
  });
  grid.addEventListener("pointermove", (e) => {
    if (!drag2 || drag2.id !== e.pointerId || drag2.kind !== "note") return;
    const t = curTrack(), z = Z();
    const dx = e.clientX - drag2.x0, dy = e.clientY - drag2.y0;
    if (!drag2.moved && Math.hypot(dx, dy) < 7) return;
    drag2.moved = true;
    const n0 = drag2.n0, max = cols;
    if (drag2.mode === "move") {
      const s = clamp2(n0.s + Math.round(dx / z.sw), 0, max - (t.loop ? n0.l : 1));
      const m = clamp2(n0.m - Math.round(dy / z.rh), LOW, HIGH);
      if (m !== drag2.m) previewInst(t, m, n0.v, 0.25);
      drag2.s = s;
      drag2.m = m;
      if (drag2.el) {
        drag2.el.style.left = s * z.sw + "px";
        drag2.el.style.top = (HIGH - m) * z.rh + "px";
        const sp = $("span", drag2.el);
        if (sp) sp.textContent = nameOf(app.p, m);
      }
    } else {
      const l = clamp2(n0.l + Math.round(dx / z.sw), 1, Math.max(1, (t.loop ? max : 160 * 16) - n0.s));
      drag2.l = l;
      if (drag2.el) drag2.el.style.width = l * z.sw - 1 + "px";
    }
  });
  const end = (e) => {
    if (!drag2 || drag2.id !== e.pointerId) return;
    const d = drag2, t = curTrack();
    drag2 = null;
    if (!t) return;
    if (e.type === "pointercancel") {
      if (d.kind === "note") update();
      return;
    }
    if (d.kind === "tap") {
      const moved = Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 9 || Math.abs(roll.scrollLeft - d.sl) > 2 || Math.abs(roll.scrollTop - d.st) > 2;
      if (!moved && performance.now() - d.t0 < 700) addNote(t, d.c);
      return;
    }
    const i = d.i < t.notes.length ? d.i : -1;
    if (i < 0) return update();
    if (!d.moved) {
      app.commit(() => {
        t.notes.splice(i, 1);
      });
      buzz();
      return;
    }
    const { s, m, l } = d;
    if (d.fresh && l === d.n0.l) return update();
    if (s === d.n0.s && m === d.n0.m && l === d.n0.l) return update();
    app.ui.noteLen = d.mode === "size" ? l : app.ui.noteLen;
    app.commit(() => {
      Object.assign(t.notes[i], { s, m, l });
    }, d.fresh ? { key: "draw" } : {});
  };
  grid.addEventListener("pointerup", end);
  grid.addEventListener("pointercancel", end);
  function addNote(t, { s, m }) {
    if (s < 0 || m < LOW || m > HIGH || s >= cols) return null;
    if (t.notes.length >= MAX_NOTES) {
      toast("This track is full. Delete some notes first.");
      return null;
    }
    const snap = Math.min(app.ui.noteLen, 4);
    s = Math.floor(s / snap) * snap;
    let l = app.ui.noteLen;
    if (t.loop) l = Math.min(l, cols - s);
    if (t.notes.some((n2) => n2.s === s && n2.m === m)) return null;
    const n = { s, l, m, v: 0.85 };
    app.commit(() => {
      t.notes.push(n);
    }, { key: "draw" });
    previewInst(t, m, 0.85, Math.min(0.6, l * 0.08 + 0.15));
    buzz();
    return n;
  }
  return {
    update,
    show() {
      sig = "";
      lastSel = null;
    }
  };
}
function registerSheets() {
  SHEETS.instpick = (b, { mode = "add", id: id2 } = {}) => {
    const t = id2 ? app.p.inst.find((x) => x.id === id2) : null;
    const preview = (inst) => {
      const ctx = app.engine.unlock();
      const fake = { id: "__preview", inst, vol: 0.8, pan: 0, mute: false, solo: false, send: 0.18, dly: 0, notes: [] };
      loadInstruments(ctx, [inst]).then(() => {
        const c = instInfo(inst).center - 5 + ((app.p.root - (instInfo(inst).center - 5)) % 12 + 12) % 12;
        const third = isMinor(app.p.scale) ? 3 : 4;
        [0, third, 7, 12].forEach((iv, k) => setTimeout(() => app.instLayer.preview(ctx, app.engine.bus, app.p, fake, c + iv, 0.8, inst === "pad" || inst === "strings" ? 0.9 : 0.4), k * 170));
      });
    };
    b.innerHTML = `<p class="hint" style="margin-top:0">Tap the play button to hear an instrument, then tap its name to ${mode === "add" ? "add it" : "switch to it"}.</p>` + CATS.map((cat) => {
      const ids = Object.keys(INSTRUMENTS).filter((k) => INSTRUMENTS[k].cat === cat);
      if (!ids.length) return "";
      return `<div class="fl ipcat">${cat}</div><div class="blist">${ids.map((k) => `<div class="srow ipick${t && t.inst === k ? " on" : ""}" style="--c:#fff">
          <button class="pv" data-pv="${k}" aria-label="Hear ${INSTRUMENTS[k].name}">${icon("play")}</button>
          <button class="bt" data-pick="${k}">${INSTRUMENTS[k].name}<small>${INST_DESC[k] || ""}</small></button></div>`).join("")}</div>`;
    }).join("");
    b.onclick = (e) => {
      const pv = e.target.closest("[data-pv]");
      if (pv) return preview(pv.dataset.pv);
      const pk = e.target.closest("[data-pick]");
      if (!pk) return;
      const inst = pk.dataset.pick;
      if (mode === "add") {
        const n = addTrack2(inst);
        app.closeSheet();
        if (n) toast(`${instName(inst)} added`);
        return;
      }
      if (t) {
        app.commit(() => {
          if (t.name === instName(t.inst)) t.name = instName(inst);
          t.inst = inst;
        }, { mix: true });
        prepInst();
        app.closeSheet();
        toast(`Now playing ${instName(inst)}`);
      }
    };
    return { title: mode === "add" ? "Add an instrument" : "Change instrument" };
  };
  SHEETS.insttrack = (b, { id: id2 }) => {
    const get2 = () => app.p.inst.find((x) => x.id === id2);
    let askDel = false;
    const draw = () => {
      const t = get2();
      if (!t) {
        app.closeSheet();
        return;
      }
      const color = colorOf2(app.p, t);
      b.style.setProperty("--c", color);
      b.innerHTML = `
        <div class="field"><div class="fl">Name</div><input class="tinput" maxlength="32" value="${esc(t.name)}" aria-label="Track name"></div>
        <div class="srow on"><span class="bt">${instName(t.inst)}</span><button class="key" data-a="inst">Change</button></div>
        <div class="field"><div class="fl">Playback</div><div class="seg" data-loop><button data-v="1" class="${t.loop ? "on" : ""}">Loop</button><button data-v="0" class="${t.loop ? "" : "on"}">Play once</button></div></div>
        ${t.loop ? `<div class="field"><div class="fl">Loop length</div><div class="chips" data-bars>${[1, 2, 4, 8, 16].map((n) => `<button data-v="${n}" class="${t.bars === n ? "on" : ""}">${n} bar${n > 1 ? "s" : ""}</button>`).join("")}</div>
          ${t.notes.some((n) => n.s >= t.bars * 16) ? `<p class="hint">Some notes sit past bar ${t.bars}. They are kept, but only play with a longer loop.</p>` : ""}</div>` : '<p class="hint">Plays from the start of the song, one time through. Great for parts that change, like a verse and chorus.</p>'}
        <div class="field"><div class="fl">Volume</div><div class="ivol"></div></div>
        <div class="knobs4"><div data-k="pan"></div><div data-k="send"></div><div data-k="dly"></div><div></div></div>
        <div class="divider"></div>
        <div class="row3"><button class="key" data-a="dup">${icon("copy")}Copy</button><button class="key" data-a="clear">Clear notes</button><button class="key danger" data-a="del">${icon("trash")}Delete</button></div>
        ${askDel ? `<p class="hint">Delete "${esc(t.name)}" and its ${t.notes.length} notes? You can undo this.</p><div class="row2" style="margin-top:8px"><button class="key danger" data-a="delyes">${icon("trash")}Delete</button><button class="key" data-a="delno">Keep it</button></div>` : ""}`;
      const inp = $("input", b);
      const rename = () => {
        const v = inp.value.trim();
        if (v && v !== get2().name) app.commit(() => {
          get2().name = v.slice(0, 32);
        }, { silent: true });
      };
      inp.addEventListener("change", rename);
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          rename();
          inp.blur();
        }
      });
      slider($(".ivol", b), { color, get: () => get2().vol, set: (v) => app.commit(() => {
        get2().vol = v;
      }, { key: "ivol" + id2, mix: true, silent: true }) });
      const K2 = {
        pan: ["Pan", () => (get2().pan + 1) / 2, (v) => {
          get2().pan = Math.abs(v - 0.5) < 0.02 ? 0 : v * 2 - 1;
        }, (v) => {
          const x = Math.round((v * 2 - 1) * 50);
          return x === 0 ? "C" : x < 0 ? "L" + -x : "R" + x;
        }, 0.5],
        send: ["Reverb", () => get2().send, (v) => {
          get2().send = v;
        }, void 0, null],
        dly: ["Delay", () => get2().dly, (v) => {
          get2().dly = v;
        }, void 0, null]
      };
      Object.entries(K2).forEach(([k, [label, g, s, fmt2, reset]]) => knob($(`[data-k=${k}]`, b), {
        label,
        get: g,
        fmt: fmt2,
        reset,
        color,
        set: (v) => app.commit(() => s(v), { key: "ik" + k + id2, mix: true, silent: true })
      }));
    };
    b.onclick = (e) => {
      const t = get2();
      if (!t) return;
      const lp = e.target.closest("[data-loop] button");
      if (lp) {
        app.commit(() => {
          t.loop = lp.dataset.v === "1";
        });
        return draw();
      }
      const br = e.target.closest("[data-bars] button");
      if (br) {
        app.commit(() => {
          t.bars = +br.dataset.v;
        });
        return draw();
      }
      const a = e.target.closest("[data-a]");
      if (!a) return;
      switch (a.dataset.a) {
        case "inst":
          return app.openSheet("instpick", { mode: "change", id: id2 });
        case "dup": {
          if (app.p.inst.length >= 16) return toast("You have 16 instrument tracks. Delete one to add more.");
          const c = newInstTrack(t.inst, { ...JSON.parse(JSON.stringify(t)), id: void 0, name: (t.name + " copy").slice(0, 32), solo: false });
          app.commit((p) => {
            p.inst.splice(p.inst.indexOf(t) + 1, 0, c);
          }, { mix: true });
          app.ui.instSel = c.id;
          app.closeSheet();
          return toast("Track copied");
        }
        case "clear":
          if (t.notes.length) {
            app.commit(() => {
              t.notes = [];
            });
            toast("Notes cleared. Undo to bring them back.");
          }
          return;
        case "del":
          askDel = true;
          return draw();
        case "delno":
          askDel = false;
          return draw();
        case "delyes":
          app.commit((p) => {
            p.inst = p.inst.filter((x) => x.id !== id2);
          }, { mix: true });
          app.ui.instSel = null;
          app.closeSheet();
          return toast("Track deleted. Undo to bring it back.");
      }
    };
    draw();
    return { title: "Instrument track" };
  };
  SHEETS.kwrite = (b, { kind }) => {
    const p = app.p;
    let t = curTrack();
    const st = app.ui.kw || (app.ui.kw = { prog: 0, bpc: 1, chordStyle: "long", bassStyle: "bounce", mood: "bouncy" });
    const INST = { chords: ["piano", "epiano", "aguitar", "strings", "organ", "pad"], bass: ["bass", "sub"], melody: ["synth", "bells", "pluck", "piano", "kalimba", "eguitar"] }[kind];
    let target = t && t.notes.length === 0 ? "this" : "new";
    let inst = INST.includes(t && target === "this" ? t.inst : "") ? t.inst : INST[0];
    const draw = () => {
      const styles = kind === "chords" ? [["long", "Long chords"], ["stabs", "Stabs"], ["arp", "Arpeggio"], ["strum", "Strum"]] : kind === "bass" ? [["long", "Long notes"], ["pulse", "Pulse"], ["bounce", "Bounce"], ["808", "808 groove"], ["walk", "Walk"]] : [["calm", "Calm"], ["bouncy", "Bouncy"], ["busy", "Busy"]];
      const sKey = kind === "chords" ? "chordStyle" : kind === "bass" ? "bassStyle" : "mood";
      b.innerHTML = `
        <p class="hint" style="margin-top:0">Everything is in your key: <b>${keyName2(p)}</b>. Change the key from the tempo display.</p>
        <div class="field"><div class="fl">Chords to follow</div><div class="blist kprogs">${PROGS.map((pr, i) => `<button class="srow${st.prog === i ? " on" : ""}" style="--c:#fff" data-prog="${i}"><span class="bt">${pr.name}</span><small class="num">${progLabel(p, i)}</small></button>`).join("")}</div></div>
        <div class="field"><div class="fl">Each chord lasts</div><div class="seg" data-bpc><button data-v="1" class="${st.bpc === 1 ? "on" : ""}">1 bar</button><button data-v="2" class="${st.bpc === 2 ? "on" : ""}">2 bars</button></div></div>
        <div class="field"><div class="fl">${kind === "melody" ? "Mood" : "Rhythm"}</div><div class="chips" data-style>${styles.map(([v, l]) => `<button data-v="${v}" class="${st[sKey] === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
        <div class="field"><div class="fl">Put it on</div><div class="seg" data-target><button data-v="new" class="${target === "new" ? "on" : ""}">A new track</button><button data-v="this" class="${target === "this" ? "on" : ""}" ${t ? "" : "disabled"}>${t ? esc(t.name) : "No track yet"}</button></div></div>
        ${target === "new" ? `<div class="field"><div class="fl">Instrument</div><div class="chips" data-inst>${INST.map((k) => `<button data-v="${k}" class="${inst === k ? "on" : ""}">${instName(k)}</button>`).join("")}</div></div>` : `<p class="hint">This replaces the notes on ${esc(t.name)}. You can undo it.</p>`}
        <button class="key primary wide" data-a="go" style="margin-top:8px">${icon(kind === "melody" ? "wand" : "check")}${kind === "chords" ? "Write chords" : kind === "bass" ? "Write bassline" : "Write a melody"}</button>
        ${kind === "melody" ? '<p class="hint">Tap again for a different idea.</p>' : ""}`;
      b.onclick = onClick;
      b._sKey = sKey;
    };
    const onClick = (e) => {
      const pr = e.target.closest("[data-prog]");
      if (pr) {
        st.prog = +pr.dataset.prog;
        return draw();
      }
      const bp = e.target.closest("[data-bpc] button");
      if (bp) {
        st.bpc = +bp.dataset.v;
        return draw();
      }
      const sy = e.target.closest("[data-style] button");
      if (sy) {
        st[b._sKey] = sy.dataset.v;
        return draw();
      }
      const tg = e.target.closest("[data-target] button");
      if (tg && !tg.disabled) {
        target = tg.dataset.v;
        return draw();
      }
      const ins = e.target.closest("[data-inst] button");
      if (ins) {
        inst = ins.dataset.v;
        return draw();
      }
      if (e.target.closest("[data-a=go]")) write();
    };
    const write = () => {
      const prog = st.prog, bpc = st.bpc, need = Math.min(16, progDegrees(p, prog).length * bpc);
      const into = target === "this" && t ? t : null;
      const useInst = into ? into.inst : inst;
      let bars2 = need;
      if (into && into.loop) bars2 = Math.max(need, into.bars);
      if (into && !into.loop) bars2 = Math.min(160, Math.max(need, Math.ceil(Math.max(8, songBars(p)) / need) * need));
      const opts = { prog, bpc, bars: bars2, inst: useInst };
      const notes = kind === "chords" ? writeChords(p, { ...opts, style: st.chordStyle }) : kind === "bass" ? writeBass(p, { ...opts, style: st.bassStyle }) : writeMelody(p, { ...opts, mood: st.mood });
      if (into) {
        app.commit(() => {
          into.notes = notes.slice(0, MAX_NOTES);
          if (into.loop) into.bars = [1, 2, 4, 8, 16].find((n) => n >= bars2) || 16;
        }, { label: kind });
      } else {
        const label = kind === "chords" ? "Chords" : kind === "bass" ? "Bass" : "Melody";
        const nt = addTrack2(useInst, { bars: [1, 2, 4, 8, 16].find((n) => n >= bars2) || 16, notes, name: `${label} (${instName(useInst)})`.slice(0, 32) });
        if (!nt) return;
        if (kind === "melody") {
          target = "this";
          t = nt;
        }
      }
      prepInst();
      if (!app.engine.playing) app.togglePlay();
      if (kind === "melody") {
        toast("New melody idea. Tap again for another.");
        draw();
      } else {
        app.closeSheet();
        toast(`${kind === "chords" ? "Chords" : "Bassline"} added. Undo to go back.`);
      }
    };
    draw();
    return { title: kind === "chords" ? "Chords" : kind === "bass" ? "Bassline" : "Melody idea" };
  };
}

// app/js/ui/sounds.js
var CATEGORIES = [
  ["all", "All"],
  ["inst", "Instruments"],
  ["drums", "Drum sounds"],
  ["bass", "Bass"],
  ["guitar", "Guitar"],
  ["piano", "Piano and keys"],
  ["synth", "Synth"],
  ["loops", "Loops"],
  ["vocals", "Vocal samples"],
  ["fx", "Sound effects"],
  ["mine", "Your imports"]
];
var SECTION_ORDER = [["inst", "Instruments"], ["loops", "Loops"], ["drums", "Drum sounds"], ["fx", "Sound effects"], ["vocals", "Vocal samples"], ["mine", "Your imports"]];
var CAT_TAG = { Piano: "piano", Keys: "piano", Guitar: "guitar", Bass: "bass", Synth: "synth", Pads: "synth" };
var DRUM_IDS2 = TRACKS.slice(0, 6).map((t) => t.id);
var DRUM_LOOPS = [
  { id: "pop", name: "Pop drive", kit: "studio", rows: { kick: "X.......X.x.....", snare: "....X.......X...", hat: "x.x.x.x.x.x.x.x." } },
  { id: "worship", name: "Worship build", kit: "studio", rows: { kick: "X...X...X...X...", snare: "....o.......X...", hat: ".x.x.x.x.x.x.x.x", perc: "x...x...x...x..." } },
  { id: "trap", name: "Trap bounce", kit: "trap", rows: { kick: "X......x..x.....", snare: "........X.......", clap: "........o.......", hat: "x.x.x.x.x.x2x.x3" } },
  { id: "boombap", name: "Boom bap", kit: "boombap", rows: { kick: "X.....x.X.x.....", snare: "....X.......X...", hat: "X.x.X.x.X.x.X...", ohat: "..............x." } },
  { id: "lofi", name: "Lo-fi lazy", kit: "lofi", rows: { kick: "X......x..X.....", snare: "....X.......X...", hat: "x.o.x.o.x.o.x.ox" } },
  { id: "house", name: "Four on the floor", kit: "house", rows: { kick: "X...X...X...X...", clap: "....X.......X...", hat: ".o.o.o.o.o.o.o.o", ohat: "..x...x...x...x." } },
  { id: "afro", name: "Island groove", kit: "organic", rows: { kick: "X..x....X..x....", snare: "....x..x....x...", hat: "xxx.xxx.xxx.xxx.", perc: "..x..x....x..x.." } },
  { id: "drill", name: "Drill skip", kit: "drill", rows: { kick: "X.........x.....", snare: "........X.....o.", hat: "x..x..x.x..x..x.", perc: "...o.......o...." } }
];
var DRUM_STEP = { x: { v: 0.8 }, X: { v: 1 }, o: { v: 0.5 }, 2: { v: 0.7, r: 2 }, 3: { v: 0.7, r: 3 } };
var drumRow = (s = "") => [...s.padEnd(16, ".")].slice(0, 16).map((c) => DRUM_STEP[c] ? newStep(DRUM_STEP[c]) : null);
var INST_LOOPS = [
  { id: "wpiano", name: "Worship piano chords", inst: "piano", bars: 4, make: (p) => writeChords(p, { prog: 2, style: "long", bars: 4, inst: "piano" }) },
  { id: "ppiano", name: "Pop piano stabs", inst: "piano", bars: 4, make: (p) => writeChords(p, { prog: 0, style: "stabs", bars: 4, inst: "piano" }) },
  { id: "strum", name: "Acoustic strum", inst: "aguitar", bars: 4, make: (p) => writeChords(p, { prog: 3, style: "strum", bars: 4, inst: "aguitar" }) },
  { id: "eriff", name: "Electric chords", inst: "eguitar", bars: 4, make: (p) => writeChords(p, { prog: 0, style: "stabs", bars: 4, inst: "eguitar" }) },
  { id: "organ", name: "Gospel organ", inst: "organ", bars: 4, make: (p) => writeChords(p, { prog: 4, style: "stabs", bars: 4, inst: "organ" }) },
  { id: "pad", name: "Dreamy pad", inst: "pad", bars: 8, make: (p) => writeChords(p, { prog: 1, style: "long", bpc: 2, bars: 8, inst: "pad" }) },
  { id: "strings", name: "Strings swell", inst: "strings", bars: 8, make: (p) => writeChords(p, { prog: 2, style: "long", bpc: 2, bars: 8, inst: "strings" }) },
  { id: "arp", name: "Synth arpeggio", inst: "pluck", bars: 4, make: (p) => writeChords(p, { prog: 0, style: "arp", bars: 4, inst: "pluck" }) },
  { id: "bounce", name: "Bouncy bass", inst: "bass", bars: 4, make: (p) => writeBass(p, { prog: 0, style: "bounce", bars: 4, inst: "bass" }) },
  { id: "808", name: "808 groove", inst: "sub", bars: 4, make: (p) => writeBass(p, { prog: 0, style: "808", bars: 4, inst: "sub" }) },
  { id: "bells", name: "Bell melody", inst: "bells", bars: 4, make: (p) => writeMelody(p, { prog: 0, bars: 4, mood: "calm", inst: "bells", rng: seeded(7) }) },
  { id: "kalimba", name: "Kalimba hook", inst: "kalimba", bars: 4, make: (p) => writeMelody(p, { prog: 3, bars: 4, mood: "bouncy", inst: "kalimba", rng: seeded(21) }) }
];
var FX = [
  { id: "riser", name: "Riser", sub: "Builds up into a drop, 4 seconds", sec: 4 },
  { id: "down", name: "Downlifter", sub: "Falls away after a big moment, 3 seconds", sec: 3 },
  { id: "impact", name: "Impact", sub: "A deep boom for the first beat of a chorus", sec: 3 },
  { id: "sweep", name: "Whoosh", sub: "A quick sweep between sections, 2 seconds", sec: 2 },
  { id: "vinyl", name: "Vinyl crackle", sub: "Old record noise for a lo-fi feel, 4 seconds", sec: 4 }
];
var fxCache = /* @__PURE__ */ new Map();
function renderFx(id2) {
  if (fxCache.has(id2)) return fxCache.get(id2);
  const def = FX.find((f) => f.id === id2), sr = 44100;
  const OC2 = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const oc = new OC2(2, Math.ceil(def.sec * sr), sr);
  const noise2 = (sec, color = 1) => {
    const b = oc.createBuffer(2, Math.ceil(sec * sr), sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        lp += color * (Math.random() * 2 - 1 - lp);
        d[i] = lp;
      }
    }
    const s = oc.createBufferSource();
    s.buffer = b;
    return s;
  };
  const filt2 = (type, f, q) => {
    const n = oc.createBiquadFilter();
    n.type = type;
    n.frequency.value = f;
    n.Q.value = q;
    return n;
  };
  const out = oc.createGain();
  out.connect(oc.destination);
  const T = def.sec;
  if (id2 === "riser" || id2 === "down") {
    const up = id2 === "riser";
    const n = noise2(T), bp = filt2("bandpass", up ? 300 : 9e3, 1.4), g = oc.createGain();
    bp.frequency.setValueAtTime(up ? 300 : 9e3, 0);
    bp.frequency.exponentialRampToValueAtTime(up ? 9e3 : 250, T * 0.98);
    g.gain.setValueAtTime(up ? 0.02 : 1, 0);
    g.gain.exponentialRampToValueAtTime(up ? 1 : 0.01, T * (up ? 0.97 : 0.95));
    if (up) g.gain.linearRampToValueAtTime(0, T);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(0);
    const o = oc.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(up ? 180 : 1100, 0);
    o.frequency.exponentialRampToValueAtTime(up ? 1100 : 120, T * 0.98);
    const og = oc.createGain();
    og.gain.setValueAtTime(up ? 1e-3 : 0.12, 0);
    og.gain.exponentialRampToValueAtTime(up ? 0.12 : 1e-3, T * 0.97);
    const lp = filt2("lowpass", 3e3, 0.7);
    o.connect(lp);
    lp.connect(og);
    og.connect(out);
    o.start(0);
    o.stop(T);
  } else if (id2 === "impact") {
    const o = oc.createOscillator();
    o.frequency.setValueAtTime(140, 0);
    o.frequency.exponentialRampToValueAtTime(38, 0.4);
    const g = oc.createGain();
    g.gain.setValueAtTime(1, 0);
    g.gain.setTargetAtTime(0, 0.05, 0.55);
    o.connect(g);
    g.connect(out);
    o.start(0);
    o.stop(T);
    const n = noise2(T, 0.35), lp = filt2("lowpass", 2400, 0.6), ng = oc.createGain();
    lp.frequency.setValueAtTime(5e3, 0);
    lp.frequency.exponentialRampToValueAtTime(300, 1.5);
    ng.gain.setValueAtTime(0.9, 0);
    ng.gain.setTargetAtTime(0, 0.01, 0.5);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(out);
    n.start(0);
  } else if (id2 === "sweep") {
    const n = noise2(T), bp = filt2("bandpass", 400, 2), g = oc.createGain();
    bp.frequency.setValueAtTime(400, 0);
    bp.frequency.exponentialRampToValueAtTime(7e3, T * 0.55);
    bp.frequency.exponentialRampToValueAtTime(900, T);
    g.gain.setValueAtTime(1e-3, 0);
    g.gain.exponentialRampToValueAtTime(1, T * 0.5);
    g.gain.exponentialRampToValueAtTime(1e-3, T);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    n.start(0);
  } else if (id2 === "vinyl") {
    const b = oc.createBuffer(2, Math.ceil(T * sr), sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let lp2 = 0;
      for (let i = 0; i < d.length; i++) {
        lp2 += 0.08 * (Math.random() * 2 - 1 - lp2);
        let x = lp2 * 0.12;
        if (Math.random() < 9e-4) x += (Math.random() * 2 - 1) * 0.9;
        d[i] = x;
      }
    }
    const s = oc.createBufferSource();
    s.buffer = b;
    const lp = filt2("lowpass", 6e3, 0.5), hp = filt2("highpass", 300, 0.5);
    s.connect(hp);
    hp.connect(lp);
    lp.connect(out);
    s.start(0);
  }
  out.gain.value = 0.85;
  const job = oc.startRendering().then((buf) => {
    let peak = 0;
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    }
    const k = peak > 0 ? 0.89 / peak : 1;
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] *= k;
    }
    return buf;
  });
  fxCache.set(id2, job);
  job.catch(() => fxCache.delete(id2));
  return job;
}
function libChannel(bus) {
  const fresh = !bus.chans.has("__lib");
  const c = bus.chan("__lib", "music");
  if (fresh) {
    c.send.gain.value = 0.14;
    c.dsend.gain.value = 0;
  }
  return c.in;
}
function playBuffer(ctx, dest, buf, when = 0) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.connect(dest);
  s.start(when || ctx.currentTime + 0.01);
  return { stop: () => {
    try {
      s.stop();
    } catch {
    }
  }, dur: buf.duration };
}
function playNotes(ctx, dest, inst, notes, bpm) {
  const sd = stepDuration(bpm), t0 = ctx.currentTime + 0.08, strum = instInfo(inst).strum || 0;
  const into = previewDest(ctx, inst, dest);
  const byStart = /* @__PURE__ */ new Map();
  notes.forEach((n) => {
    if (!byStart.has(n.s)) byStart.set(n.s, []);
    byStart.get(n.s).push(n);
  });
  const voices = [];
  let end = 0;
  for (const [s, list] of byStart) {
    list.sort((a, b) => a.m - b.m).forEach((n, k) => voices.push(playNote(ctx, into, inst, n.m, t0 + s * sd + k * strum, n.l * sd - 4e-3, n.v)));
    end = Math.max(end, ...list.map((n) => (n.s + n.l) * sd));
  }
  return { stop: () => {
    const now2 = ctx.currentTime;
    voices.forEach((v) => v.stop(now2));
  }, dur: end + 0.6 };
}
function instPhrase(inst) {
  const p = app.p, c0 = instInfo(inst).center - 5;
  const c = c0 + ((p.root - c0) % 12 + 12) % 12, third = isMinor(p.scale) ? 3 : 4;
  const sus = inst === "pad" || inst === "strings" || inst === "organ";
  return [[0, 0], [2, third], [4, 7], [6, 12]].map(([s, iv]) => ({ s, l: sus ? 2 : 2, m: c + iv, v: 0.8 })).concat([0, third, 7].map((iv) => ({ s: 8, l: sus ? 12 : 8, m: c + iv, v: 0.75 })));
}
function mountSounds(el2) {
  registerSheets2();
  el2.innerHTML = `<div class="scroll-y lib">
    ${pageHead("Sound Library", "Hear every sound, then bring it into your song.", `<button class="key" data-a="import">${icon("upload")}Import</button>`)}
    <label class="lsearch">${icon("search")}<input class="tinput" type="search" placeholder="Search sounds" aria-label="Search sounds" autocomplete="off"></label>
    <div class="lcats chips" role="tablist" aria-label="Categories">${CATEGORIES.map(([id2, l]) => `<button data-cat="${id2}" role="tab">${l}</button>`).join("")}</div>
    <div class="llist"></div>
  </div>`;
  const list = $(".llist", el2), search = $("input", el2);
  let cat = "all", query = "", mine = [], vocals = [], loadedTakes = false, playing = null, endT = 0;
  const busy = /* @__PURE__ */ new Set();
  const items = /* @__PURE__ */ new Map();
  function buildItems() {
    items.clear();
    const key = keyName2(app.p);
    Object.entries(INSTRUMENTS).forEach(([id2, d]) => items.set("i:" + id2, {
      id: "i:" + id2,
      kind: "inst",
      inst: id2,
      tags: ["inst", CAT_TAG[d.cat]].filter(Boolean),
      name: d.name,
      sub: INST_DESC[id2] || d.cat,
      play: async (ctx, bus) => {
        await loadInstruments(ctx, [id2]);
        return playNotes(ctx, libChannel(bus), id2, instPhrase(id2), 120);
      }
    }));
    INST_LOOPS.forEach((l) => items.set("l:" + l.id, {
      id: "l:" + l.id,
      kind: "mloop",
      loop: l,
      tags: ["loops", CAT_TAG[INSTRUMENTS[l.inst].cat]].filter(Boolean),
      name: l.name,
      sub: `${INSTRUMENTS[l.inst].name}, ${l.bars} bars, in ${key}`,
      play: async (ctx, bus) => {
        await loadInstruments(ctx, [l.inst]);
        return playNotes(ctx, libChannel(bus), l.inst, l.make(app.p), app.p.bpm);
      }
    }));
    DRUM_LOOPS.forEach((l) => items.set("d:" + l.id, {
      id: "d:" + l.id,
      kind: "dloop",
      loop: l,
      tags: ["loops", "drums"],
      name: l.name,
      sub: `Drum loop, ${KITS[l.kit].name} kit, 1 bar`,
      play: async (ctx, bus) => {
        const kit = await renderKit(l.kit, ctx.sampleRate), dest = libChannel(bus), sd = stepDuration(app.p.bpm), t0 = ctx.currentTime + 0.06, srcs = [];
        for (let rep = 0; rep < 2; rep++) DRUM_IDS2.forEach((tid) => drumRow(l.rows[tid]).forEach((st, s) => {
          if (!st || !kit[tid]) return;
          for (let r = 0; r < st.r; r++) {
            const src = ctx.createBufferSource();
            src.buffer = kit[tid];
            const g = ctx.createGain();
            g.gain.value = Math.pow(st.v, 1.6) * 0.9;
            src.connect(g);
            g.connect(dest);
            src.start(t0 + (rep * 16 + s + r / st.r) * sd);
            srcs.push(src);
          }
        }));
        return { stop: () => srcs.forEach((s) => {
          try {
            s.stop();
          } catch {
          }
        }), dur: 32 * sd + 0.4 };
      }
    }));
    Object.entries(KITS).forEach(([kit, k]) => DRUM_IDS2.forEach((tid, ti) => items.set(`k:${kit}:${tid}`, {
      id: `k:${kit}:${tid}`,
      kind: "drum",
      kit,
      ti,
      tags: ["drums"],
      name: k.voices[ti],
      sub: `${k.name} kit, ${TRACKS[ti].name}`,
      play: async (ctx, bus) => {
        const b = (await renderKit(kit, ctx.sampleRate))[tid];
        if (!b) throw new Error("missing");
        return playBuffer(ctx, libChannel(bus), b);
      }
    })));
    FX.forEach((f) => items.set("f:" + f.id, {
      id: "f:" + f.id,
      kind: "fx",
      fx: f,
      tags: ["fx"],
      name: f.name,
      sub: f.sub,
      play: async (ctx, bus) => playBuffer(ctx, libChannel(bus), await renderFx(f.id))
    }));
    const takeItem = (t, kind) => ({
      id: "t:" + t.id,
      kind,
      take: t,
      tags: [kind === "import" ? "mine" : "vocals"],
      name: t.name,
      sub: `${kind === "import" ? "Imported" : t.kind === "memo" ? "Voice memo" : "Your recording"}, ${fmtTime(t.dur || 0)}`,
      play: async (ctx, bus) => {
        const b = await takes.buffer(t.id, ctx);
        if (!b) throw new Error("missing");
        return playBuffer(ctx, libChannel(bus), b);
      }
    });
    vocals.forEach((t) => items.set("t:" + t.id, takeItem(t, "take")));
    mine.forEach((t) => items.set("t:" + t.id, takeItem(t, "import")));
  }
  async function loadTakes() {
    try {
      const all = await takes.list();
      mine = all.filter((t) => t.kind === "import");
      vocals = all.filter((t) => t.kind !== "import");
    } catch {
      mine = [];
      vocals = [];
    }
    loadedTakes = true;
  }
  const rowHTML = (it) => {
    const on = playing && playing.id === it.id, wait2 = busy.has(it.id);
    return `<div class="lrow${on ? " on" : ""}" data-id="${esc(it.id)}">
      <button class="lplay${wait2 ? " busy" : ""}" data-play aria-label="${on ? "Stop" : "Play"} ${esc(it.name)}">${icon(on ? "stop" : "play")}</button>
      <div class="lmeta"><b>${esc(it.name)}</b><small>${esc(it.sub)}</small></div>
      <button class="key luse" data-use>${it.kind === "inst" ? icon("plus") + "Add" : "Use"}</button></div>`;
  };
  const note = (html) => `<div class="lnote">${icon("info")}<div>${html}</div></div>`;
  const vocalNote = () => note("<b>No vocal samples are built into BiggieBeats.</b> When you record in the Recording Studio or Sing-to-Beat, your takes show up here so you can reuse them.");
  const mineNote = () => note(`<b>Bring in your own sounds.</b> Import a WAV, MP3 or M4A from your files. Use it as a clip in your song or put it on a drum pad.<div style="margin-top:10px"><button class="key" data-a="import">${icon("upload")}Import audio</button></div>`);
  function paint() {
    buildItems();
    $$(".lcats button", el2).forEach((b) => {
      b.classList.toggle("on", b.dataset.cat === cat);
      b.setAttribute("aria-selected", String(b.dataset.cat === cat));
    });
    const q = query.trim().toLowerCase();
    const match = (it) => !q || (it.name + " " + it.sub).toLowerCase().includes(q);
    const all = [...items.values()];
    let html = "";
    if (!loadedTakes) html += '<p class="hint">Loading your recordings...</p>';
    if (cat === "all" && !q) {
      for (const [tag, label] of SECTION_ORDER) {
        const group = all.filter((it) => it.tags[0] === tag || tag === "loops" && it.tags[0] === "loops");
        const shown = group.slice(0, tag === "inst" ? 15 : 6);
        html += `<div class="sec-h"><h3>${label}</h3>${group.length > shown.length ? `<button class="link" data-cat="${tag}">See all ${group.length}</button>` : `<span>${group.length}</span>`}</div>`;
        if (!group.length) html += tag === "vocals" ? vocalNote() : tag === "mine" ? mineNote() : "";
        else html += `<div class="lgroup">${shown.map(rowHTML).join("")}</div>`;
      }
    } else {
      const group = all.filter((it) => (cat === "all" || it.tags.includes(cat)) && match(it));
      if (cat === "vocals") html += vocalNote();
      if (cat === "mine") html += mineNote();
      if (cat === "drums" && !q) {
        Object.entries(KITS).forEach(([kit, k]) => {
          const g = group.filter((it) => it.kit === kit);
          if (g.length) html += `<div class="sec-h"><h3>${k.name}</h3><span>${k.desc}</span></div><div class="lgroup">${g.map(rowHTML).join("")}</div>`;
        });
        const lp = group.filter((it) => it.kind === "dloop");
        if (lp.length) html += `<div class="sec-h"><h3>Drum loops</h3></div><div class="lgroup">${lp.map(rowHTML).join("")}</div>`;
      } else if (group.length) html += `<div class="lgroup" style="margin-top:12px">${group.map(rowHTML).join("")}</div>`;
      else if (cat !== "vocals" && cat !== "mine") html += `<div class="empty">${icon("search")}<b>Nothing found</b><p>Try another word, or pick All.</p></div>`;
    }
    html += '<p class="hint lcredit">Recorded drums and instruments from the Versilian Community Sample Library, public domain (CC0). Everything else is made by BiggieBeats on your device.</p>';
    list.innerHTML = html;
  }
  const repaintRow = (id2) => {
    const r = list.querySelector(`.lrow[data-id="${CSS.escape(id2)}"]`);
    const it = items.get(id2);
    if (r && it) r.outerHTML = rowHTML(it);
  };
  function stopPreview() {
    if (!playing) return;
    const id2 = playing.id;
    playing.stop();
    playing = null;
    clearTimeout(endT);
    repaintRow(id2);
  }
  async function preview(id2) {
    const it = items.get(id2);
    if (!it) return;
    if (playing && playing.id === id2) return stopPreview();
    stopPreview();
    const ctx = app.engine.unlock(), bus = app.engine.bus;
    busy.add(id2);
    repaintRow(id2);
    try {
      const h = await it.play(ctx, bus);
      busy.delete(id2);
      if (playing) playing.stop();
      playing = { id: id2, stop: h.stop };
      clearTimeout(endT);
      endT = setTimeout(() => {
        if (playing && playing.id === id2) {
          playing = null;
          repaintRow(id2);
        }
      }, h.dur * 1e3 + 150);
    } catch {
      busy.delete(id2);
      toast("Couldn't play that sound.");
    }
    repaintRow(id2);
  }
  el2.addEventListener("click", (e) => {
    const c = e.target.closest("[data-cat]");
    if (c) {
      cat = c.dataset.cat;
      paint();
      const sc = $(".scroll-y", el2);
      if (c.classList.contains("link")) sc.scrollTop = 0;
      return;
    }
    if (e.target.closest("[data-a=import]")) return importFiles();
    const row2 = e.target.closest(".lrow");
    if (!row2) return;
    if (e.target.closest("[data-play]")) return preview(row2.dataset.id);
    if (e.target.closest("[data-use]")) {
      stopPreview();
      return app.openSheet("libuse", { item: items.get(row2.dataset.id), done: refresh });
    }
  });
  search.addEventListener("input", () => {
    query = search.value;
    paint();
  });
  async function refresh() {
    await loadTakes();
    paint();
  }
  function importFiles() {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "audio/*,.wav,.mp3,.m4a,.aif,.aiff,.flac,.ogg";
    inp.multiple = true;
    inp.onchange = async () => {
      const files = [...inp.files].slice(0, 12);
      if (!files.length) return;
      let ok = 0;
      for (const f of files) {
        toast(`Importing ${f.name}...`);
        try {
          if (f.size > 120 * 1024 * 1024) throw new Error("big");
          const buf = await decode(await f.arrayBuffer(), 44100);
          if (buf.duration > 600) throw new Error("long");
          const chans = [];
          for (let ch = 0; ch < Math.min(2, buf.numberOfChannels); ch++) chans.push(buf.getChannelData(ch));
          await takes.save({ channels: chans, sr: buf.sampleRate, name: f.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 40) || "Imported sound", kind: "import" });
          ok++;
        } catch (err) {
          toast(err && err.message === "long" ? `${f.name} is longer than 10 minutes.` : `Couldn't read ${f.name}. Try a WAV or MP3.`);
          await new Promise((r) => setTimeout(r, 1400));
        }
      }
      if (ok) {
        cat = "mine";
        await refresh();
        toast(ok > 1 ? `${ok} sounds imported` : "Sound imported");
      }
    };
    inp.click();
  }
  let first = true;
  return {
    update() {
      if (first) {
        first = false;
        refresh();
      } else paint();
    },
    show() {
      refresh();
    },
    hide() {
      stopPreview();
    }
  };
}
async function wavOf(item) {
  if (item.kind === "drum") {
    const b = (await renderKit(item.kit, 44100))[TRACKS[item.ti].id];
    return encodeWav([b.getChannelData(0)], b.sampleRate);
  }
  if (item.kind === "fx") {
    const b = await renderFx(item.fx.id);
    return encodeWav([b.getChannelData(0), b.getChannelData(1)], b.sampleRate);
  }
  const r = await takes.channels(item.take.id);
  if (!r) throw new Error("missing");
  return encodeWav(r.channels, r.sr);
}
async function putOnPad(item, ti) {
  const rec = await makeSound(await wavOf(item), item.name);
  await app.refreshSounds();
  app.commit((p) => {
    p.mix.tracks[ti].sound = rec.id;
  }, { assets: true });
  setTimeout(() => app.engine.trigger(ti, { n: 0 }), 300);
  toast(`"${item.name}" is on the ${TRACKS[ti].name} pad`);
}
function addClip(meta2) {
  if (app.p.audio.length >= 16) {
    toast("This song has 16 audio tracks. Delete one in the Studio first.");
    return false;
  }
  const t = newAudioTrack({ name: meta2.name.slice(0, 32), kind: meta2.kind === "import" ? "import" : "other", clips: [{ take: meta2.id, start: 0, offset: 0, dur: meta2.dur }] });
  app.commit((p) => {
    p.audio.push(t);
  }, { mix: true });
  if (app.engine.ctx && app.audioLayer && app.audioLayer.refresh) app.audioLayer.refresh(app.engine.ctx, app.p);
  toast("Added to your song as a clip");
  return true;
}
function registerSheets2() {
  SHEETS.libuse = (b, { item, done }) => {
    if (!item) {
      setTimeout(() => app.closeSheet());
      return { title: "" };
    }
    let pad = item.kind === "drum" ? item.ti : item.kind === "fx" ? 5 : 5, pat2 = app.ui.pattern, useKit = false, askDel = false, working = false;
    const padChips = () => `<div class="field"><div class="fl">Which pad?</div><div class="chips lpads">${TRACKS.map((t, i) => `<button data-pad="${i}" class="${pad === i ? "on" : ""}" style="--c:${t.color}"><i class="led on"></i>${t.name}</button>`).join("")}</div></div>`;
    const draw = () => {
      const k = item.kind;
      let h = `<div class="srow on" style="--c:#fff"><span class="bt">${esc(item.name)}</span><small>${esc(item.sub)}</small></div>`;
      if (k === "inst") h += `<p class="hint">Adds a ${esc(item.name)} track to "${esc(app.p.name)}". Write notes for it in Beat Maker, Keys.</p>
        <button class="key primary wide" data-do="inst" style="margin-top:12px">${icon("plus")}Add to my song</button>`;
      if (k === "mloop") h += `<p class="hint">Adds a new ${INSTRUMENTS[item.loop.inst].name} track that loops these notes, in your song's key. Edit them in Beat Maker, Keys.</p>
        <button class="key primary wide" data-do="mloop" style="margin-top:12px">${icon("plus")}Add to my song</button>`;
      if (k === "dloop") h += `<div class="field"><div class="fl">Put it in pattern</div><div class="chips" data-pat>${["A", "B", "C", "D"].map((n, i) => `<button data-v="${i}" class="${pat2 === i ? "on" : ""}">${n}</button>`).join("")}</div></div>
        <div class="field"><div class="fl">Drum kit</div><div class="seg" data-kit><button data-v="0" class="${useKit ? "" : "on"}">Keep ${KITS[app.p.kit].name}</button><button data-v="1" class="${useKit ? "on" : ""}">Use ${KITS[item.loop.kit].name}</button></div></div>
        <p class="hint">Replaces the drums in pattern ${"ABCD"[pat2]}. Your 808 and keys stay. You can undo it.</p>
        <button class="key primary wide" data-do="dloop" style="margin-top:12px">${icon("check")}Add the drums</button>`;
      if (k === "drum") h += padChips() + `<button class="key primary wide" data-do="pad">${icon("pads")}Put it on the ${TRACKS[pad].name} pad</button>
        <div class="divider"></div><button class="key wide" data-do="kit">Switch the whole kit to ${KITS[item.kit].name}</button>`;
      if (k === "fx" || k === "take" || k === "import") h += `<button class="key primary wide" data-do="clip" style="margin-top:12px">${icon("wave")}Add to my song as a clip</button>
        <p class="hint">Starts at the beginning of the song. Move and trim it in the Recording Studio.</p>
        <div class="divider"></div>${padChips()}<button class="key wide" data-do="pad">${icon("pads")}Use it on the ${TRACKS[pad].name} pad</button>
        <p class="hint">Pads keep the first 8 seconds.</p>`;
      if (k === "import") h += `<div class="divider"></div>${askDel ? `<p class="hint">Delete "${esc(item.name)}" from this device? Songs that use it will lose the clip.</p><div class="row2" style="margin-top:8px"><button class="key danger" data-do="delyes">${icon("trash")}Delete</button><button class="key" data-do="delno">Keep it</button></div>` : `<button class="key danger wide" data-do="del">${icon("trash")}Delete this sound</button>`}`;
      b.innerHTML = h;
    };
    b.onclick = async (e) => {
      const pd = e.target.closest("[data-pad]");
      if (pd) {
        pad = +pd.dataset.pad;
        return draw();
      }
      const pt = e.target.closest("[data-pat] button");
      if (pt) {
        pat2 = +pt.dataset.v;
        return draw();
      }
      const kt = e.target.closest("[data-kit] button");
      if (kt) {
        useKit = kt.dataset.v === "1";
        return draw();
      }
      const d = e.target.closest("[data-do]");
      if (!d || working) return;
      const act = d.dataset.do;
      try {
        if (act === "inst") {
          if (app.p.inst.length >= 16) return toast("You have 16 instrument tracks. Delete one to add more.");
          const t = newInstTrack(item.inst);
          app.commit((p) => {
            p.inst.push(t);
          }, { mix: true });
          app.ui.instSel = t.id;
          app.closeSheet();
          return toast(`${item.name} added to your song`);
        }
        if (act === "mloop") {
          if (app.p.inst.length >= 16) return toast("You have 16 instrument tracks. Delete one to add more.");
          const l = item.loop, t = newInstTrack(l.inst, { name: l.name.slice(0, 32), bars: l.bars, notes: l.make(app.p) });
          app.commit((p) => {
            p.inst.push(t);
          }, { mix: true });
          app.ui.instSel = t.id;
          if (app.engine.ctx && app.instLayer) app.instLayer.prepare(app.engine.ctx, app.p);
          app.closeSheet();
          return toast(`${l.name} added to your song`);
        }
        if (act === "dloop") {
          const l = item.loop;
          app.commit((p) => {
            DRUM_IDS2.forEach((tid, ti) => {
              p.patterns[pat2][ti] = drumRow(l.rows[tid]);
            });
            if (useKit) p.kit = l.kit;
          }, { assets: useKit });
          app.selectPattern(pat2);
          app.closeSheet();
          return toast(`Drums added to pattern ${"ABCD"[pat2]}. Undo to go back.`);
        }
        if (act === "kit") {
          app.commit((p) => {
            p.kit = item.kit;
          }, { assets: true });
          app.closeSheet();
          return toast(`Kit switched to ${KITS[item.kit].name}`);
        }
        if (act === "pad") {
          working = true;
          d.textContent = "Working...";
          await putOnPad(item, pad);
          app.closeSheet();
          return;
        }
        if (act === "clip") {
          working = true;
          let meta2 = item.take;
          if (item.kind === "fx") {
            const buf = await renderFx(item.fx.id);
            meta2 = await takes.save({ channels: [buf.getChannelData(0), buf.getChannelData(1)], sr: buf.sampleRate, name: item.name, kind: "import" });
            if (done) done();
          }
          if (addClip(meta2)) app.closeSheet();
          working = false;
          return;
        }
        if (act === "del") {
          askDel = true;
          return draw();
        }
        if (act === "delno") {
          askDel = false;
          return draw();
        }
        if (act === "delyes") {
          await takes.remove(item.take.id);
          app.closeSheet();
          toast("Sound deleted");
          if (done) done();
        }
      } catch {
        working = false;
        draw();
        toast("Something went wrong. Try again.");
      }
    };
    draw();
    return { title: item.kind === "inst" ? "Add instrument" : "Use this sound" };
  };
}

// app/js/ui/projects.js
var AUTO_MS = 5 * 60 * 1e3;
var lastAuto = Date.now();
var lastId = null;
async function autoVersionTick(force = false) {
  const p = app.p;
  if (!p) return false;
  if (p.id !== lastId) {
    lastId = p.id;
    lastAuto = Date.now();
    return false;
  }
  if (p.updated > lastAuto && (force || Date.now() - lastAuto >= AUTO_MS)) {
    lastAuto = Date.now();
    try {
      app.flushSave();
      await saveVersion(p, "", true);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
function backupDue() {
  const days = storage.pref("backupDays", 7);
  if (!days) return false;
  const last = storage.pref("lastBackup", 0);
  return storage.index().some((x) => !x.starter) && Date.now() - last > days * 864e5;
}
function mountProjects(el2) {
  el2.innerHTML = '<div class="scroll-y lib"></div>';
  const root = el2.firstChild;
  let filter = "all", vid = null, vlist = null, ask = null, busy = false, sig = "";
  lastId = app.p.id;
  lastAuto = Date.now();
  setInterval(() => {
    autoVersionTick().then((saved) => {
      if (saved && vid === app.p.id) {
        vlist = null;
        if (app.ui.section === "projects") draw();
      }
    });
  }, 3e4);
  async function loadVersions() {
    try {
      vlist = await versions.list(vid);
    } catch {
      vlist = [];
    }
    if (app.ui.section === "projects") draw();
  }
  function draw() {
    if (!vid || !getSong(vid)) vid = app.p.id;
    if (vlist === null) {
      loadVersions();
    }
    const idx = storage.index();
    const rows = idx.filter((x) => filter === "all" || (filter === "draft" ? (x.status || "draft") !== "finished" : x.status === "finished"));
    const last = storage.pref("lastBackup", 0), vs = getSong(vid);
    root.innerHTML = `${pageHead("Projects", "Versions, backups and every song you have made")}
      <section class="lb-card">
        <div class="lb-cardh">${icon("disk")}<div><b>Back up everything</b><small>${last ? `Last backup ${ago2(last)}` : "No backup yet"}</small></div></div>
        ${backupDue() ? `<div class="callout lb-due">${icon("clock")}<div><b>Time for a backup.</b> It keeps your songs safe if this phone is lost, reset, or its storage gets cleared.</div></div>` : ""}
        <p class="hint">One file with every song, recording, imported sound, album, lyric and cover. Save it to Files, Google Drive or a computer. Open it on any device to get everything back.</p>
        <div class="prog"><i></i></div><p class="hint lb-bstat"></p>
        <div class="row2"><button class="key primary" data-a="backup">${icon("save")}Back up now</button><button class="key" data-a="restore">${icon("upload")}Restore</button></div>
      </section>

      <div class="sec-h"><h3>Versions</h3><span>Snapshots you can go back to</span></div>
      <select class="tsel lb-vsel" aria-label="Song">${idx.map((x) => `<option value="${x.id}" ${x.id === vid ? "selected" : ""}>${esc(x.name)}${x.id === app.p.id ? " (open now)" : ""}</option>`).join("")}</select>
      <div class="lb-vsave"><input class="tinput" maxlength="60" placeholder="Name this version (optional)" aria-label="Version name"><button class="key primary" data-a="saveV">${icon("clock")}Save</button></div>
      <div class="blist lb-vers">${vlist === null ? '<p class="hint">Loading versions...</p>' : vlist.length ? vlist.map((v) => `<div class="lb-ver" data-v="${v.id}">
          <span class="lb-tt"><b>${esc(v.label || "Saved version")}</b><small>${fmtDate(v.created)}, ${new Date(v.created).toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" })} (${ago2(v.created)})</small></span>
          ${ask === v.id ? `<button class="key" data-a="no">Cancel</button><button class="key primary" data-a="yes">Restore</button>` : `<button class="key" data-a="askV">${icon("undo")}Restore</button><button class="tool" data-a="delV" aria-label="Delete version">${icon("trash")}</button>`}</div>`).join("") : `<p class="hint">No versions of "${esc(vs ? vs.name : "")}" yet. Save one before a big change. BiggieBeats also saves one every 5 minutes while you work.</p>`}</div>
      ${ask ? '<p class="hint">Restoring saves the song as it is right now as a version first, so you can always come back.</p>' : ""}

      <div class="sec-h"><h3>All projects</h3><span>${idx.length}</span></div>
      <div class="seg lb-filter"><button data-f="all" class="${filter === "all" ? "on" : ""}">All</button><button data-f="draft" class="${filter === "draft" ? "on" : ""}">Unfinished</button><button data-f="finished" class="${filter === "finished" ? "on" : ""}">Finished</button></div>
      <div class="blist">${rows.length ? rows.map((x) => {
      const p = getSong(x.id);
      return `<div class="lb-song${x.id === app.p.id ? " cur" : ""}" data-id="${x.id}">
          ${p ? artThumb(p, 48) : ""}<span class="lb-tt"><b>${esc(x.name)}</b><small>${x.status === "finished" ? "Finished" : "Unfinished"}, edited ${ago2(x.updated)}</small></span>
          <button class="tool" data-a="vers" aria-label="Versions of ${esc(x.name)}">${icon("clock")}</button><button class="tool" data-a="dup" aria-label="Duplicate ${esc(x.name)}">${icon("copy")}</button><button class="key" data-a="open">Open</button></div>`;
    }).join("") : empty2("folder", filter === "draft" ? "Nothing unfinished" : "Nothing here yet", filter === "draft" ? "Every song is finished. Time to start a new one?" : "Mark songs finished from My Songs.")}</div>`;
  }
  root.addEventListener("change", (e) => {
    if (e.target.classList.contains("lb-vsel")) {
      vid = e.target.value;
      vlist = null;
      ask = null;
      draw();
    }
  });
  root.addEventListener("click", async (e) => {
    const f = e.target.closest("[data-f]");
    if (f) {
      filter = f.dataset.f;
      return draw();
    }
    const b = e.target.closest("[data-a]");
    if (!b || busy) return;
    const id2 = b.closest("[data-id]") && b.closest("[data-id]").dataset.id, v = b.closest("[data-v]") && b.closest("[data-v]").dataset.v;
    switch (b.dataset.a) {
      case "backup": {
        busy = true;
        const bar2 = $(".prog i", root), st = $(".lb-bstat", root);
        bar2.parentNode.classList.add("on");
        try {
          const r = await makeBackup((f2, label) => {
            bar2.style.width = f2 * 100 + "%";
            st.textContent = label + "...";
          });
          st.textContent = `${r.songs} songs and ${r.recordings} recordings, ${fmtBytes(r.blob.size)}.`;
          if (await shareFile(r.blob, r.name)) {
            storage.setPref("lastBackup", Date.now());
            toast("Backup ready. Keep it somewhere safe.");
          }
        } catch (err) {
          console.warn(err);
          toast("Couldn't make the backup. " + (err && err.name === "QuotaExceededError" ? "Free up some space and try again." : "Try again."));
        }
        busy = false;
        setTimeout(draw, 1200);
        break;
      }
      case "restore": {
        const file = await pickFile(".zip,.json,application/zip,application/json");
        if (!file) return;
        busy = true;
        const bar2 = $(".prog i", root), st = $(".lb-bstat", root);
        bar2.parentNode.classList.add("on");
        try {
          const r = await restoreBackup(file, (f2, label) => {
            bar2.style.width = f2 * 100 + "%";
            st.textContent = label + "...";
          });
          toast(`Restored ${r.songs} song${r.songs === 1 ? "" : "s"}${r.recordings ? ` and ${r.recordings} recording${r.recordings === 1 ? "" : "s"}` : ""}`);
        } catch (err) {
          toast(err.message || "That file couldn't be restored.");
        }
        busy = false;
        vlist = null;
        draw();
        break;
      }
      case "saveV": {
        const p = getSong(vid);
        if (!p) return;
        if (p.id === app.p.id) app.flushSave();
        try {
          await saveVersion(p, $(".lb-vsave input", root).value.trim());
          toast("Version saved");
        } catch {
          toast("Couldn't save the version. Storage may be full.");
        }
        vlist = null;
        draw();
        break;
      }
      case "askV":
        ask = v;
        draw();
        break;
      case "no":
        ask = null;
        draw();
        break;
      case "yes": {
        busy = true;
        try {
          const p = await restoreVersion(ask);
          toast(`"${p.name}" is back to that version`);
        } catch (err) {
          toast(err.message || "Couldn't restore that version.");
        }
        busy = false;
        ask = null;
        vlist = null;
        draw();
        break;
      }
      case "delV":
        await versions.remove(v);
        vlist = null;
        draw();
        break;
      case "vers":
        vid = id2;
        vlist = null;
        ask = null;
        draw();
        $(".lb-vsel", root).scrollIntoView({ block: "center", behavior: "smooth" });
        break;
      case "dup": {
        const c = duplicateSong(id2);
        if (c) toast(`Made "${c.name}"`);
        draw();
        break;
      }
      case "open": {
        if (id2 !== app.p.id) {
          const p = getSong(id2);
          if (p) app.loadProject(p);
        }
        app.go("beat");
        break;
      }
    }
  });
  return {
    show() {
      vlist = null;
      sig = "";
    },
    update() {
      if (busy || document.activeElement && root.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return;
      const s = storage.index().map((x) => x.id + x.updated + x.status).join() + app.p.id;
      if (s !== sig) {
        sig = s;
        draw();
      }
    }
  };
}

// app/js/ui/lyrics.js
var TABS = [["lyrics", "Lyrics"], ["ideas", "Ideas"], ["memos", "Voice memos"], ["art", "Artwork"]];
var ADD = ["verse", "chorus", "pre", "bridge", "hook", "intro", "outro", "note"];
function mountLyrics(el2) {
  el2.innerHTML = '<div class="scroll-y lib"></div>';
  const root = el2.firstChild;
  let tab = "lyrics", sig = "", askMemo = null, askArt = false, playing = null, src = null, rec = null, recT0 = 0, raf2 = 0, recErr = "";
  const commit = (fn, key) => {
    app.commit(fn, { silent: true, key });
  };
  const words = (p) => (p.lyrics.sections.map((s) => s.text).join(" ").match(/[\p{L}\p{N}']+/gu) || []).length;
  function draw() {
    const p = app.p, idx = storage.index();
    let body = "";
    if (tab === "lyrics") {
      const secs = p.lyrics.sections;
      body = `${secs.length ? "" : `<p class="hint lb-lead">Start with a verse or a chorus. Write what is on your heart. You can move sections around later.</p>`}
        <div class="ly-secs">${secs.map((s, i) => `<div class="ly-sec t-${s.type}" data-id="${s.id}">
          <div class="ly-sech"><select class="tsel ly-type" aria-label="Section type">${Object.entries(LYRIC_TYPES).map(([k, n]) => `<option value="${k}" ${k === s.type ? "selected" : ""}>${n}</option>`).join("")}</select>
            <button class="tool" data-a="up" aria-label="Move up" ${i ? "" : "disabled"}>${icon("up")}</button><button class="tool" data-a="down" aria-label="Move down" ${i < secs.length - 1 ? "" : "disabled"}>${icon("down")}</button>
            <button class="tool" data-a="rmsec" aria-label="Delete section">${icon("trash")}</button></div>
          <textarea class="tarea ly-text" rows="4" maxlength="4000" placeholder="${s.type === "chorus" ? "The part everyone sings along to..." : s.type === "note" ? "Notes for this part..." : "Write your lines here..."}" aria-label="${LYRIC_TYPES[s.type]} lyrics">${esc(s.text)}</textarea></div>`).join("")}</div>
        <div class="fl lb-fl">Add a section</div>
        <div class="chips ly-add">${ADD.map((k) => `<button data-add="${k}">${icon("plus")}${LYRIC_TYPES[k]}</button>`).join("")}</div>
        <div class="field"><div class="fl">Notes<output>${words(p)} words</output></div><textarea class="tarea ly-notes" rows="4" maxlength="8000" placeholder="Ideas for the beat, who the song is for, a Bible verse that inspired it...">${esc(p.lyrics.notes)}</textarea></div>
        <div class="row2"><button class="key" data-a="copy">${icon("copy")}Copy lyrics</button><button class="key" data-a="share">${icon("share")}Share as text</button></div>`;
    } else if (tab === "ideas") {
      const ideas = storage.ideas();
      body = `<p class="hint lb-lead">Song ideas are for every song: a title, a line, a feeling. Grab them later.</p>
        <div class="ly-idea"><textarea class="tarea" rows="2" maxlength="600" placeholder="A title or a line you don't want to forget" aria-label="New idea"></textarea><button class="key primary" data-a="addIdea">${icon("plus")}Add</button></div>
        <div class="blist">${ideas.length ? ideas.map((x) => `<div class="lb-idea" data-idea="${x.id}"><p>${esc(x.text)}</p><small>${ago2(x.created)}</small>
          <div class="lb-ideaa"><button class="key" data-a="useIdea">${icon("pen")}Use in "${esc(p.name)}"</button><button class="tool" data-a="rmIdea" aria-label="Delete idea">${icon("trash")}</button></div></div>`).join("") : empty2("sparkle", "No ideas yet", "When inspiration hits, write it here.")}</div>`;
    } else if (tab === "memos") {
      const memos = p.memos;
      body = `<div class="ly-rec${rec ? " on" : ""}">
          <button class="ly-recbtn" data-a="${rec ? "stopMemo" : "recMemo"}" aria-label="${rec ? "Stop recording" : "Record a voice memo"}">${icon(rec ? "stop" : "mic")}</button>
          <div><b class="ly-rect">${rec ? "0:00" : "Voice memo"}</b><small>${rec ? "Recording. Tap stop when you are done." : "Hum a melody or say a line so you remember it."}</small><i class="ly-meter"><i></i></i></div></div>
        ${recErr ? `<div class="callout lb-warn" style="margin-top:10px">${icon("mic")}<div>${esc(recErr)}</div></div>` : ""}
        <div class="blist">${memos.length ? memos.map((m) => `<div class="lb-memo" data-memo="${m.id}">
            <button class="tool lb-mplay${playing === m.id ? " on" : ""}" data-a="playMemo" aria-label="${playing === m.id ? "Stop" : "Play"}">${icon(playing === m.id ? "stop" : "play")}</button>
            <span class="lb-tt"><input class="ly-mname" maxlength="40" value="${esc(m.name)}" aria-label="Memo name"><small>${fmtTime(m.dur)}, ${fmtDate(m.created)}</small></span>
            ${askMemo === m.id ? `<button class="key" data-a="keepMemo">Keep</button><button class="key danger" data-a="rmMemo">Delete</button>` : `<button class="tool" data-a="askMemo" aria-label="Delete memo">${icon("trash")}</button>`}</div>`).join("") : '<p class="hint">Your memos for this song show up here.</p>'}</div>`;
    } else {
      const has = p.artwork && p.artwork.design;
      body = `<div class="ly-art">${has ? '<canvas class="ly-artcv" aria-label="Cover artwork"></canvas>' : artThumb(p, 320)}</div>
        <div class="row2" style="margin-top:12px"><button class="key primary" data-a="editArt">${icon("image")}${has ? "Edit artwork" : "Make artwork"}</button><button class="key" data-a="png" ${has ? "" : "disabled"}>${icon("save")}<span>Save PNG</span></button></div>
        <p class="hint">Square, 3000 x 3000 pixels, the size music services ask for. Use photos you took or have permission to use.</p>
        ${has ? askArt ? `<div class="row2" style="margin-top:8px"><button class="key" data-a="keepArt">Keep it</button><button class="key danger" data-a="rmArt">Remove artwork</button></div>` : `<button class="key danger wide" data-a="askArt" style="margin-top:8px">${icon("trash")}Remove artwork</button>` : ""}`;
    }
    root.innerHTML = `${pageHead("Lyrics & Artwork", "", "")}
      <div class="ly-song">${artThumb(p, 40)}<select class="tsel ly-pick" aria-label="Song">${idx.map((x) => `<option value="${x.id}" ${x.id === p.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></div>
      <div class="seg ly-tabs">${TABS.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? "on" : ""}">${n}</button>`).join("")}</div>
      <div class="ly-body">${body}</div>`;
    $$(".ly-text, .ly-notes", root).forEach(fit);
    const cv = $(".ly-artcv", root);
    if (cv) renderCanvas(p.artwork.design, 640).then((c) => {
      cv.width = cv.height = 640;
      cv.getContext("2d").drawImage(c, 0, 0);
    }).catch(() => {
    });
  }
  const fit = (t) => {
    t.style.height = "auto";
    t.style.height = Math.max(t.classList.contains("ly-notes") ? 110 : 96, t.scrollHeight + 2) + "px";
  };
  root.addEventListener("input", (e) => {
    const t = e.target;
    if (t.classList.contains("ly-text")) {
      const id2 = t.closest("[data-id]").dataset.id, v = t.value;
      fit(t);
      commit((p) => {
        const s = p.lyrics.sections.find((x) => x.id === id2);
        if (s) s.text = v;
      }, "ly:" + id2);
      const o = $(".field output", root);
      if (o) o.textContent = words(app.p) + " words";
    } else if (t.classList.contains("ly-notes")) {
      fit(t);
      const v = t.value;
      commit((p) => {
        p.lyrics.notes = v;
      }, "ly:notes");
    } else if (t.classList.contains("ly-mname")) {
      const id2 = t.closest("[data-memo]").dataset.memo, v = t.value.trim().slice(0, 40) || "Voice memo";
      commit((p) => {
        const m = p.memos.find((x) => x.id === id2);
        if (m) m.name = v;
      }, "memo:" + id2);
    }
  });
  root.addEventListener("change", (e) => {
    const t = e.target;
    if (t.classList.contains("ly-type")) {
      const id2 = t.closest("[data-id]").dataset.id;
      commit((p) => {
        const s = p.lyrics.sections.find((x) => x.id === id2);
        if (s) s.type = t.value;
      });
      draw();
    }
    if (t.classList.contains("ly-pick") && t.value !== app.p.id) {
      const p = storage.load(t.value);
      if (p) {
        stopMemoPlay();
        app.loadProject(p);
      }
    }
  });
  root.addEventListener("click", async (e) => {
    const tb = e.target.closest("[data-tab]");
    if (tb) {
      tab = tb.dataset.tab;
      askArt = false;
      return draw();
    }
    const ad = e.target.closest("[data-add]");
    if (ad) {
      if (app.p.lyrics.sections.length >= 60) return toast("That is a lot of sections. Delete one to add more.");
      const id2 = newId();
      commit((p) => {
        p.lyrics.sections.push({ id: id2, type: ad.dataset.add, text: "" });
      });
      draw();
      const t = $(`[data-id="${id2}"] textarea`, root);
      if (t) {
        t.focus();
        t.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      return;
    }
    const b = e.target.closest("[data-a]");
    if (!b) return;
    const sid = b.closest("[data-id]") && b.closest("[data-id]").dataset.id;
    const mid = b.closest("[data-memo]") && b.closest("[data-memo]").dataset.memo;
    const iid = b.closest("[data-idea]") && b.closest("[data-idea]").dataset.idea;
    switch (b.dataset.a) {
      case "up":
      case "down":
        commit((p) => {
          const s = p.lyrics.sections, i = s.findIndex((x) => x.id === sid), j = i + (b.dataset.a === "up" ? -1 : 1);
          if (i >= 0 && j >= 0 && j < s.length) [s[i], s[j]] = [s[j], s[i]];
        });
        draw();
        break;
      case "rmsec": {
        const s = app.p.lyrics.sections.find((x) => x.id === sid);
        commit((p) => {
          p.lyrics.sections = p.lyrics.sections.filter((x) => x.id !== sid);
        });
        draw();
        if (s && s.text.trim()) toast("Section deleted. Undo brings it back.");
        break;
      }
      case "copy":
      case "share": {
        const p = app.p, text = `${p.name}

` + p.lyrics.sections.map((s) => `[${LYRIC_TYPES[s.type]}]
${s.text.trim()}`).join("\n\n");
        if (b.dataset.a === "share" && navigator.share) {
          try {
            await navigator.share({ title: p.name, text });
          } catch {
          }
          break;
        }
        try {
          await navigator.clipboard.writeText(text);
          toast("Lyrics copied");
        } catch {
          await shareFile(new Blob([text], { type: "text/plain" }), `${safeName(p.name)} lyrics.txt`);
        }
        break;
      }
      case "addIdea": {
        const t = $(".ly-idea textarea", root), v = t.value.trim();
        if (!v) return toast("Write your idea first.");
        storage.saveIdeas([{ id: newId(), text: v, created: Date.now() }, ...storage.ideas()].slice(0, 300));
        draw();
        break;
      }
      case "rmIdea":
        storage.saveIdeas(storage.ideas().filter((x) => x.id !== iid));
        draw();
        break;
      case "useIdea": {
        const x = storage.ideas().find((i) => i.id === iid);
        if (!x) return;
        commit((p) => {
          p.lyrics.sections.push({ id: newId(), type: "note", text: x.text });
        });
        tab = "lyrics";
        draw();
        toast(`Added to "${app.p.name}"`);
        break;
      }
      case "recMemo":
        return startMemo();
      case "stopMemo":
        return stopMemo();
      case "playMemo":
        return playMemo(mid);
      case "askMemo":
        askMemo = mid;
        draw();
        break;
      case "keepMemo":
        askMemo = null;
        draw();
        break;
      case "rmMemo": {
        const m = app.p.memos.find((x) => x.id === mid);
        if (playing === mid) stopMemoPlay();
        commit((p) => {
          p.memos = p.memos.filter((x) => x.id !== mid);
        });
        app.flushSave();
        askMemo = null;
        draw();
        if (m) {
          const keep = new Set(storage.all().flatMap(projectTakes));
          if (!keep.has(m.take)) takes.remove(m.take).catch(() => {
          });
        }
        break;
      }
      case "editArt": {
        const p = app.p;
        openArtwork({ title: p.name, design: p.artwork && p.artwork.design, onSave: (design, thumb) => {
          app.commit((q) => {
            q.artwork = { design, thumb };
          }, { silent: true });
          app.flushSave();
          sig = "";
          draw();
        } });
        break;
      }
      case "png": {
        b.disabled = true;
        const sp = $("span", b);
        sp.textContent = "Making...";
        try {
          await shareFile(await designPng(app.p.artwork.design), `${safeName(app.p.name)} cover.png`);
        } catch (err) {
          toast(err.message || "Couldn't make the picture.");
        }
        b.disabled = false;
        sp.textContent = "Save PNG";
        break;
      }
      case "askArt":
        askArt = true;
        draw();
        break;
      case "keepArt":
        askArt = false;
        draw();
        break;
      case "rmArt":
        app.commit((q) => {
          q.artwork = null;
        }, { silent: true });
        app.flushSave();
        askArt = false;
        draw();
        toast("Artwork removed. Undo brings it back.");
        break;
    }
  });
  async function startMemo() {
    recErr = "";
    const ctx = app.engine.unlock();
    const dev = storage.pref("micId", null);
    rec = createRecorder(ctx, { deviceId: dev, channels: 1 });
    try {
      await rec.open();
    } catch (e) {
      if (dev && e && (e.name === "OverconstrainedError" || e.name === "NotFoundError")) {
        rec = createRecorder(ctx, { channels: 1 });
        try {
          await rec.open();
        } catch (e2) {
          rec = null;
          recErr = micError(e2);
          return draw();
        }
      } else {
        rec = null;
        recErr = micError(e);
        return draw();
      }
    }
    rec.start();
    recT0 = performance.now();
    draw();
    const meter = () => {
      if (!rec) return;
      const t = $(".ly-rect", root), m = $(".ly-meter i", root);
      if (t) t.textContent = fmtTime((performance.now() - recT0) / 1e3);
      if (m) m.style.width = Math.min(100, Math.sqrt(rec.level()) * 120) + "%";
      if (performance.now() - recT0 > 10 * 60 * 1e3) return stopMemo();
      raf2 = requestAnimationFrame(meter);
    };
    meter();
  }
  async function stopMemo() {
    if (!rec) return;
    cancelAnimationFrame(raf2);
    const r = rec.stop();
    rec.close();
    rec = null;
    if (r.channels[0].length < r.sr * 0.4) {
      toast("That was too short to keep.");
      return draw();
    }
    try {
      const n = app.p.memos.length + 1;
      const meta2 = await takes.save({ channels: r.channels, sr: r.sr, name: `Memo ${n}`, project: app.p.id, kind: "memo" });
      commit((p) => {
        p.memos.unshift({ id: newId(), take: meta2.id, name: meta2.name, created: Date.now(), dur: meta2.dur });
      });
      app.flushSave();
      toast("Memo saved");
    } catch {
      toast("Couldn't save the memo. Your storage may be full.");
    }
    draw();
  }
  function stopMemoPlay() {
    if (src) {
      try {
        src.onended = null;
        src.stop();
      } catch {
      }
      src = null;
    }
    playing = null;
  }
  async function playMemo(id2) {
    const was = playing;
    stopMemoPlay();
    if (was === id2) return draw();
    const m = app.p.memos.find((x) => x.id === id2);
    if (!m) return;
    const ctx = app.engine.unlock();
    const buf = await takes.buffer(m.take, ctx);
    if (!buf) {
      toast("That memo's audio is missing.");
      return;
    }
    src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = () => {
      if (playing === id2) {
        playing = null;
        src = null;
        draw();
      }
    };
    src.start();
    playing = id2;
    draw();
  }
  return {
    hide() {
      stopMemoPlay();
      if (rec) stopMemo();
    },
    update() {
      const a = document.activeElement;
      if (a && root.contains(a) && /INPUT|TEXTAREA/.test(a.tagName)) return;
      const p = app.p;
      const s = [p.id, tab, JSON.stringify(p.lyrics), JSON.stringify(p.memos), p.artwork ? (p.artwork.thumb || "").length : 0, storage.ideas().length, storage.index().length, playing, !!rec, askMemo, askArt].join("|");
      if (s !== sig) {
        sig = s;
        draw();
      }
    }
  };
}

// app/js/ui/settings.js
var pref = (k, d) => storage.pref(k, d);
var setPref = (k, v) => storage.setPref(k, v);
function applyLook() {
  const h = document.documentElement;
  h.classList.toggle("bb-reduce-motion", !!pref("reduceMotion", false));
  h.classList.toggle("bb-large-text", !!pref("largeText", false));
}
var sinkOk = () => typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;
function applySink(force = false) {
  const id2 = pref("outputId", ""), ctx = app.engine && app.engine.ctx;
  if (ctx && sinkOk() && (id2 || force)) return ctx.setSinkId(id2 || "").then(() => true).catch(() => false);
  return Promise.resolve(false);
}
async function testService(url, key) {
  if (!url) return { ok: false, msg: "Add the service address first." };
  if (!/^https:\/\//i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/i.test(url)) return { ok: false, msg: "The address must start with https://" };
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 1e4);
  try {
    const r = await fetch(url, { method: "GET", headers: key ? { Authorization: "Bearer " + key } : {}, signal: ctl.signal });
    if (r.ok) return { ok: true, msg: `Connected. The service answered (${r.status}).` };
    if (r.status === 401 || r.status === 403) return { ok: false, msg: `Reached the service, but it did not accept the key (${r.status}).` };
    if (r.status === 404 || r.status === 405) return { ok: true, msg: `Reached the service (it answered ${r.status} to a test call, which is normal for many AI services).` };
    return { ok: false, msg: `Reached the service, but it answered with an error (${r.status}).` };
  } catch (e) {
    return { ok: false, msg: e && e.name === "AbortError" ? "The service took too long to answer." : "Couldn't reach it. Check the address and your connection. The service must also allow requests from this app (CORS)." };
  } finally {
    clearTimeout(t);
  }
}
function mountSettings(el2) {
  applyLook();
  const once = () => setTimeout(() => {
    if (app.engine.ctx) {
      applySink();
      document.removeEventListener("pointerdown", once);
    }
  }, 60);
  document.addEventListener("pointerdown", once);
  el2.innerHTML = '<div class="scroll-y lib lb-settings"></div>';
  const root = el2.firstChild;
  let mics2 = [], outs = [], perm = "", est = null, persisted = null, recs = null, unused = null, askClean = false, tests = {}, built = false;
  const sw = (k, label, sub = "") => `<div class="lb-row"><span><b>${label}</b>${sub ? `<small>${sub}</small>` : ""}</span><button class="lb-sw${pref(k, false) ? " on" : ""}" role="switch" aria-checked="${!!pref(k, false)}" aria-label="${label}" data-sw="${k}"><i></i></button></div>`;
  const seg = (k, opts, cur) => `<div class="seg" data-seg="${k}">${opts.map(([v, n]) => `<button data-v="${v}" class="${String(cur) === String(v) ? "on" : ""}">${n}</button>`).join("")}</div>`;
  const group = (ic, title, inner) => `<section class="lb-group"><h3>${icon(ic)}${title}</h3>${inner}</section>`;
  async function loadDevices() {
    [mics2, outs] = await Promise.all([listInputs(), sinkOk() ? listOutputs() : Promise.resolve([])]);
    try {
      if (navigator.permissions) perm = (await navigator.permissions.query({ name: "microphone" })).state;
    } catch {
      perm = "";
    }
  }
  async function loadStorage() {
    est = await storageEstimate();
    try {
      persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null;
    } catch {
      persisted = null;
    }
    try {
      const all = await takes.list(), byId = new Map(all.map((t) => [t.id, t]));
      recs = storage.all().map((p) => ({ name: p.name, bytes: projectTakes(p).reduce((s, id2) => s + (byId.has(id2) ? takeBytes(byId.get(id2)) : 0), 0) })).filter((x) => x.bytes > 0).sort((a, b) => b.bytes - a.bytes);
      unused = await unusedTakes();
    } catch {
      recs = [];
      unused = [];
    }
  }
  function draw() {
    const sr = pref("sampleRate", 0), lat = pref("latencyMs", null), ctx = app.engine.ctx;
    const estMs = ctx ? Math.round(((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1e3 + 10) : null;
    const micOpts = [["", "Default microphone"], ...mics2.filter((m) => m.id && m.id !== "default").map((m) => [m.id, m.label])];
    const outOpts = [["", "Default speaker"], ...outs.filter((m) => m.id && m.id !== "default").map((m) => [m.id, m.label])];
    const unusedBytes = (unused || []).reduce((s, t) => s + takeBytes(t), 0);
    root.innerHTML = `${pageHead("Settings", "Saved on this device")}
      ${group("mic", "Microphone and speakers", `
        <div class="lb-row"><span><b>Microphone access</b><small>${perm === "granted" ? "Allowed" : perm === "denied" ? "Blocked. Allow it in your browser or phone settings." : "Not allowed yet"}</small></span>
          ${perm === "granted" ? `<span class="lb-ok">${icon("check")}</span>` : `<button class="key" data-a="allow">${icon("mic")}Allow</button>`}</div>
        <label class="lb-field"><span>Microphone</span><select class="tsel" data-sel="micId">${micOpts.map(([v, n]) => `<option value="${esc(v)}" ${pref("micId", "") === v ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
        ${mics2.length && !mics2.some((m) => m.label && m.label !== "Microphone") ? '<p class="hint">Allow the microphone to see each one by name.</p>' : ""}
        ${sinkOk() ? `<label class="lb-field"><span>Play sound through</span><select class="tsel" data-sel="outputId">${outOpts.map(([v, n]) => `<option value="${esc(v)}" ${pref("outputId", "") === v ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : '<p class="hint lb-note">Choosing a speaker is not supported in this browser. Use your phone or computer sound settings, or plug in headphones.</p>'}
        ${sw("monitor", "Hear yourself while recording", "Headphone monitoring. Only with headphones, or the speaker feeds back into the mic.")}`)}

      ${group("wave", "Recording quality", `
        <div class="lb-field"><span>Channels</span>${seg("recChannels", [[1, "Mono"], [2, "Stereo"]], pref("recChannels", 1))}</div>
        <div class="lb-field"><span>Sample rate</span>${seg("sampleRate", [[0, "Automatic"], [44100, "44.1 kHz"], [48e3, "48 kHz"]], sr)}</div>
        <p class="hint">${ctx ? `Running at ${(ctx.sampleRate / 1e3).toFixed(1)} kHz now. ` : ""}Mono is best for one voice. A new sample rate starts the next time BiggieBeats opens.</p>`)}

      ${group("clock", "Timing and latency", `
        <div class="lb-field"><span>Audio response</span>${seg("latencyHint", [["interactive", "Fastest"], ["balanced", "Balanced"], ["playback", "Smoothest"]], pref("latencyHint", "interactive"))}</div>
        <p class="hint">Fastest feels tight on the pads. Pick Smoothest if you hear crackles. Starts the next time BiggieBeats opens.</p>
        <div class="lb-field"><span>Recording delay fix</span>${seg("latMode", [["auto", "Automatic"], ["manual", "Manual"]], lat == null ? "auto" : "manual")}</div>
        ${lat == null ? `<p class="hint">BiggieBeats measures your device and lines your vocals up with the beat${estMs ? ` (about ${estMs} ms here)` : ""}.</p>` : `<div class="field"><div class="fl">Move recordings earlier by<output>${lat} ms</output></div><div class="lb-lat"></div></div><p class="hint">If your vocals sound late, raise this. If they sound early, lower it.</p>`}`)}

      ${group("beat", "New songs", `
        <div class="lb-row"><span><b>Starting tempo</b><small>Beats per minute</small></span><div class="lb-step"><button class="key sq" data-bpm="-5" aria-label="Slower">-</button><b>${pref("defaultBpm", 120)}</b><button class="key sq" data-bpm="5" aria-label="Faster">+</button></div></div>
        <div class="lb-field"><span>Starting drum kit</span><div class="chips" data-chips="defaultKit">${Object.entries(KITS).map(([k, v]) => `<button data-v="${k}" class="${pref("defaultKit", "trap") === k ? "on" : ""}">${v.name}</button>`).join("")}</div></div>`)}

      ${group("share", "Export", `
        <div class="lb-field"><span>Format</span>${seg("exportFormat", [["wav", "WAV"], ["mp3", "MP3"]], pref("exportFormat", "wav"))}</div>
        <div class="lb-field"><span>MP3 quality</span><div class="chips" data-chips="mp3Kbps">${[128, 192, 256, 320].map((k) => `<button data-v="${k}" class="${pref("mp3Kbps", 192) === k ? "on" : ""}">${k} kbps</button>`).join("")}</div></div>
        <div class="lb-field"><span>WAV quality</span><div class="chips" data-chips="wavBits">${[16, 24].map((k) => `<button data-v="${k}" class="${pref("wavBits", 16) === k ? "on" : ""}">${k}-bit</button>`).join("")}</div></div>
        <p class="hint">Supported: WAV and MP3, plus stems as WAV files in a ZIP. M4A, AAC and FLAC are not available yet.</p>`)}

      ${group("disk", "Storage", `
        ${est ? `<div class="lb-meter"><i style="width:${Math.min(100, est.quota ? est.used / est.quota * 100 : 0).toFixed(1)}%"></i></div><p class="hint">${fmtBytes(est.used)} used${est.quota ? ` of about ${fmtBytes(est.quota)} this browser allows` : ""}.</p>` : '<p class="hint">Checking storage...</p>'}
        <div class="lb-row"><span><b>Keep my songs safe</b><small>${persisted ? "On. The browser will not clear your songs to free space." : "Asks the browser not to clear your songs when space runs low."}</small></span>${persisted ? `<span class="lb-ok">${icon("check")}</span>` : `<button class="key" data-a="persist">Turn on</button>`}</div>
        ${recs && recs.length ? `<div class="fl lb-fl">Recordings by song</div><div class="lb-recs">${recs.slice(0, 8).map((r) => `<div><span>${esc(r.name)}</span><b>${fmtBytes(r.bytes)}</b></div>`).join("")}</div>` : ""}
        ${unused && unused.length ? `<div class="lb-row"><span><b>${unused.length} unused recording${unused.length === 1 ? "" : "s"}</b><small>${fmtBytes(unusedBytes)} that no song or saved version uses</small></span>
          ${askClean ? `<span class="lb-pair"><button class="key" data-a="keepClean">Keep</button><button class="key danger" data-a="clean">Delete</button></span>` : `<button class="key" data-a="askClean">${icon("trash")}Clean up</button>`}</div>` : unused ? '<p class="hint">No unused recordings. Nice and tidy.</p>' : ""}`)}

      ${group("save", "Backups", `
        <div class="lb-field"><span>Remind me to back up</span>${seg("backupDays", [[0, "Never"], [7, "Every week"], [30, "Every month"]], pref("backupDays", 7))}</div>
        <div class="lb-row"><span><b>Last backup</b><small>${pref("lastBackup", 0) ? new Date(pref("lastBackup", 0)).toLocaleDateString(void 0, { month: "short", day: "numeric", year: "numeric" }) : "Never"}</small></span><button class="key" data-a="backups">${icon("folder")}Backups</button></div>`)}

      ${group("sparkle", "AI services", `
        <div class="callout">${icon("info")}<div><b>Optional, and for grown-ups to set up.</b> Sing-to-Beat works on this device without any service. If you connect an AI service, its address and key are saved only in this browser, where anyone using this device could see them. A small server that keeps the key private (a proxy) is safer. The README explains how.</div></div>
        ${["ai", "img"].map((k) => `<div class="lb-ai" data-ai="${k}">
          <div class="fl lb-fl">${k === "ai" ? "Music AI (Sing-to-Beat)" : "Image AI (artwork)"}</div>
          <input class="tinput" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://your-proxy.example.com/${k === "ai" ? "music" : "images"}" value="${esc(pref(k + "Endpoint", ""))}" data-in="${k}Endpoint" aria-label="${k === "ai" ? "Music" : "Image"} AI address">
          <input class="tinput" type="password" autocomplete="off" placeholder="Key (leave empty if your proxy holds it)" value="${esc(pref(k + "Key", ""))}" data-in="${k}Key" aria-label="${k === "ai" ? "Music" : "Image"} AI key">
          <div class="lb-pair"><button class="key" data-test="${k}">${icon("cloud")}Test connection</button>${pref(k + "Endpoint", "") ? `<button class="key danger" data-clear="${k}">Remove</button>` : ""}</div>
          ${tests[k] ? `<p class="hint lb-test ${tests[k].ok ? "ok" : "bad"}">${tests[k].busy ? "Testing..." : esc(tests[k].msg)}</p>` : `<p class="hint">${pref(k + "Endpoint", "") ? "Saved." : "Not connected."}</p>`}
        </div>`).join("")}`)}

      ${group("sliders", "Display", `
        ${sw("reduceMotion", "Reduce motion", "Fewer animations and slides")}
        ${sw("largeText", "Larger text", "Bigger words on the pages and menus")}
        <p class="hint">BiggieBeats keeps its dark studio look, which is easy on the eyes in a dim room.</p>`)}

      <p class="hint lb-about">BiggieBeats 2.0. Your songs stay on this device unless you back them up or export them.</p>`;
    const latEl = $(".lb-lat", root);
    if (latEl) slider(latEl, { get: () => pref("latencyMs", 0) / 400, set: (v) => {
      const ms = Math.round(v * 80) * 5;
      setPref("latencyMs", ms);
      const o = latEl.parentNode.querySelector("output");
      if (o) o.textContent = ms + " ms";
    } });
  }
  async function refresh() {
    await Promise.all([loadDevices(), loadStorage()]);
    if (app.ui.section === "settings") draw();
  }
  root.addEventListener("change", async (e) => {
    const s = e.target.closest("[data-sel]");
    if (s) {
      setPref(s.dataset.sel, s.value || null);
      if (s.dataset.sel === "outputId") {
        setPref("outputId", s.value);
        toast(await applySink(true) ? "Speaker changed" : app.engine.ctx ? "Couldn't switch to that speaker" : "Saved. It takes effect when sound starts.");
      } else toast("Microphone saved");
    }
    const inp = e.target.closest("[data-in]");
    if (inp) {
      setPref(inp.dataset.in, inp.value.trim());
      const k = inp.dataset.in.replace(/Endpoint|Key/, ""), h = inp.closest(".lb-ai").querySelector(".hint");
      tests[k] = null;
      if (h) {
        h.className = "hint";
        h.textContent = pref(k + "Endpoint", "") ? "Saved." : "Not connected.";
      }
    }
  });
  root.addEventListener("click", async (e) => {
    const t = e.target.closest("[data-sw]");
    if (t) {
      const k = t.dataset.sw;
      setPref(k, !pref(k, false));
      applyLook();
      return draw();
    }
    const sg = e.target.closest("[data-seg] button");
    if (sg) {
      const k = sg.parentNode.dataset.seg, v = sg.dataset.v;
      if (k === "latMode") setPref("latencyMs", v === "auto" ? null : pref("latencyMs", null) ?? 0);
      else setPref(k, /^\d+$/.test(v) ? +v : v);
      if (k === "sampleRate" || k === "latencyHint") toast("Saved. It starts the next time BiggieBeats opens.");
      return draw();
    }
    const ch = e.target.closest("[data-chips] button");
    if (ch) {
      const k = ch.parentNode.dataset.chips, v = ch.dataset.v;
      setPref(k, /^\d+$/.test(v) ? +v : v);
      return draw();
    }
    const bp = e.target.closest("[data-bpm]");
    if (bp) {
      setPref("defaultBpm", Math.max(60, Math.min(200, pref("defaultBpm", 120) + +bp.dataset.bpm)));
      return draw();
    }
    const ts = e.target.closest("[data-test]");
    if (ts) {
      const k = ts.dataset.test, box = ts.closest(".lb-ai");
      $$("[data-in]", box).forEach((i) => setPref(i.dataset.in, i.value.trim()));
      tests[k] = { busy: true, ok: true };
      draw();
      tests[k] = await testService(pref(k + "Endpoint", ""), pref(k + "Key", ""));
      return draw();
    }
    const cl = e.target.closest("[data-clear]");
    if (cl) {
      const k = cl.dataset.clear;
      setPref(k + "Endpoint", "");
      setPref(k + "Key", "");
      tests[k] = null;
      toast("Removed");
      return draw();
    }
    const b = e.target.closest("[data-a]");
    if (!b) return;
    switch (b.dataset.a) {
      case "allow": {
        try {
          const s = await openMicStream({ audio: true });
          s.getTracks().forEach((x) => x.stop());
          toast("Microphone allowed");
        } catch (err) {
          toast(micError(err));
        }
        await refresh();
        break;
      }
      case "persist": {
        const ok = await requestPersist();
        toast(ok ? "Your songs are protected" : "The browser said no. Installing BiggieBeats to your home screen usually helps.");
        await refresh();
        break;
      }
      case "askClean":
        askClean = true;
        draw();
        break;
      case "keepClean":
        askClean = false;
        draw();
        break;
      case "clean": {
        b.disabled = true;
        let n = 0;
        for (const t2 of unused || []) {
          try {
            await takes.remove(t2.id);
            n++;
          } catch {
          }
        }
        askClean = false;
        toast(`Deleted ${n} unused recording${n === 1 ? "" : "s"}`);
        await refresh();
        break;
      }
      case "backups":
        app.go("projects");
        break;
    }
  });
  if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener("devicechange", () => {
    if (app.ui.section === "settings") refresh();
  });
  return {
    show() {
      refresh();
    },
    update() {
      if (!built) {
        built = true;
        draw();
        refresh();
        return;
      }
      const a = document.activeElement;
      if (a && root.contains(a) && a.tagName === "INPUT") return;
    }
  };
}

// app/js/ui/guide.js
var BODY = `
  <section class="gd-sec" id="gd-start"><div class="tag" style="--c:var(--grn)">Get started</div>
  <h2>Put it on your phone first</h2>
  <ol>
    <li>Open the BiggieBeats link in <b>Safari</b>.</li>
    <li>Tap <b>Share</b>, then <b>Add to Home Screen</b>.</li>
    <li>From now on, open BiggieBeats from its icon. That keeps your songs safe, because iPhone can clear data for websites in a normal tab.</li>
  </ol>
  <h3>Finding your way around</h3>
  <ul>
    <li>The bar at the bottom has <b>Home</b>, <b>Beat</b>, <b>Studio</b>, <b>Sing</b> and <b>More</b>. More has everything else: My Songs, My Albums, Sound Library, Projects, Lyrics and Artwork, Settings, and this guide (How to use).</li>
    <li>At the top you will see the song name (tap it to switch songs), <b>Play</b>, <b>Record</b>, the tempo and key, <b>Undo</b> and <b>Redo</b>, and <b>Export</b> (the share arrow).</li>
    <li>Everything saves by itself as you work. You never need a Save button.</li>
  </ul>
  <div class="tip"><p><b>Use headphones when you record.</b> They keep the beat out of your vocal, so it sounds clean.</p></div></section>
  <section class="gd-sec" id="gd-beat"><div class="row">
    <div>
      <div class="tag" style="--c:var(--red)">Beat Maker</div>
      <h2>Make a beat</h2><button class="key gd-go" data-go="beat" data-sub="beat">${icon("play")}Open the Beat Maker</button>
      <ol>
        <li>Tap <b>Beat</b> in the bottom bar. The tabs across the top are <b>Beat</b>, <b>Pads</b>, <b>Keys</b>, <b>Mix</b> and <b>Song</b>.</li>
        <li>Pick a sound at the top (Kick, Snare, Clap, Hi-Hat, 808 and more).</li>
        <li>Tap the 16 squares to turn steps on and off. Drag across them to paint a whole row.</li>
        <li>Hold a step to change its note, how hard it hits, or add a roll.</li>
        <li>Press <b>Play</b> to hear it loop. Stuck? Tap <b>Inspire</b> for a fresh idea, then Undo if you don't like it.</li>
      </ol>
      <p><b>A, B, C and D</b> are four patterns. Make a verse beat in A and a bigger chorus beat in B. The <b>Pads</b> tab lets you play the sounds live with your fingers.</p>
      <p>The <b>Song</b> tab puts your patterns in order (like A, A, B, B) so the beat changes as the song goes. Turn on <b>Play the song</b> to hear the whole thing.</p>
    </div>
    <figure class="phone"><img src="guide-beat.webp" loading="lazy" width="390" height="844" alt="The Beat Maker with 16 step pads, track buttons and pattern buttons A to D"></figure>
  </div></section>
  <section class="gd-sec" id="gd-keys"><div class="row">
    <div>
      <div class="tag" style="--c:var(--blu)">Instruments</div>
      <h2>Add piano, guitar, bass and more</h2><button class="key gd-go" data-go="beat" data-sub="keys">${icon("play")}Open Keys</button>
      <p>The <b>Keys</b> tab adds real instruments: grand piano, electric piano, acoustic and electric guitar, bass, 808, strings, organ, bells, pads, synths, and more.</p>
      <ol>
        <li>Tap <b>Add instrument</b> and pick one. You can hear each one before you choose.</li>
        <li>In the piano roll, tap to add a note. Drag a note to move it, drag its right edge to make it longer, and tap it again to remove it.</li>
        <li>The shaded rows are the notes that fit your song's key, so it's hard to sound wrong.</li>
      </ol>
      <p>Don't know any chords? Tap <b>Quick start: chords and bass</b>. The writing helpers (Chords, Bassline, and a melody idea) write real notes you can then change.</p>
      <div class="tip" style="--c:var(--blu)"><p><b>Click</b> turns on a metronome so you can stay in time.</p></div>
    </div>
    <figure class="phone"><img src="guide-keys.webp" loading="lazy" width="390" height="844" alt="The piano roll with bass and acoustic guitar tracks"></figure>
  </div></section>
  <section class="gd-sec" id="gd-sing"><div class="row two">
    <div>
      <div class="tag" style="--c:var(--yel)">Sing-to-Beat</div>
      <h2>Sing first. Get a beat built around you.</h2><button class="key gd-go" data-go="sing">${icon("play")}Open Sing-to-Beat</button>
      <ol>
        <li>Tap <b>Sing</b> in the bottom bar.</li>
        <li>Tap the big mic and sing your melody with nothing playing. <b>Count-in 3, 2, 1</b> gives you a moment to get ready. Tap <b>Done</b> when you're finished. You can also import a recording instead.</li>
        <li>BiggieBeats listens and shows what it heard: your notes, the key, the tempo, your phrases, and which parts sound like a verse or chorus.</li>
        <li>Tap <b>Listen</b> to hear your voice with the new beat.</li>
      </ol>
      <h3>Make it yours</h3>
      <ul>
        <li><b>New idea</b> writes a different beat for the same singing.</li>
        <li>Pick a style: Christian Pop, Christian Hip-Hop, Worship, Upbeat, Chill, Acoustic or Modern Pop.</li>
        <li>Change the energy, the instrument for each part, the feel (half-time or double-time), the tempo, or tap any bar to change its chord.</li>
        <li><b>Edit in Beat Maker</b> or <b>Open in Studio</b> to keep working on it. Your original vocal is never changed.</li>
      </ul>
      <div class="tip honest"><p><b>How it works:</b> Sing-to-Beat runs right on your phone. It measures your singing and writes an original beat using music rules and the built-in instruments. It is not a cloud AI, and nothing is uploaded.</p></div>
    </div>
    <figure class="phone"><img src="guide-sing-result.webp" loading="lazy" width="390" height="844" alt="Sing-to-Beat results showing the notes, key G major, tempo 96 BPM and mood"><figcaption>What it heard</figcaption></figure>
    <figure class="phone"><img src="guide-sing-controls.webp" loading="lazy" width="390" height="844" alt="Sing-to-Beat controls for instruments and chords per bar"><figcaption>Change parts and chords</figcaption></figure>
  </div></section>
  <section class="gd-sec" id="gd-studio"><div class="row">
    <div>
      <div class="tag" style="--c:var(--pnk)">Recording Studio</div>
      <h2>Record your vocals</h2><button class="key gd-go" data-go="studio">${icon("play")}Open the Studio</button>
      <ol>
        <li>Put on headphones and tap <b>Studio</b>.</li>
        <li>Choose <b>Play the beat</b> to record over your beat, or turn it off to record with nothing playing. <b>Count-in</b> gives you one bar before it starts.</li>
        <li>Tap <b>Record</b>. Tap <b>Pause</b> to take a breath, and <b>Stop</b> when you're done.</li>
        <li>Your take shows up as a clip on the timeline. Record again in the same spot to make another take, then pick the best one.</li>
      </ol>
      <ul>
        <li>Drag a clip to move it. Drag its edges to trim it. <b>Snap</b> keeps clips on the beat.</li>
        <li><b>Track</b> adds more vocal tracks: double, harmony, or background vocals.</li>
        <li><b>Import</b> brings in an audio file from your phone.</li>
        <li><b>Hear myself</b> plays your voice in your headphones while you record.</li>
      </ul>
      <h3>Make your voice sound pro</h3>
      <p>Tap <b>Sound</b> on a track for reverb, echo, EQ, compression, pitch fix (keeps you in key), noise fix (removes hiss), and doubling (a thicker, wider voice).</p>
    </div>
    <figure class="phone"><img src="guide-studio.webp" loading="lazy" width="390" height="844" alt="The Recording Studio with a Lead vocal track and its clips on the timeline"></figure>
  </div></section>
  <section class="gd-sec" id="gd-mix"><div class="row">
    <div>
      <div class="tag" style="--c:var(--vio)">Mixing</div>
      <h2>Balance everything</h2><button class="key gd-go" data-go="beat" data-sub="mix">${icon("play")}Open the Mixer</button>
      <ul>
        <li>Open <b>Beat</b>, then the <b>Mix</b> tab.</li>
        <li>Each sound and track has a fader for volume, a knob for left or right (pan), and <b>M</b> to mute or <b>S</b> to solo.</li>
        <li><b>Music</b> and <b>Vocals</b> move the whole beat or all your vocals at once.</li>
        <li>The knobs at the top add reverb, delay, punch and tone to the whole song.</li>
      </ul>
      <div class="tip" style="--c:var(--vio)"><p><b>Good mix trick:</b> your voice should be easy to understand. If it gets lost, turn Music down a little instead of turning Vocals up.</p></div>
    </div>
    <figure class="phone"><img src="guide-mix.webp" loading="lazy" width="390" height="844" alt="The mixer with faders, pan knobs and Music and Vocals sliders"></figure>
  </div></section>
  <section class="gd-sec" id="gd-export"><div class="row">
    <div>
      <div class="tag" style="--c:var(--grn)">Save and share</div>
      <h2>Export your song</h2><button class="key gd-go" data-go="@export">${icon("play")}Open Export</button>
      <ol>
        <li>Tap the <b>Export</b> arrow at the top right.</li>
        <li>Choose what to export: <b>Full song</b>, <b>Instrumental</b> (no vocals), <b>Vocals only</b>, or <b>Stems</b> (each part as its own file in a zip).</li>
        <li>Choose <b>WAV</b> (best quality) or <b>MP3</b> (smaller files).</li>
        <li>Tap Export, then <b>Save to phone</b>, then <b>Save to Files</b> or AirDrop.</li>
      </ol>
      <p>Your song stays in the app so you can keep editing it after you export.</p>
    </div>
    <figure class="phone"><img src="guide-export.webp" loading="lazy" width="390" height="844" alt="The Export sheet with Full song, Instrumental, Vocals only and Stems options"></figure>
  </div></section>
  <section class="gd-sec" id="gd-songs"><div class="row two">
    <div>
      <div class="tag" style="--c:var(--blu)">Songs, albums and backups</div>
      <h2>Keep your music organized</h2><button class="key gd-go" data-go="songs">${icon("play")}Open My Songs</button>
      <ul>
        <li><b>My Songs</b>: play, rename, copy, delete, favorite with the heart, search, and mark a song Draft or Finished. The three dots open everything else.</li>
        <li><b>My Albums</b>: make an album, EP or single, add songs, put them in order, and give it a title, release date and cover art.</li>
        <li><b>Projects</b>: <b>Save</b> a version before a big change, and go back to it later if you need to. BiggieBeats also saves one every 5 minutes while you work.</li>
      </ul>
      <div class="tip"><p><b>Back up every week.</b> In Projects, tap <b>Back up now</b>. It saves every song, recording and cover into one file. Keep it in Files or Google Drive. <b>Restore</b> brings it all back, even on a new phone.</p></div>
    </div>
    <figure class="phone"><img src="guide-songs.webp" loading="lazy" width="390" height="844" alt="My Songs list with search, filters and favorites"><figcaption>My Songs</figcaption></figure>
    <figure class="phone"><img src="guide-projects.webp" loading="lazy" width="390" height="844" alt="Projects page with Back up now, Restore and saved versions"><figcaption>Projects and backups</figcaption></figure>
  </div></section>
  <section class="gd-sec" id="gd-lyrics"><div class="row two">
    <div>
      <div class="tag" style="--c:var(--pnk)">Lyrics and artwork</div>
      <h2>Write it down, then make the cover</h2><button class="key gd-go" data-go="lyrics">${icon("play")}Open Lyrics & Artwork</button>
      <ul>
        <li><b>Lyrics</b>: add a Verse, Chorus, Pre-chorus, Bridge, Hook, Intro or Outro and write in each one. Move parts up and down as the song takes shape.</li>
        <li><b>Ideas</b>: a notebook for lines and song ideas, shared by all your songs.</li>
        <li><b>Voice memos</b>: hum a melody or say a line before you forget it.</li>
        <li><b>Artwork</b>: tap <b>Make artwork</b> to design your cover with colors, photos, text, shapes and graphics. <b>Save PNG</b> gives you a 3000 x 3000 image, the size music services ask for.</li>
      </ul>
    </div>
    <figure class="phone"><img src="guide-lyrics.webp" loading="lazy" width="390" height="844" alt="The lyrics notebook with a verse and a chorus"><figcaption>Lyrics</figcaption></figure>
    <figure class="phone"><img src="guide-artwork.webp" loading="lazy" width="390" height="844" alt="Artwork tab with a cover preview, Make artwork and Save PNG"><figcaption>Cover art</figcaption></figure>
  </div></section>
  <section class="gd-sec" id="gd-settings"><div class="row">
    <div>
      <div class="tag" style="--c:var(--ink2)">Settings and sounds</div>
      <h2>Set it up your way</h2><button class="key gd-go" data-go="settings">${icon("play")}Open Settings</button>
      <ul>
        <li><b>Microphone</b>: tap <b>Allow</b> once, then pick which mic to use.</li>
        <li><b>Hear yourself while recording</b>: turn on only with headphones.</li>
        <li><b>Timing and latency</b>: if your vocals land a little late, set the <b>Recording delay fix</b> here.</li>
        <li><b>Starting tempo and kit</b> for new songs, export choices, storage, backup reminders, Reduce motion and Larger text.</li>
      </ul>
      <p>The <b>Sound Library</b> (under More) lets you preview every instrument, drum sound, loop and sound effect, and import your own sounds.</p>
    </div>
    <figure class="phone"><img src="guide-settings.webp" loading="lazy" width="390" height="844" alt="Settings page with microphone and recording quality options"></figure>
  </div></section>
  <section class="gd-sec" id="gd-fix"><div class="tag" style="--c:var(--red)">Fix it fast</div>
  <h2>If something goes wrong</h2>
  <div class="fix">
    <div><h3>No sound</h3><p>Turn the volume up. If it's still quiet, check that headphones or a speaker aren't connected somewhere else, then tap Play again.</p></div>
    <div><h3>The mic won't start</h3><p>Go to the iPhone's Settings, find Safari (or BiggieBeats), and allow the Microphone. Then close BiggieBeats all the way and open it again.</p></div>
    <div><h3>The beat is in my recording</h3><p>Wear headphones while you record, and keep Hear myself off if you're not wearing them.</p></div>
    <div><h3>My vocal is a little late</h3><p>In Settings, under Timing and latency, set the Recording delay fix. You can also drag the clip in the Studio to line it up.</p></div>
    <div><h3>An update isn't showing</h3><p>Close BiggieBeats all the way (swipe it up) and open it again. Updates load in the background and show up the next time.</p></div>
    <div><h3>I want my songs on a new phone</h3><p>On the old phone: Projects, then Back up now. On the new phone: Projects, then Restore, and pick that file.</p></div>
  </div></section>
`;
function mountGuide(el2) {
  el2.innerHTML = `<div class="scroll-y guide">${pageHead("How to use BiggieBeats", "Every part of the app, one screen at a time.")}
    <div class="chips gd-chips"><button data-jump="gd-start">Get started</button><button data-jump="gd-beat">Beats</button><button data-jump="gd-keys">Instruments</button><button data-jump="gd-sing">Sing-to-Beat</button><button data-jump="gd-studio">Recording</button><button data-jump="gd-mix">Mixing</button><button data-jump="gd-export">Save and share</button><button data-jump="gd-songs">Songs and albums</button><button data-jump="gd-lyrics">Lyrics and art</button><button data-jump="gd-settings">Settings</button><button data-jump="gd-fix">Fix it fast</button></div>${BODY}
    <p class="gd-end">Have fun, keep creating, and make something that sounds like you.</p></div>`;
  const sc = el2.querySelector(".scroll-y");
  el2.addEventListener("click", (e) => {
    const j = e.target.closest("[data-jump]");
    if (j) {
      const t = el2.querySelector("#" + j.dataset.jump);
      if (t) sc.scrollTo({ top: t.offsetTop - 8, behavior: "smooth" });
      return;
    }
    const g = e.target.closest("[data-go]");
    if (!g) return;
    if (g.dataset.go === "@export") return app.openSheet("export");
    app.go(g.dataset.go, g.dataset.sub);
  });
  return { update() {
  } };
}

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
app.ui.tab = BEAT_TABS.includes(storage.pref("tab", "beat")) ? storage.pref("tab", "beat") : "beat";
app.ui.section = SECTION[storage.pref("section", "home")] ? storage.pref("section", "home") : "home";
app.recHandlers = {};
app.soundName = (id2) => soundNames.get(id2) || "Your sound";
app.refreshSounds = async () => {
  (await sounds.list()).forEach((s) => soundNames.set(s.id, s.name));
};
app.engine = createEngine({
  getProject: () => app.p,
  getPlayPattern: () => app.ui.pattern,
  getContextOptions: () => ({ latencyHint: storage.pref("latencyHint", "interactive"), sampleRate: storage.pref("sampleRate", 0) || void 0 })
});
app.audioLayer = app.engine.addLayer(createAudioLayer());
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
  if (app.recHandlers[app.ui.section]) return app.recHandlers[app.ui.section]();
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
  el.rec.classList.toggle("on", app.ui.rec || !!app.ui.recording);
  el.bpm.textContent = p.bpm;
  el.meta1.textContent = KITS[p.kit].name + (p.songMode ? ", song" : "");
  el.meta2.textContent = keyName2(p) + (p.swing > 0.01 ? `, swing ${Math.round(50 + p.swing * 50)}%` : "");
}
var views = {
  beat: mountBeat($("#v-beat")),
  pads: mountPads($("#v-pads")),
  mix: mountMix($("#v-mix")),
  song: mountSong($("#v-song")),
  keys: mountKeys($("#v-keys")),
  home: mountHome($("#v-home")),
  songs: mountSongs($("#v-songs")),
  albums: mountAlbums($("#v-albums")),
  studio: mountStudio($("#v-studio")),
  sing: mountSing($("#v-sing")),
  sounds: mountSounds($("#v-sounds")),
  projects: mountProjects($("#v-projects")),
  lyrics: mountLyrics($("#v-lyrics")),
  settings: mountSettings($("#v-settings")),
  guide: mountGuide($("#v-guide"))
};
app.views = views;
globalThis.BiggieBeats = app;
var viewId = () => app.ui.section === "beat" ? app.ui.tab : app.ui.section;
var lastView = null;
app.render = () => {
  const sec = app.ui.section, vid = viewId();
  document.body.dataset.sec = sec;
  $("#bar").classList.toggle("hidden", !SECTION[sec].workspace);
  paintHeader();
  $$("#subtabs button").forEach((b) => b.classList.toggle("on", b.dataset.sub === app.ui.tab));
  $$("[data-nav]").forEach((b) => b.classList.toggle("on", b.dataset.nav === sec || b.dataset.nav === "more" && !BOTTOM.includes(sec)));
  if (vid !== lastView) {
    $$(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + vid));
    if (lastView && views[lastView].hide) views[lastView].hide();
    if (views[vid].show) views[vid].show();
    lastView = vid;
  }
  views[vid].update();
};
app.go = (sec, sub) => {
  if (!SECTION[sec]) return;
  if (sec === "beat" && sub && BEAT_TABS.includes(sub)) {
    app.ui.tab = sub;
    storage.setPref("tab", sub);
  }
  app.ui.section = sec;
  storage.setPref("section", sec);
  if (app.sheetName) closeSheet();
  app.render();
  const v = $("#v-" + viewId());
  const sc = v && v.querySelector(".scroll-y");
  if (sc && sec !== "beat") sc.scrollTop = 0;
};
app.setTab = (t) => app.go("beat", t);
app.newSong = (opts = {}) => {
  const p = newProject({ name: opts.name || "Untitled Song", bpm: storage.pref("defaultBpm", 120), kit: storage.pref("defaultKit", "trap") });
  app.loadProject(p);
  if (opts.go) app.go(opts.go);
  return p;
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
$("#tabs").innerHTML = BOTTOM.map((id2) => `<button class="tab" data-nav="${id2}">${icon(SECTION[id2].icon)}${SECTION[id2].short || SECTION[id2].label}</button>`).join("") + `<button class="tab" data-nav="more">${icon("grid")}More</button>`;
$("#side").innerHTML = `<div class="side-brand">${MARK}<b>Biggie<span>Beats</span></b></div>` + SECTIONS.map((s) => `<button class="snav" data-nav="${s.id}">${icon(s.icon)}<span>${s.label}</span></button>`).join("");
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nav]");
  if (!n) return;
  if (n.dataset.nav === "more") app.openSheet("more");
  else app.go(n.dataset.nav);
});
$("#subtabs").addEventListener("click", (e) => {
  const b = e.target.closest("[data-sub]");
  if (b) app.go("beat", b.dataset.sub);
});
SHEETS.more = (b) => {
  b.innerHTML = `<div class="moregrid">${SECTIONS.map((s) => `<button data-go="${s.id}" class="${s.id === app.ui.section ? "on" : ""}">${icon(s.icon)}<span>${s.label}</span></button>`).join("")}</div>`;
  b.onclick = (e) => {
    const x = e.target.closest("[data-go]");
    if (x) app.go(x.dataset.go);
  };
  return { title: "Go to" };
};
SHEETS.newsong = (b) => {
  b.innerHTML = `<div class="field"><div class="fl">Song name</div><input class="tinput" maxlength="40" placeholder="Untitled Song" aria-label="Song name"></div>
    <div class="fl" style="font-size:14px;font-weight:600;color:var(--ink2);margin:16px 0 8px">How do you want to start?</div>
    <div class="newgrid">
      <button data-go="beat">${icon("beat")}<b>Make a beat</b><small>Drums, 808, keys and instruments</small></button>
      <button data-go="studio">${icon("mic")}<b>Record vocals</b><small>Sing or rap over a beat, or with nothing</small></button>
      <button data-go="sing">${icon("sparkle")}<b>Sing-to-Beat</b><small>Sing first, then get a beat built around you</small></button>
      <button data-go="lyrics">${icon("pen")}<b>Write lyrics</b><small>Start with words and ideas</small></button>
    </div>`;
  b.onclick = (e) => {
    const x = e.target.closest("[data-go]");
    if (!x) return;
    const name = b.querySelector("input").value.trim();
    app.newSong({ name: name || "Untitled Song", go: x.dataset.go });
  };
  return { title: "New song" };
};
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
