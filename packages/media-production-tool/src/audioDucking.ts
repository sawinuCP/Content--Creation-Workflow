import { runProcess } from "./runner.js";

/** A half-open time interval in seconds. */
export interface Interval {
  startSec: number;
  endSec: number;
}

/**
 * Parse `ffmpeg -af silencedetect=noise=-35dB:d=0.25` output into speech
 * intervals. Silence intervals are the complement of speech, so each
 * `silence_end` starts speech and each `silence_start` ends it.
 */
export function speechIntervalsFromSilencedetect(stderr: string, durationSec: number): Interval[] {
  const silences: Interval[] = [];
  let open: number | undefined;
  for (const line of stderr.split(/\r?\n/)) {
    const start = line.match(/silence_start:\s*(-?\d+(?:\.\d+)?)/);
    if (start) {
      open = Math.max(0, Number(start[1]));
      continue;
    }
    const end = line.match(/silence_end:\s*(-?\d+(?:\.\d+)?)/);
    if (end && open !== undefined) {
      silences.push({ startSec: open, endSec: Math.max(open, Number(end[1])) });
      open = undefined;
    }
  }
  if (open !== undefined && open < durationSec) {
    silences.push({ startSec: open, endSec: durationSec });
  }

  const speech: Interval[] = [];
  let cursor = 0;
  for (const silence of silences) {
    if (silence.startSec - cursor > 0.01) {
      speech.push({ startSec: cursor, endSec: Math.min(silence.startSec, durationSec) });
    }
    cursor = Math.max(cursor, silence.endSec);
  }
  if (durationSec - cursor > 0.01) {
    speech.push({ startSec: cursor, endSec: durationSec });
  }
  return speech;
}

/** Run ffmpeg silencedetect and return both parsed speech intervals and raw stderr. */
export async function detectSpeechIntervals(
  ffmpegPath: string,
  audioPath: string,
  durationSec: number,
): Promise<{ intervals: Interval[]; raw: string }> {
  const { stderr } = await runProcess(
    ffmpegPath,
    [
      "-hide_banner",
      "-nostats",
      "-i",
      audioPath,
      "-af",
      "silencedetect=noise=-35dB:d=0.25",
      "-f",
      "null",
      "-",
    ],
    { timeoutMs: 120_000 },
  );
  return { intervals: speechIntervalsFromSilencedetect(stderr, durationSec), raw: stderr };
}

/** Linear gain for a duck depth in dB. 11 dB -> 0.2818. */
export function duckGainForDepthDb(depthDb: number): number {
  return Math.pow(10, -Math.abs(depthDb) / 20);
}

/**
 * ffmpeg `volume` expression that lowers the signal by `depthDb` during every
 * speech interval, with 10 ms linear attack/release ramps so boundaries do not
 * click. Feeding it to `volume=...:eval=frame` gives a deterministic duck.
 */
export function duckVolumeExpression(intervals: Interval[], depthDb: number): string {
  if (intervals.length === 0) return "1";
  const gain = duckGainForDepthDb(depthDb);
  const rects = intervals
    .filter((i) => i.endSec > i.startSec)
    .map((i) => {
      const a = i.startSec.toFixed(3);
      const d = i.endSec.toFixed(3);
      // Trapezoid: 0 before a, ramp to 1 after 10 ms, 1 until 10 ms before d,
      // then ramp down to 0 at d. The minimum of the two ramps is the plateau.
      return `min(max((t-${a})/0.01,0),1)*min(max((${d}-t)/0.01,0),1)`;
    });
  if (rects.length === 0) return "1";
  return `1-${(1 - gain).toFixed(6)}*min(${rects.join("+")},1)`;
}

/** The volume filter that applies duckVolumeExpression frame by frame. */
export function duckVolumeFilter(intervals: Interval[], depthDb: number): string {
  return `volume='${duckVolumeExpression(intervals, depthDb)}':eval=frame`;
}

/** Complement of the speech intervals inside [0, durationSec]. */
export function gapIntervals(speech: Interval[], durationSec: number): Interval[] {
  const gaps: Interval[] = [];
  let cursor = 0;
  for (const interval of speech) {
    if (interval.startSec - cursor > 0.01) {
      gaps.push({ startSec: cursor, endSec: interval.startSec });
    }
    cursor = Math.max(cursor, interval.endSec);
  }
  if (durationSec - cursor > 0.01) gaps.push({ startSec: cursor, endSec: durationSec });
  return gaps;
}

/** RMS in dBFS over a set of intervals, trimmed by `padSec` on both ends. */
export function rmsDbOverIntervals(
  samples: Float32Array,
  sampleRate: number,
  intervals: Interval[],
  padSec = 0,
): number | undefined {
  let sum = 0;
  let count = 0;
  for (const interval of intervals) {
    const a = Math.max(0, Math.floor((interval.startSec + padSec) * sampleRate));
    const b = Math.min(samples.length, Math.floor((interval.endSec - padSec) * sampleRate));
    for (let i = a; i < b; i += 1) {
      const v = samples[i];
      sum += v * v;
      count += 1;
    }
  }
  if (count === 0) return undefined;
  return 10 * Math.log10(sum / count + 1e-24);
}

/**
 * Prompt 13 ducking measurement: the bed's gap level minus its speech level
 * (positive = ducked), excluding `padSec` (default 150 ms) around every
 * boundary.
 */
export function measureDuckDepthDb(
  samples: Float32Array,
  sampleRate: number,
  durationSec: number,
  speech: Interval[],
  padSec = 0.15,
): { speechRmsDb?: number; gapRmsDb?: number; depthDb?: number } {
  const speechRmsDb = rmsDbOverIntervals(samples, sampleRate, speech, padSec);
  const gapRmsDb = rmsDbOverIntervals(samples, sampleRate, gapIntervals(speech, durationSec), padSec);
  const depthDb =
    speechRmsDb !== undefined && gapRmsDb !== undefined ? gapRmsDb - speechRmsDb : undefined;
  return { speechRmsDb, gapRmsDb, depthDb };
}
