// Synthesize a small deterministic SFX + music kit as 16-bit WAVs into public/sfx/
const fs = require("fs");
const path = require("path");
const SR = 44100;
const out = path.join(__dirname, "..", "public", "sfx");
fs.mkdirSync(out, { recursive: true });

let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

function writeWav(name, samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVE", 8); buf.write("fmt ", 12); buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.max(-1, Math.min(1, s)) * 32767 | 0, 44 + i * 2));
  fs.writeFileSync(path.join(out, name), buf);
}

// Whoosh: filtered noise with swelling envelope
{
  const n = Math.round(SR * 0.45); const s = new Array(n); let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n; const env = Math.sin(Math.PI * Math.pow(t, 0.7));
    const a = 0.02 + 0.25 * t; lp += a * (rnd() - lp);
    s[i] = lp * env * 1.6;
  }
  writeWav("whoosh.wav", s);
}
// Pop: pitch-drop sine
{
  const n = Math.round(SR * 0.18); const s = new Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; const f = 900 * Math.exp(-t * 25) + 220;
    ph += (2 * Math.PI * f) / SR; s[i] = Math.sin(ph) * Math.exp(-t * 22) * 0.7;
  }
  writeWav("pop.wav", s);
}
// Hit: deep sine thump + noise click
{
  const n = Math.round(SR * 0.7); const s = new Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; const f = 110 * Math.exp(-t * 6) + 42;
    ph += (2 * Math.PI * f) / SR;
    s[i] = Math.sin(ph) * Math.exp(-t * 4.5) * 0.95 + rnd() * Math.exp(-t * 80) * 0.25;
  }
  writeWav("hit.wav", s);
}
// Horn: two detuned square-ish tones (car horn "beep beep")
{
  const n = Math.round(SR * 0.6); const s = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR; const on = (t < 0.16) || (t > 0.24 && t < 0.5);
    const v = Math.tanh(3 * (Math.sin(2 * Math.PI * 415 * t) + Math.sin(2 * Math.PI * 523 * t)));
    s[i] = on ? v * 0.22 : 0;
  }
  writeWav("horn.wav", s);
}
// Music bed: 120 BPM, kick on beats, hats offbeat, soft bass pad. 22 seconds.
{
  const bpm = 120, beat = 60 / bpm, dur = 40; const n = SR * dur; const s = new Float32Array(n);
  const roots = [55, 55, 49, 41.2]; // A, A, G, E (bass, per bar)
  for (let i = 0; i < n; i++) {
    const t = i / SR; const bt = t % beat; const bar = Math.floor(t / (beat * 4)) % 4;
    const kf = 60 * Math.exp(-bt * 30) + 45;
    const kick = Math.sin(2 * Math.PI * kf * bt) * Math.exp(-bt * 9) * 0.8;
    const ot = (t + beat / 2) % beat; const hat = rnd() * Math.exp(-ot * 60) * 0.12;
    const r = roots[bar];
    const bass = (Math.sin(2 * Math.PI * r * t) + 0.5 * Math.sin(2 * Math.PI * r * 2.003 * t)) * 0.18 * (0.6 + 0.4 * Math.exp(-bt * 3));
    const pad = (Math.sin(2 * Math.PI * r * 4 * t) + Math.sin(2 * Math.PI * r * 4.997 * t) + Math.sin(2 * Math.PI * r * 6.01 * t)) * 0.035;
    const fade = Math.min(1, t / 0.3, (dur - t) / 1.5);
    s[i] = (kick + hat + bass + pad) * fade * 0.8;
  }
  writeWav("music.wav", Array.from(s));
}
console.log("sfx written to", out);
// Crash: noise burst + low thump + metallic ring
{
  const n = Math.round(SR * 0.9); const s = new Array(n); let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; const f = 80 * Math.exp(-t * 5) + 35; ph += (2 * Math.PI * f) / SR;
    const ring = Math.sin(2 * Math.PI * 1730 * t) * Math.exp(-t * 9) * 0.12 + Math.sin(2 * Math.PI * 2390 * t) * Math.exp(-t * 11) * 0.08;
    s[i] = rnd() * Math.exp(-t * 14) * 0.7 + Math.sin(ph) * Math.exp(-t * 4) * 0.8 + ring;
  }
  writeWav("crash.wav", s);
}
// Tick: short click for the question countdown
{
  const n = Math.round(SR * 0.05); const s = new Array(n);
  for (let i = 0; i < n; i++) { const t = i / SR; s[i] = Math.sin(2 * Math.PI * 2000 * t) * Math.exp(-t * 120) * 0.5; }
  writeWav("tick.wav", s);
}
