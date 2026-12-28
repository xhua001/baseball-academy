import type { BgmMode } from './audioEngine';

// Measurements for these specific MP3s. Leave other masters on the full-track loop.
type Profile = { bytes: number; seconds: number; trimDb: number; period: number; overlap: number };
const profiles: Partial<Record<BgmMode, Profile>> = {
  title:      { bytes: 1757049, seconds: 73.13,  trimDb: -2.7, period: 72.38,  overlap: 0.31 },
  campus:     { bytes: 2421177, seconds: 100.81, trimDb: -3.1, period: 99.81,  overlap: 0.31 },
  camp:       { bytes: 2452953, seconds: 102.68, trimDb: -3.3, period: 101.57, overlap: 0.33 },
  match:      { bytes: 1765497, seconds: 74.92,  trimDb: -3.2, period: 74.62,  overlap: 0.22 },
  rival:      { bytes: 1916985, seconds: 80.80,  trimDb: -3.6, period: 80.05,  overlap: 0.32 },
  clutch:     { bytes: 1296585, seconds: 53.08,  trimDb: -3.5, period: 51.41,  overlap: 0.35 },
  date:       { bytes: 1816377, seconds: 75.61,  trimDb: -3.0, period: 74.69,  overlap: 0.44 },
  story:      { bytes: 3237177, seconds: 141.76, trimDb: -3.6, period: 137.88, overlap: 0.56 },
  victory:    { bytes: 1561785, seconds: 65.01,  trimDb: -2.3, period: 64.44,  overlap: 0.29 },
  graduation: { bytes: 1574841, seconds: 66.68,  trimDb: -3.1, period: 65.07,  overlap: 0.62 },
};

// Run once on a fresh decode. Keep the first play intact at the head, then blend
// the head into the tail and wrap to the sample immediately after that head.
export function prepareBgm(mode: BgmMode, bytes: number, buffer: AudioBuffer) {
  const profile = profiles[mode];
  if (!profile || bytes !== profile.bytes || Math.abs(buffer.duration - profile.seconds) > 0.1) {
    return { buffer, trim: 1, loopStart: 0, loopEnd: buffer.duration };
  }
  const rate = buffer.sampleRate;
  const period = Math.round(profile.period * rate);
  const overlap = Math.min(Math.round(profile.overlap * rate), buffer.length - period);
  if (overlap < 2) return { buffer, trim: 1, loopStart: 0, loopEnd: buffer.duration };
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const pcm = buffer.getChannelData(ch);
    for (let i = 0; i < overlap; i++) {
      const mix = i / (overlap - 1);
      pcm[period + i] = pcm[period + i] * (1 - mix) + pcm[i] * mix;
    }
  }
  return { buffer, trim: 10 ** (profile.trimDb / 20), loopStart: overlap / rate, loopEnd: (period + overlap) / rate };
}

export type BgmTrack = ReturnType<typeof prepareBgm>;

export function resumeBgmOffset({ loopStart, loopEnd }: BgmTrack, elapsed: number) {
  return elapsed < loopEnd ? elapsed : loopStart + (elapsed - loopEnd) % (loopEnd - loopStart);
}
