// Generates apps/mobile/assets/sounds/new_order.wav: a short, friendly two-tone chime
// (like a shop door bell), played when a cook receives a new order.
// Run: node scripts/make-order-sound.mjs   (no dependencies; plain 16-bit PCM WAV)
import fs from 'node:fs';
import path from 'node:path';

const rate = 22050;
const notes = [
  { freq: 880, start: 0.0, dur: 0.35 },   // A5
  { freq: 1318.5, start: 0.18, dur: 0.6 }, // E6
];
const total = 0.85;
const samples = new Int16Array(Math.floor(rate * total));

for (const n of notes) {
  const begin = Math.floor(n.start * rate);
  const len = Math.floor(n.dur * rate);
  for (let i = 0; i < len && begin + i < samples.length; i++) {
    const t = i / rate;
    const envelope = Math.min(1, t / 0.01) * Math.exp(-4 * t); // quick attack, bell-like decay
    const v = Math.sin(2 * Math.PI * n.freq * t) * envelope * 0.45;
    samples[begin + i] = Math.max(-32767, Math.min(32767, samples[begin + i] + v * 32767));
  }
}

const data = Buffer.from(samples.buffer);
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16); // PCM chunk size
header.writeUInt16LE(1, 20); // PCM
header.writeUInt16LE(1, 22); // mono
header.writeUInt32LE(rate, 24);
header.writeUInt32LE(rate * 2, 28); // byte rate
header.writeUInt16LE(2, 32); // block align
header.writeUInt16LE(16, 34); // bits per sample
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

const out = path.join(import.meta.dirname, '..', 'apps', 'mobile', 'assets', 'sounds', 'new_order.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([header, data]));
console.log(`wrote ${out} (${(header.length + data.length) / 1000} KB)`);
