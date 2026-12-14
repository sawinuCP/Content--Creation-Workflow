/** Pure helpers for placing sound cues on a timeline with ffmpeg. */
export interface PlacedCue {
  file: string;
  timeSec: number;
}

/** Cue placed at least this long before the end so it never gets cut. */
export function sfxFilterGraph(cues: PlacedCue[], totalSec: number): { filter: string; inputs: string[] } {
  if (cues.length === 0) throw new Error("no cues to place");
  const inputs = cues.map((c) => c.file);
  const delayed = cues.map((cue, i) => {
    const ms = Math.max(0, Math.round(cue.timeSec * 1000));
    return `[${i}:a]aformat=channel_layouts=stereo,aresample=48000,adelay=${ms}|${ms}[c${i}]`;
  });
  const labels = cues.map((_, i) => `[c${i}]`).join("");
  const mix = `${labels}amix=inputs=${cues.length}:duration=longest:normalize=0,apad=whole_dur=${totalSec.toFixed(6)},atrim=0:${totalSec.toFixed(6)}[out]`;
  return { filter: [...delayed, mix].join(";"), inputs };
}

/** A warm four-note pad (Cmaj7) as an ffmpeg lavfi graph; clearly synthetic, easy to replace later. */
export function padGraph(durationSec: number): string {
  const d = durationSec.toFixed(6);
  const notes = [130.81, 164.81, 196.0, 246.94];
  const sources = notes.map((f, i) => `sine=frequency=${f}:sample_rate=48000:duration=${d}[n${i}]`);
  const mix = `${notes.map((_, i) => `[n${i}]`).join("")}amix=inputs=${notes.length}:normalize=0,tremolo=f=0.18:d=0.35,lowpass=f=900,volume=0.5,aformat=channel_layouts=stereo[out]`;
  return [...sources, mix].join(";");
}

/** Drop cues that start less than minGapMs after the previously kept cue (config/audio.json sfxMinGapMs). */
export function enforceMinGap(cues: PlacedCue[], minGapMs: number): { kept: PlacedCue[]; dropped: PlacedCue[] } {
  const sorted = [...cues].sort((a, b) => a.timeSec - b.timeSec);
  const kept: PlacedCue[] = [];
  const dropped: PlacedCue[] = [];
  for (const cue of sorted) {
    const last = kept[kept.length - 1];
    if (last && (cue.timeSec - last.timeSec) * 1000 < minGapMs) dropped.push(cue);
    else kept.push(cue);
  }
  return { kept, dropped };
}
