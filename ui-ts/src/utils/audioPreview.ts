// Audio helpers for the Add > Audio tab: synthesized sample music (real WAV
// data URLs so Mark Beats can decode them), uploads, recording and TTS.

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
}

/** Encodes mono float samples (-1..1) as a 16-bit PCM WAV data URL. */
export function encodeWavDataUrl(samples: Float32Array, sampleRate: number): string {
  const bytes = samples.length * 2;
  const buf = new ArrayBuffer(44 + bytes);
  const view = new DataView(buf);
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, bytes, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const u8 = new Uint8Array(buf);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < u8.length; i += chunk) {
    binary += String.fromCharCode(...u8.subarray(i, i + chunk));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export type SampleMusicId = 'lofi' | 'synth' | 'ambient';

export const SAMPLE_MUSIC: { id: SampleMusicId; name: string; subtitle: string; bpm: number; seconds: number }[] = [
  { id: 'lofi', name: 'Lo-fi Beat', subtitle: 'Warm chords & kick · 96 BPM', bpm: 96, seconds: 6.4 },
  { id: 'synth', name: 'Synth Pulse', subtitle: 'Arpeggio & snare · 120 BPM', bpm: 120, seconds: 5 },
  { id: 'ambient', name: 'Ambient Drift', subtitle: 'Soft pad · 72 BPM', bpm: 72, seconds: 8 },
];

/** Builds a short loop in code and returns it as a WAV data URL. */
export function synthesizeSampleMusic(id: SampleMusicId): { dataUrl: string; seconds: number; bpm: number } {
  const meta = SAMPLE_MUSIC.find((m) => m.id === id) ?? SAMPLE_MUSIC[0];
  const sr = 16000;
  const seconds = meta.seconds;
  const n = Math.floor(sr * seconds);
  const out = new Float32Array(n);
  const beat = 60 / meta.bpm;
  const env = (t: number, atk: number, dec: number) => {
    if (t < 0) return 0;
    if (t < atk) return t / atk;
    return Math.max(0, Math.exp(-(t - atk) / dec));
  };
  const chordRoots = id === 'lofi' ? [220, 174.61, 196, 164.81] : id === 'synth' ? [261.63, 293.66, 329.63, 392] : [130.81, 146.83, 174.61, 196];
  const chordTones = id === 'ambient' ? [1, 1.5, 2.0] : [1, 1.26, 1.5];

  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const beatIdx = Math.floor(t / beat);
    const inBeat = t - beatIdx * beat;
    const barIdx = Math.floor(beatIdx / 4) % chordRoots.length;
    const root = chordRoots[barIdx];
    let s = 0;

    // Chord / pad layer.
    const pad = chordTones.reduce((acc, mult, k) => acc + Math.sin(2 * Math.PI * root * mult * t + k * 0.6), 0) / chordTones.length;
    s += pad * (id === 'ambient' ? 0.34 : 0.16) * (0.75 + 0.25 * Math.sin(2 * Math.PI * t * 0.25));

    if (id !== 'ambient') {
      // Kick on beats 1 & 3.
      if (beatIdx % 4 === 0 || beatIdx % 4 === 2) {
        const f = 120 * Math.exp(-inBeat * 22) + 45;
        s += Math.sin(2 * Math.PI * f * inBeat) * env(inBeat, 0.002, 0.11) * 0.5;
      }
      // Snare / clap on beats 2 & 4.
      if (beatIdx % 4 === 1 || beatIdx % 4 === 3) {
        const noise = Math.sin(i * 12.9898 + beatIdx * 7.233) * 43758.5453;
        s += ((noise - Math.floor(noise)) * 2 - 1) * env(inBeat, 0.001, 0.055) * 0.2;
      }
      // Hats on eighths.
      const inEighth = t % (beat / 2);
      const n2 = Math.sin(i * 78.233 + beatIdx * 3.17) * 43758.5453;
      s += ((n2 - Math.floor(n2)) * 2 - 1) * env(inEighth, 0.001, 0.015) * 0.07;
    }

    if (id === 'synth') {
      // Bass + arpeggio.
      const step = Math.floor(t / (beat / 2)) % 8;
      const arp = [1, 1.5, 2, 1.5, 1.26, 2, 2.5, 2][step] * root * 2;
      const inStep = t % (beat / 2);
      s += Math.sin(2 * Math.PI * arp * t) * env(inStep, 0.004, 0.09) * 0.18;
      s += (Math.sin(2 * Math.PI * root * 0.5 * t) > 0 ? 1 : -1) * 0.05;
    }

    // Soft clipping.
    out[i] = Math.tanh(s * 1.2) * 0.85;
  }
  return { dataUrl: encodeWavDataUrl(out, sr), seconds, bpm: meta.bpm };
}

/** Reads the duration of an audio data URL / object URL (falls back to `fallback`). */
export function probeAudioDuration(url: string, fallback = 4): Promise<number> {
  return new Promise((resolve) => {
    try {
      const audio = new Audio();
      let done = false;
      const finish = (v: number) => {
        if (done) return;
        done = true;
        resolve(Number.isFinite(v) && v > 0.1 ? Number(v.toFixed(2)) : fallback);
      };
      audio.preload = 'metadata';
      audio.onloadedmetadata = () => finish(audio.duration);
      audio.onerror = () => finish(fallback);
      audio.src = url;
      setTimeout(() => finish(fallback), 2500);
    } catch {
      resolve(fallback);
    }
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsDataURL(blob);
  });
}

/** Estimates how long a spoken TTS line will run. */
export function estimateTtsDuration(text: string, speed = 1): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(60, (words / 2.6) / Math.max(0.5, speed)));
}
