/** Minimal PCM WAV reader for measurement (16-bit PCM, mono or interleaved). */

export interface PcmWav {
  sampleRate: number;
  channels: number;
  /** Mono mixdown of every channel. */
  samples: Float32Array;
  durationSec: number;
}

export function decodePcm16Wav(buf: Buffer): PcmWav {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("not a RIFF/WAVE file");
  }
  let offset = 12;
  let fmt:
    | { audioFormat: number; channels: number; sampleRate: number; bitsPerSample: number }
    | undefined;
  let data: Buffer | undefined;
  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      fmt = {
        audioFormat: buf.readUInt16LE(body),
        channels: buf.readUInt16LE(body + 2),
        sampleRate: buf.readUInt32LE(body + 4),
        bitsPerSample: buf.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      data = buf.subarray(body, Math.min(buf.length, body + size));
    }
    offset = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("WAV is missing fmt or data chunk");
  if (fmt.audioFormat !== 1 || fmt.bitsPerSample !== 16) {
    throw new Error(`expected PCM s16le, got format=${fmt.audioFormat} bits=${fmt.bitsPerSample}`);
  }
  const frameBytes = fmt.channels * 2;
  const frames = Math.floor(data.length / frameBytes);
  const samples = new Float32Array(frames);
  for (let frame = 0; frame < frames; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < fmt.channels; channel += 1) {
      sum += data.readInt16LE(frame * frameBytes + channel * 2) / 32768;
    }
    samples[frame] = sum / fmt.channels;
  }
  return {
    sampleRate: fmt.sampleRate,
    channels: fmt.channels,
    samples,
    durationSec: frames / fmt.sampleRate,
  };
}
